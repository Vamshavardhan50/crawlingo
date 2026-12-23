# Dependency review for CI run 130

## What the run establishes

The public [job record](https://api.github.com/repos/Vamshavardhan50/crawlingo/actions/jobs/156985587283)
for [run 130](https://github.com/Vamshavardhan50/crawlingo/actions/runs/50861747931/job/156985587283)
shows a successful tool installation, a failed root audit and a skipped Node
native audit. The annotation reports exit 1. The full log returned HTTP 403,
so the original tool version, database revision and diagnostic text are unknown.
No exploit was attempted or established.

The checked-out branch started at `2400f42`. Both lockfiles matched the files
downloaded at [the run commit](https://github.com/Vamshavardhan50/crawlingo/commit/cd4f90a054a5e239513d9b58ce48cd31daf891a0).
SHA-256 of the original bytes, before any local updates, was

| Input | SHA-256 |
| --- | --- |
| [Engine](https://github.com/Vamshavardhan50/crawlingo/blob/cd4f90a054a5e239513d9b58ce48cd31daf891a0/Cargo.lock) | `c7f98d736b558297676a097fac649476ed8ab0baab02703bfe19935f334ff1ee` |
| [Node native](https://github.com/Vamshavardhan50/crawlingo/blob/cd4f90a054a5e239513d9b58ce48cd31daf891a0/sdk/nodejs/native/Cargo.lock) | `0dd0635f9990d3f25ffe3c47c64a7c8bb94048be4b7f0314d0a925791ed5f9ee` |

## Independent reproduction

Using [cargo-audit 0.23.0](https://github.com/rustsec/rustsec/releases/tag/cargo-audit/v0.23.0)
and [RustSec snapshot 068bac9e](https://github.com/RustSec/advisory-db/tree/068bac9e95e91bee1954a626d600301380d8cbe2)
from 2026-12-21, each original lockfile produced 28 vulnerability entries.
Each updated file produced zero and exit 0 with the same snapshot. No advisory
was ignored. This is a lockfile check. Existing binaries and published alpha.3
packages have not been rebuilt by these changes.

| Dependency | Original → updated | Findings and relevance |
| --- | --- | --- |
| hickory-net, hickory-proto, hickory-resolver | 0.26.1 → 0.26.4 | 14 + 5 + 4. Highest priority. The manifest enables wreq's Hickory resolver, which defaults on with that feature. It handles DNS responses. [Message allocation](https://rustsec.org/advisories/RUSTSEC-2026-0491.html) and [resolver retries](https://github.com/RustSec/advisory-db/blob/068bac9e95e91bee1954a626d600301380d8cbe2/crates/hickory-resolver/RUSTSEC-2026-0513.md) are relevant to clients. The feature tree showed system configuration and Tokio. There is no evidence the app runs a recursive DNS server or enables DNSSEC validation. |
| serde_json | 1.0.150 → 1.0.157 | 3. The [Value parsing advisory](https://rustsec.org/advisories/RUSTSEC-2026-0650.html) involves RawValue. The inspected feature tree had default and std. Jobs parse typed configuration, reports and checkpoints. No RawValue or boolean map key deserialization was found in these paths. See [0649](https://rustsec.org/advisories/RUSTSEC-2026-0649.html) and [0659](https://rustsec.org/advisories/RUSTSEC-2026-0659.html). |
| url | 2.5.8 → 2.5.9 | 1. The [origin advisory](https://rustsec.org/advisories/RUSTSEC-2026-0592.html) concerns nested blob URLs. The robots cache calls origin. The dataset input validator limits requests to HTTP(S) before the robots check. This does not establish safety for direct callers of other APIs. |
| cookie | 0.18.1 → 0.18.4 | 1. [PrivateJar after fork](https://rustsec.org/advisories/RUSTSEC-2026-0594.html) requires private cookies and a specific process model. Only the default cookie feature appeared through wreq. No private jar use was found in Crawlingo. |

The refresh also updates Arrow/Parquet to 60.2.0, Tokio to 1.54.2, rustix
where present to 1.1.6 and the yanked pin-project-lite to 0.2.19.
Remaining maintenance warnings in each graph are
[bincode](https://rustsec.org/advisories/RUSTSEC-2025-0141.html),
[chrono](https://rustsec.org/advisories/RUSTSEC-2026-0543.html),
[fxhash](https://rustsec.org/advisories/RUSTSEC-2025-0057.html) and
[instant](https://rustsec.org/advisories/RUSTSEC-2024-0384.html).
Plan replacements separately. Check persisted data compatibility before changing
serialization and the public timestamp API before replacing chrono.

## Recheck

Run from the repository root with cargo-audit installed. A current database
can yield additional findings. To reproduce the snapshot, use a local checkout
of the database at the revision above with `--db PATH --no-fetch` on each audit.

```sh
cargo audit
cargo audit --file sdk/nodejs/native/Cargo.lock
cargo tree --locked --all-features --depth 1
cargo tree --locked --all-features --depth 1 --manifest-path sdk/nodejs/native/Cargo.toml
cargo tree --locked -e features -i cookie
cargo tree --locked -e features -i hickory-resolver
cargo tree --locked --all-features -e features -i serde_json
```

The pre-existing local Node browser feature had also made its original lockfile
stale. That separate failure reproduced with `cargo tree --locked`. Both
graphs now resolve, including optional features. The CI and release audits
attempt both checks even when the engine check fails.
