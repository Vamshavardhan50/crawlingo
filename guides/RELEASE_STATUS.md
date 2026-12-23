# Release status and next SDK release

## Local changes after alpha.3

The updated source lockfiles and [dependency review](audit-130.md) postdate
the last published binaries. The [developer pack](../developer-pack) still
uses the published alpha.3 SDKs. Rebuild from source to test the new engine,
including the missing-key and price parsing changes. Use a fresh output directory
when comparing behavior across builds.

## Published artifacts

Last checked **2026-11-06**. Release `v1.0.0-alpha.3` passed the full SDK build matrix and is published on GitHub. PyPI `1.0.0a3` and crates.io `1.0.0-alpha.3` are published. npm `1.0.0-alpha.3` is published with provenance and the next tag. npm latest remains `1.0.0-alpha.2`.

## Registry observations from November 6

The November 6 RustSec database also reported a newer advisory against the old
Parquet dependency on Thrift. Alpha.3 used Arrow/Parquet 60.1. Both
lockfiles passed the audit at that time. The development lockfiles now use
60.2.0. See the [December audit](audit-130.md) for the later findings.

| Channel | Observed version | What was verified |
| --- | --- | --- |
| GitHub | [`v1.0.0-alpha.3`](https://github.com/Vamshavardhan50/crawlingo/releases/tag/v1.0.0-alpha.3) | All core builds, addons, wheels and artifact checks passed |
| npm latest | `1.0.0-alpha.2` | Registry tag verified; Windows x64 import checked; install with `npm install crawlingo` |
| npm next | `1.0.0-alpha.3` | Published with GitHub provenance; SHA-512 matches the reviewed artifact |
| PyPI | `1.0.0a3` | Published and checked through registry metadata |
| crates.io | `1.0.0-alpha.3` | Published and checked through registry metadata |

Sources: [GitHub release metadata](https://api.github.com/repos/Vamshavardhan50/crawlingo/releases),
[npm metadata](https://registry.npmjs.org/crawlingo),
[PyPI metadata](https://pypi.org/pypi/crawlingo/json), and
[crate metadata](https://crates.io/api/v1/crates/crawlingo).
The npm `next` package was installed in an isolated Windows x64 consumer and
its `DatasetJob`, `Session` and session cookie/retry methods were checked. That
is not full platform or production validation. PyPI and crates.io status above
comes from the release jobs; it is not a new clean-install check for those packages.

Local evidence is preserved in `target/published-release-audit-20261018.json`,
`target/published-node-alpha1.tgz` and `target/published-node-012.tgz`.

## Historical preparation: alpha.2

The following matrix was prepared for Rust/npm `1.0.0-alpha.2` and Python
`1.0.0a2`. The versions were subsequently published. Registry package versions
cannot be replaced; publish a new version for changed contents.

### Intended artifact matrix

| Artifact | Build targets | Release checks |
| --- | --- | --- |
| Rust crate | Source package | Locked dependency resolution and Cargo package compilation |
| CLI | Linux x64 GNU (glibc 2.35+), macOS x64/ARM64, Windows x64 | Host build, archive with license |
| npm | Node.js 22+; the same four native targets | Native SDK/API checks, Debian 12 consumer check, complete addon set, clean consumer import |
| Python | CPython 3.8–3.13 where the wheel builder supports the platform; Linux x64/ARM64 (glibc 2.28+), macOS x64/ARM64, Windows x64 | Wheel import and dataset checks, source distribution metadata |

The October 23 run failed during Rust crate artifact upload; the corrected release
later completed the Python and crate publishing jobs. An npm retry subsequently
succeeded and attached release assets. The alpha.2 artifact matrix and package
metadata target CPython 3.8–3.13; this does not certify additional versions.

## Historical publication sequence (prepared before alpha.2)

1. Commit the engine/SDK changes and both Cargo lockfiles. Website changes live
   in a separate repository and need their own deployment.
2. Run CI and the Release workflow manually on the same reviewed commit. Manual
   dispatch builds artifacts without registry publication.
3. Inspect the `release-assets` workflow artifact: CLI archives, npm tarball,
   Python wheels/source, Rust crate, `release-manifest.json` and `SHA256SUMS`.
4. Resolve every failing runtime/platform check. Review the documented local
   dataset example, cancellation and resume evidence before publishing.
5. Configure registry publishing identities as described in [publishing.md](publishing.md).
   GitHub environments `npm`, `pypi` and `crates-io` were created on October 22,
   restricted to main and release tags. Registry-side trusted publisher setup
   was confirmed for PyPI on October 23; crates.io setup still requires the
   package owner's account. An existing repository `NPM_TOKEN`
   is available as a fallback; its validity has not been confirmed.
6. Tag that commit `v1.0.0-alpha.2` and publish a GitHub **prerelease** using the
   [prepared notes](../releases/v1.0.0-alpha.2.md). The workflow rebuilds and gates
   all packages before any upload. npm prereleases use `next`.
7. Confirm the installed version from each registry. The final workflow job
   attaches the reviewed artifacts to the GitHub release after registry jobs succeed.

Publication across three registries is not atomic. If one upload fails after
another succeeds, inspect which versions exist before rerunning. Never silently
replace a release asset or claim all registries are synchronized after a partial run.

## Crate artifact repair — October 24

Inspected [Release run 39957907214](https://github.com/Vamshavardhan50/crawlingo/actions/runs/39957907214)
at engine commit `c76f4bd`. Audit, version validation, all core/Node/Python matrix
jobs, npm packaging and Python packaging succeeded. `package-crate` completed its
Cargo publish dry run but failed when uploading `target/package/*.crate`, because
no matching file remained. The Node `punycode` deprecation warning was not the
upload failure. Publication jobs were skipped.

The prepared workflow now runs an explicit, verified `cargo package` after the
publish dry run. Both commands use `target/crate-release`; the staging step
requires the exact versioned archive to be nonempty, checks its tar structure,
then copies it into `crate-dist/` for upload. Missing artifacts still fail the job.
The corrected workflow needs to be pushed and run before claiming a hosted fix.

The obsolete GitHub Pages `main/docs` publishing configuration was turned off on
October 24. GitHub rejected direct disabling of its generated Pages workflow, so
its publishing source was removed instead. Historical workflow entries can
remain visible. Documentation hosting is maintained separately in Vercel.

## Existing GitHub release repair

Completed October 23: `v1.0.0-alpha.1` is now marked as a prerelease and has factual
notes describing its Windows npm artifact and missing dataset API. The historical
tag and package contents were preserved. No alpha.2 binaries were attached to it.

## Release preparation evidence — October 23

- Removed the unused Chromium downloader feature that broke browser compilation.
- The manual release build passed the dependency audit; Linux core tests, browser
  feature compilation and CLI packaging passed at commit `f6882fd`.
- CI passed Rust checks on Linux/macOS, Node 22 on Linux/Windows, and Python
  3.12/3.13 on Linux/Windows at `f6882fd`. Remaining jobs were still running when
  this entry was written; this is not a completed matrix claim.
- A Python source distribution from `1de5760` rebuilt into a CPython 3.12 Windows
  wheel independently of the checkout. Its installed import and dataset/resume
  checks passed. The later `f6882fd` change adjusts Linux wheel tooling and docs.
- The first Linux wheel build exposed an outdated Clang in manylinux2014. The
  corrected configuration uses manylinux_2_28 for x64 and ARM64.
- Inspection of the first Linux Node addon found glibc 2.38 symbols. Its release
  builder was changed to Ubuntu 22.04 and a Debian 12 consumer check was added;
  the revised artifact still needs its hosted result.

At the time of this October 23 preparation, the new SDK versions were unpublished.
PyPI's saved GitHub publisher was verified with owner `Vamshavardhan50`, repository
`crawlingo`, workflow `release.yml` and environment `pypi`. The Linux wheel build
then compiled and repaired successfully, but
its first test invocation used the repository root instead of the SDK directory;
the workflow now uses cibuildwheel's `{package}` path. The remaining macOS Intel
failure was packaging metadata: the compiled extension requires macOS 10.12 while
cibuildwheel defaulted to 10.9. The workflow and Python metadata now set
`MACOSX_DEPLOYMENT_TARGET=10.12`.

## Remaining technical gates

Local preparation checks on 2026-10-19 passed Rust release-profile compilation,
Node TypeScript checks, documentation production build and Python source-package
metadata validation. These do not replace runtime or cross-platform acceptance.

- Run the revised platform matrix and install packaged artifacts in fresh consumers.
- Rebuild both native bindings after the latest Rust allocation changes.
- Measure the same controlled workloads before making any new speed claim.
- Continue fault-recovery coverage and representative multi-record/multi-origin
  workloads in [SCALE_RESULTS.md](../SCALE_RESULTS.md).
