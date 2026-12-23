"""Exercise the Python console entry point without external requests."""
import json
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path


class CliTest(unittest.TestCase):
    def cli(self, *args):
        return subprocess.run([sys.executable, "-m", "crawlingo.cli", *args],
                              text=True, capture_output=True, timeout=30)

    def test_lazy_fetch_error_is_concise(self):
        result = self.cli("extract", "file:///invalid", "--css", "h1", "--json")
        self.assertEqual(result.returncode, 1)
        self.assertEqual(result.stdout, "")
        self.assertIn("Extraction failed", result.stderr)
        self.assertNotIn("Traceback", result.stderr)

    def test_dataset_exit_codes_and_report(self):
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            job = root / "job.json"
            urls = root / "urls.txt"
            missing = self.cli("dataset", str(job))
            self.assertEqual(missing.returncode, 1)
            self.assertIn("job.json", missing.stderr)
            self.assertNotIn("Traceback", missing.stderr)
            for text, status in [("invalid-url\n", 2), ("", 0)]:
                urls.write_text(text, encoding="utf-8")
                job.write_text(json.dumps({
                    "urls_file": str(urls), "output_dir": str(root / str(status)),
                    "fields": [{"name": "title", "selector": "h1"}]
                }), encoding="utf-8-sig")
                result = self.cli("dataset", str(job))
                self.assertEqual(result.returncode, status, result.stderr)
                report = json.loads(result.stdout)
                self.assertEqual(report["pages_failed"], int(bool(text)))
                self.assertTrue(report["complete"])
