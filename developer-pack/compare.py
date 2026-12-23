"""Compare two complete Crawlingo exports by a stable, unique field."""
import argparse
import csv
import hashlib
import json
import sqlite3
import sys
import tempfile
from contextlib import closing
from pathlib import Path


def checked_lines(source, expected):
    digest = hashlib.sha256()
    for line in source:
        digest.update(line)
        yield line.decode("utf-8")
    if digest.hexdigest() != expected:
        raise ValueError(f"{source.name}: shard checksum mismatch")


def rows(source, digest, fields):
    path = Path(source.name)
    lines = checked_lines(source, digest)
    if path.suffix == ".jsonl":
        records = map(json.loads, lines)
    else:
        reader = csv.DictReader(lines, strict=True)
        if reader.fieldnames != fields + ["_source_url", "_row"]:
            raise ValueError(f"{path}: unexpected CSV header")
        records = reader
    expected = set(fields) | {"_source_url", "_row"}
    for number, row in enumerate(records, 1):
        if (not isinstance(row, dict) or row.keys() != expected
                or not all(isinstance(v, str) for v in row.values())):
            raise ValueError(f"{path}: malformed record {number}")
        yield {field: row[field] for field in fields}


def load(db, folder, side, key):
    report = json.loads((folder / "report.json").read_text(encoding="utf-8"))
    with (folder / "manifest.jsonl").open(encoding="utf-8") as manifest:
        header = json.loads(manifest.readline())
        if (header["kind"] != "dataset" or header["storage_version"] != 2
                or header["format"] not in ("jsonl", "csv") or header["report"] != report):
            raise ValueError(f"{folder}: unsupported or stale manifest, resume the job first")
        if (report["complete"] is not True or report["cancelled"] is not False
                or report["pages_failed"] != 0 or report["records_rejected"] != 0):
            raise ValueError(f"{folder}: comparison requires a complete job without failures or rejections")
        fields = [field["name"] for field in header["fields"]]
        if key not in fields:
            raise ValueError(f"{folder}: unknown key field {key!r}")
        total = 0
        # Storage v2 writes file entries in lexical order, including error shards.
        # Derive paths locally, never open an arbitrary path supplied by a manifest.
        for index in range(report["shards"]):
            name = f"part-{index:08}.{header['format']}"
            for filename in sorted([name, f"part-{index:08}.errors.jsonl"]):
                item = json.loads(manifest.readline())
                if item["kind"] != "file" or item["name"] != filename:
                    raise ValueError(f"{folder}: expected manifest entry for {filename}")
                if filename != name:
                    continue
                with (folder / name).open("rb") as source:
                    for row in rows(source, item["sha256"], fields):
                        identity = row[key]
                        if not identity.strip():
                            raise ValueError(f"{name}: blank {key!r} in {folder}")
                        try:
                            db.execute("INSERT INTO records VALUES (?, ?, ?)",
                                       (side, identity, json.dumps(row, sort_keys=True)))
                        except sqlite3.IntegrityError as exc:
                            raise ValueError(f"{folder}: duplicate {key!r} {identity!r}") from exc
                        total += 1
        if total != report["records_written"] or manifest.readline():
            raise ValueError(f"{folder}: report and committed shards disagree")
        return {field["name"]: field["data_type"] for field in header["fields"]}


def events(db):
    # Merge two indexed scans. Reordering a page or changing a URL isn't a field edit.
    def scan(side):
        return iter(db.execute("SELECT id, body FROM records WHERE side=? ORDER BY id", (side,)))

    old, new = scan(0), scan(1)
    a, b = next(old, None), next(new, None)
    while a or b:
        if b is None or (a and a[0] < b[0]):
            yield {"type": "removed", "id": a[0], "before": json.loads(a[1])}
            a = next(old, None)
        elif a is None or b[0] < a[0]:
            yield {"type": "added", "id": b[0], "after": json.loads(b[1])}
            b = next(new, None)
        else:
            if a[1] == b[1]:
                yield {"type": "unchanged"}
            else:
                before, after = json.loads(a[1]), json.loads(b[1])
                yield {"type": "changed", "id": a[0], "before": before, "after": after,
                       "fields": [k for k in before if before[k] != after[k]]}
            a, b = next(old, None), next(new, None)


def export(db, key, out):
    counts = dict(added=0, changed=0, removed=0, unchanged=0)
    preview = []
    budget = 1_000_000
    with (out / "changes.jsonl").open("w", encoding="utf-8") as target:
        for event in events(db):
            counts[event["type"]] += 1
            if event["type"] == "unchanged":
                continue
            line = json.dumps(event)
            target.write(line + "\n")
            budget -= len(line)
            if len(preview) < 200 and budget >= 0:
                preview.append(event)
    summary = {"key": key, **counts}
    (out / "summary.json").write_text(json.dumps(summary, indent=2) + "\n", encoding="utf-8")
    template = Path(__file__).with_name("report.html").read_text(encoding="utf-8")
    # Embedded JSON is script data. Escape '<' even inside quoted strings.
    data = json.dumps({**summary, "events": preview}).replace("<", "\\u003c")
    (out / "index.html").write_text(template.replace("{{DATA}}", data), encoding="utf-8")
    return counts


def compare(before, after, key, out):
    if out.exists():
        raise FileExistsError(f"{out} already exists. Choose a fresh output directory.")
    with tempfile.TemporaryDirectory() as temp:
        with closing(sqlite3.connect(Path(temp) / "index.db")) as db:
            db.execute("CREATE TABLE records (side INTEGER, id TEXT, body TEXT, "
                       "PRIMARY KEY(side, id)) WITHOUT ROWID")
            # Crawlingo allows individual fields larger than Python's CSV default.
            previous_limit = csv.field_size_limit(2**31 - 1)
            try:
                first = load(db, before, 0, key)
                second = load(db, after, 1, key)
            finally:
                csv.field_size_limit(previous_limit)
            if first != second:
                raise ValueError("Field names or data types differ between jobs")
            out.mkdir(parents=True)
            counts = export(db, key, out)
    print("   ".join(f"{count} {kind}" for kind, count in counts.items()))
    print(f"Open {(out / 'index.html').resolve().as_uri()}")
    return counts


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("before", type=Path)
    parser.add_argument("after", type=Path)
    parser.add_argument("--key", required=True, help="Unique field, e.g. sku")
    parser.add_argument("--out", required=True, type=Path, help="New report directory")
    parser.add_argument("--fail-on-change", action="store_true", help="Exit 2 on differences")
    args = parser.parse_args()
    try:
        result = compare(args.before, args.after, args.key, args.out)
    except (OSError, ValueError, KeyError, TypeError, csv.Error, sqlite3.Error) as error:
        sys.exit(f"Comparison failed: {error}")
    if args.fail_on_change and any(result[k] for k in ("added", "changed", "removed")):
        sys.exit(2)
