# /// script
# requires-python = ">=3.9,<3.14"
# dependencies = ["crawlingo==1.0.0a3"]
# ///
"""Crawl two editions of a tiny shop, verify resume, and compare the results."""
import argparse
import json
import shutil
import subprocess
import tempfile
import threading
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

from compare import compare

PACK = Path(__file__).resolve().parent


def crawl_pair(root, node):
    config = json.loads((PACK / "job.json").read_text(encoding="utf-8-sig"))
    requests = []

    def run_job():
        if node:
            path = root / "job.json"
            path.write_text(json.dumps(config, indent=2), encoding="utf-8")
            result = subprocess.run(["node", str(PACK / "run.cjs"), str(path)],
                                    stdout=subprocess.PIPE)
            if result.returncode:
                if result.returncode == 2:
                    raise RuntimeError(f"Partial Node job. Inspect {config['output_dir']}/report.json")
                raise SystemExit(result.returncode)
            return json.loads(result.stdout)
        from run import run_job as run_python
        return run_python(config)

    class Shop(BaseHTTPRequestHandler):
        def do_GET(self):
            requests.append(self.path)
            if self.path == "/robots.txt":
                body = b"User-agent: *\nAllow: /\n"
                mime = "text/plain"
            elif self.path == "/catalog":
                body = self.server.catalog
                mime = "text/html"
            else:
                self.send_error(404)
                return
            self.send_response(200)
            self.send_header("Content-Type", mime + "; charset=utf-8")
            self.send_header("Content-Length", str(len(body)))
            self.end_headers()
            self.wfile.write(body)

        def log_message(self, *args):
            pass

    with ThreadingHTTPServer(("127.0.0.1", 0), Shop) as server:
        urls = root / "urls.txt"
        urls.write_text(f"http://127.0.0.1:{server.server_port}/catalog\n", encoding="utf-8")
        worker = threading.Thread(target=server.serve_forever, args=(0.05,), daemon=True)
        worker.start()
        try:
            for edition in ("before", "after"):
                server.catalog = (PACK / "site" / f"{edition}.html").read_bytes()
                config.update(urls_file=str(urls), output_dir=str(root / edition))
                report = run_job()
                if report["records_written"] != 3 or report["duplicate_records"] != 1:
                    raise RuntimeError(f"Unexpected {edition} crawl: {report}")
                print(f"{edition:>6}   4 products   1 duplicate   3 exported")
            count = len(requests)
            resumed = run_job()
            if len(requests) != count or resumed["records_written"] != 3 or not resumed["complete"]:
                raise RuntimeError(f"Unexpected resume: {resumed}")
            print("resume   0 new requests")
        finally:
            server.shutdown()
            worker.join()


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--node", action="store_true", help="Run the Node.js SDK instead of Python")
    parser.add_argument("--out", type=Path, help="New directory for both crawls and the report")
    args = parser.parse_args()
    if args.node and not shutil.which("node"):
        parser.error("The Node demo requires Node.js 22+ on PATH.")
    if args.out:
        root = args.out
        try:
            root.mkdir(parents=True)
        except FileExistsError:
            parser.error(f"{root} already exists. Choose a fresh directory.")
    else:
        Path("work").mkdir(exist_ok=True)
        root = Path(tempfile.mkdtemp(prefix="catalog-", dir="work"))
    root = root.resolve()
    print(f"Local catalog in {root}")
    crawl_pair(root, args.node)
    counts = compare(root / "before", root / "after", "sku", root / "changes")
    if any(value != 1 for value in counts.values()):
        raise RuntimeError(f"Unexpected comparison: {counts}")


if __name__ == "__main__":
    try:
        main()
    except (OSError, RuntimeError, ValueError, KeyError) as error:
        raise SystemExit(f"Demo failed: {error}") from None
