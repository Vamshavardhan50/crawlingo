# Developer handbook

Start with the [developer pack](../developer-pack). Run `uv run developer-pack/demo.py`
from the repository root to compare two local crawls. To distribute the starter,
run `python scripts/build-developer-pack.py` from a clean checkout. It packages
the listed starter files and license into `work/crawlingo-developer-pack.zip`.
CI tests an extracted copy and uploads the ZIP as a workflow artifact.
The release workflow includes the same starter in the checksummed release files.
The starter pins published SDK versions independently of development source.
When refreshing those pins, update the uv metadata, npm lockfile, starter schema
and installation instructions together, then verify a clean extraction.

## Guides

- [Product definition and workflow](../guides/PRODUCT.md)
- [Workspace and source layout](../guides/WORKSPACE.md)
- [Contribution setup](../CONTRIBUTING.md)
- [Dataset job architecture and configuration](../DATASET_JOBS.md)
- [Architecture audit](../ARCHITECTURE_AUDIT.md)
- [DatasetJob API](../guides/api-dataset-job.md)
- [Deployment](../guides/deployment.md)
- [Measured scale and remaining release gates](../SCALE_RESULTS.md)
- [GitHub repository setup](REPOSITORY_SETUP.md)

These source guides replace the earlier roadmap-style handbook. API availability
and benchmark statements must be tied to the implementation and recorded evidence.
