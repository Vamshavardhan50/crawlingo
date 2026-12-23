"""Build a portable starter without including local crawls or installed dependencies."""
from pathlib import Path
from zipfile import ZipFile, ZIP_DEFLATED

ROOT = Path(__file__).resolve().parents[1]
FILES = (
    "README.md", ".gitignore", ".vscode/settings.json", "job.schema.json",
    "job.json", "urls.txt", "demo.py", "run.py", "run.cjs", "package.json",
    "package-lock.json", "site/before.html", "site/after.html", "site/robots.txt",
    "compare.py", "report.html", "test_compare.py",
)


def build():
    path = ROOT / "work" / "crawlingo-developer-pack.zip"
    path.parent.mkdir(exist_ok=True)
    temporary = path.with_suffix(".zip.partial")
    with ZipFile(temporary, "w", compression=ZIP_DEFLATED) as archive:
        archive.write(ROOT / "LICENSE", f"{path.stem}/LICENSE")
        for name in FILES:
            archive.write(ROOT / "developer-pack" / name, f"{path.stem}/{name}")
    temporary.replace(path)
    print(path)


if __name__ == "__main__":
    build()
