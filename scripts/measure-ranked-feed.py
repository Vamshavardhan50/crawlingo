"""Time one live HTTPS snapshot through the Rust ranked-feed writer."""
import argparse
import hashlib
import json
import os
import platform
import subprocess
import sys
from datetime import datetime, timezone
from pathlib import Path
from time import perf_counter
from urllib.request import Request, urlopen


def run(destination, binary, budget):
    root = Path(__file__).resolve().parents[1]
    reference = json.loads((root / "measurements/2026-11-06-tranco.json").read_bytes())
    expected = reference["report"]
    destination.mkdir()
    partial = destination / "domains.jsonl.partial"
    source_hash = hashlib.sha256()
    source_bytes = 0
    started = perf_counter()
    request = Request(expected["source"], headers={"User-Agent": "CrawlingoDatasetEvaluation/1.0"})
    with urlopen(request, timeout=60) as response:
        status = response.status
        cache = response.headers.get("cf-cache-status")
        if status != 200:
            raise ValueError(f"unexpected HTTP status {status}")
        with subprocess.Popen([binary, partial], stdin=subprocess.PIPE) as worker:
            try:
                while chunk := response.read(256 * 1024):
                    source_bytes += len(chunk)
                    if source_bytes > expected["source_bytes"]:
                        raise ValueError("source exceeded pinned size")
                    source_hash.update(chunk)
                    worker.stdin.write(chunk)
                transferred = perf_counter() - started
            finally:
                worker.stdin.close()
            if worker.wait() != 0:
                raise ValueError("Rust writer rejected input or failed to persist output")
    exported = perf_counter() - started
    if source_hash.hexdigest() != expected["source_sha256"]:
        raise ValueError("source differs from pinned snapshot")
    with partial.open("rb") as written:
        output_hash = hashlib.file_digest(written, "sha256").hexdigest()
    if output_hash != expected["jsonl_sha256"]:
        raise ValueError("JSONL differs from the independently row-verified baseline")
    partial.rename(destination / "domains.jsonl")
    elapsed = perf_counter() - started
    report = dict(source=expected["source"], captured_at_utc=datetime.now(timezone.utc).isoformat(),
                  host=platform.platform(), http_status=status, server_cache_status=cache,
                  verified_unique_records=expected["verified_unique_records"], source_bytes=source_bytes,
                  source_sha256=source_hash.hexdigest(), jsonl_sha256=output_hash,
                  output_bytes=(destination / "domains.jsonl").stat().st_size,
                  binary_sha256=hashlib.sha256(binary.read_bytes()).hexdigest(),
                  download_and_pipe_seconds=transferred, synced_seconds_from_start=exported,
                  verified_seconds_from_start=elapsed, budget_seconds=budget, passed=elapsed < budget)
    evidence = json.dumps(report, indent=2)
    (destination / "report.json").write_text(evidence + "\n", encoding="utf-8")
    print(evidence)
    return 0 if report["passed"] else 2


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("destination", type=Path, help="new directory under an existing parent")
    parser.add_argument("--binary", type=Path, default=Path("tools/ranked-feed/target/release") /
                        ("crawlingo-ranked-feed.exe" if os.name == "nt" else "crawlingo-ranked-feed"))
    parser.add_argument("--budget", type=float, default=30)
    args = parser.parse_args()
    sys.exit(run(args.destination, args.binary.resolve(), args.budget))
