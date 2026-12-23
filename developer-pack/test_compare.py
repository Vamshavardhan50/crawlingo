"""Regression checks for storage v2 comparisons."""
import csv
import hashlib
import json
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

from compare import compare


def snapshot(folder, rows, fmt="jsonl", **flags):
    """Write one record per shard in the storage v2 layout."""
    folder.mkdir()
    report = dict(complete=True, cancelled=False, records_written=len(rows),
                  pages_failed=0, records_rejected=0, shards=len(rows))
    report.update(flags)
    fields = ["sku", "name"]
    manifest = [dict(kind="dataset", storage_version=2, format=fmt, report=report,
                     fields=[dict(name=k, data_type="string") for k in fields])]
    for i, (sku, name) in enumerate(rows):
        row = dict(sku=sku, name=name, _source_url=folder.name, _row=str(i))
        prefix = f"part-{i:08}."
        data = folder / (prefix + fmt)
        with data.open("w", encoding="utf-8", newline="") as target:
            if fmt == "csv":
                writer = csv.DictWriter(target, fieldnames=list(row))
                writer.writeheader()
                writer.writerow(row)
            else:
                target.write(json.dumps(row) + "\n")
        errors = folder / (prefix + "errors.jsonl")
        errors.touch()
        for path in sorted([data, errors]):
            manifest.append(dict(kind="file", name=path.name,
                                 sha256=hashlib.sha256(path.read_bytes()).hexdigest()))
    (folder / "manifest.jsonl").write_text("".join(json.dumps(e) + "\n" for e in manifest),
                                          encoding="utf-8")
    (folder / "report.json").write_text(json.dumps(report), encoding="utf-8")
    return folder


class ComparisonTests(unittest.TestCase):
    def setUp(self):
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.root = Path(temp.name)
        self.out = self.root / "changes"
        self.old = snapshot(self.root / "old", [("b", "Book"), ("a", "Café\nmug"), ("c", "Pen")])

    def test_multiple_shards_formats_and_uncommitted_files(self):
        new = snapshot(self.root / "new", [("a", "Café\nmug"), ("d", "Lamp"), ("b", "Notes")], "csv")
        (new / "part-00000003.csv").write_text("orphan", encoding="utf-8")
        counts = compare(self.old, new, "sku", self.out)
        self.assertEqual(counts, dict(added=1, removed=1, changed=1, unchanged=1))
        lines = (self.out / "changes.jsonl").read_text(encoding="utf-8").splitlines()
        self.assertEqual(list(map(json.loads, lines)), [
            dict(type="changed", id="b", before=dict(sku="b", name="Book"),
                 after=dict(sku="b", name="Notes"), fields=["name"]),
            dict(type="removed", id="c", before=dict(sku="c", name="Pen")),
            dict(type="added", id="d", after=dict(sku="d", name="Lamp")),
        ])
        with self.assertRaises(FileExistsError):
            compare(self.old, new, "sku", self.out)

    def test_rejects_unsafe_removals(self):
        for flag, value in [("complete", False), ("cancelled", True), ("pages_failed", 1),
                            ("records_rejected", 1), ("records_written", 1)]:
            with self.subTest(flag=flag):
                bad = snapshot(self.root / flag, [], **{flag: value})
                with self.assertRaises(ValueError):
                    compare(self.old, bad, "sku", self.out)
                self.assertFalse(self.out.exists())

    def test_invalid_keys(self):
        for case, rows in [("duplicate", [("a", "one"), ("a", "two")]), ("blank", [(" ", "bad")])]:
            with self.assertRaisesRegex(ValueError, case):
                compare(self.old, snapshot(self.root / case, rows), "sku", self.out)
        with self.assertRaisesRegex(ValueError, "unknown key"):
            compare(self.old, self.old, "_row", self.out)

    def test_stale_manifest_and_modified_shard(self):
        stale = snapshot(self.root / "stale", [])
        (stale / "report.json").write_text("{}", encoding="utf-8")
        with self.assertRaisesRegex(ValueError, "stale"):
            compare(self.old, stale, "sku", self.out)
        with (self.old / "part-00000000.jsonl").open("ab") as target:
            target.write(b'{"sku":"x","name":"foo","_row":"2","_source_url":"test"}\n')
        with self.assertRaisesRegex(ValueError, "checksum"):
            compare(self.old, self.old, "sku", self.out)
        self.assertFalse(self.out.exists())

    def test_browser_preview_is_bounded_and_escaped(self):
        value = "</script><img src=x onerror=alert(1)>"
        new = snapshot(self.root / "new", [("a", value), ("b", "x" * 1000000)], "csv")
        compare(self.old, new, "sku", self.out)
        html = (self.out / "index.html").read_text(encoding="utf-8")
        self.assertNotIn(value, html)
        self.assertIn(r"\u003c/script>", html)
        self.assertLess(len(html), 100000)
        self.assertGreater((self.out / "changes.jsonl").stat().st_size, 1000000)

    def test_cli_exit_codes(self):
        empty = snapshot(self.root / "empty", [])
        for i, (other, expected) in enumerate([(self.old, 0), (empty, 2), (self.root / "missing", 1)]):
            result = subprocess.run([sys.executable, str(Path(__file__).with_name("compare.py")),
                                     str(self.old), str(other), "--key", "sku", "--out",
                                     str(self.root / str(i)), "--fail-on-change"],
                                    capture_output=True, text=True)
            self.assertEqual(result.returncode, expected, result.stderr)
            self.assertNotIn("Traceback", result.stderr)

    def test_missing_sdk_explains_how_to_install(self):
        result = subprocess.run([sys.executable, "-I", "-S", str(Path(__file__).with_name("run.py"))],
                                capture_output=True, text=True)
        self.assertEqual(result.returncode, 1)
        self.assertIn("pip install crawlingo", result.stderr)
        self.assertNotIn("Traceback", result.stderr)
