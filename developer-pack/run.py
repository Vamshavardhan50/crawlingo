# /// script
# requires-python = ">=3.9,<3.14"
# dependencies = ["crawlingo==1.0.0a3"]
# ///
"""Run a Crawlingo job from the current directory."""
import argparse
import json
import sys
from pathlib import Path

try:
    from crawlingo import DatasetJob, Session
except ModuleNotFoundError as exc:
    if exc.name != "crawlingo":
        raise
    sys.exit("Missing Python SDK. Run with uv or install it with "
             "python -m pip install crawlingo==1.0.0a3")


def run_job(config):
    session = Session().rate_limit(1).timeout(30)
    return DatasetJob(config, session).run()


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("job", type=Path, nargs="?", default=Path("job.json"))
    args = parser.parse_args()
    try:
        result = run_job(json.loads(args.job.read_text(encoding="utf-8-sig")))
    except Exception as error:
        sys.exit(f"Job '{args.job}' failed: {error}")
    print(json.dumps(result, indent=2))
    if not result["complete"] or result["cancelled"] or result["pages_failed"] or result["records_rejected"]:
        sys.exit(2)
