# Session

Configure request behavior before creating a job. Python uses snake_case methods; Node.js uses camelCase.

<a id="create"></a>

## Create and pass a session

### Python

```python
import json
from crawlingo import DatasetJob, Session

with open("job.json", encoding="utf-8") as source:
    config = json.load(source)

session = Session().rate_limit(2).timeout(30)
session.headers({"User-Agent": "MyDatasetBot/1.0"})
report = DatasetJob(config, session=session).run()
print(report)
```

### Node.js

```javascript
import { readFileSync } from 'node:fs';
import { DatasetJob, Session } from 'crawlingo';

const config = JSON.parse(readFileSync('job.json', 'utf8'));
const session = new Session().rateLimit(2).timeout(30);
session.headers({ 'User-Agent': 'MyDatasetBot/1.0' });
const report = await new DatasetJob(config, session).run();
console.log(report);
```

- [Create job.json](api-job-config.md#minimal)

<a id="requests"></a>

## Request configuration methods

These setters return the session for chaining. Configure them before the first request; per-host rate limiters cache their configuration. timeout uses seconds. Session pacing is per host, while JobConfig.concurrency limits simultaneous page work.

| Python | Node.js | Argument | Purpose |
| --- | --- | --- | --- |
| headers(headers) | headers(headers) | dict / Record<string, string> | Request headers, including the User-Agent used for robots matching. |
| cookies(cookies) | cookies(cookies) | dict / Record<string, string> | Request cookies. |
| timeout(seconds) | timeout(seconds) | int / number | Whole seconds from 1 to 86400. |
| rate_limit(requests_per_second) | rateLimit(requestsPerSecond) | float / number | Finite nonnegative per-host rate. Zero disables pacing. |
| retries(count) | retries(count) | integer | Additional attempts. Zero disables retries. |
| retry_delay(seconds) | retryDelay(seconds) | integer | Initial retry delay from 0 to 86400 seconds. |
| retry_backoff(factor) | retryBackoff(factor) | number | Finite multiplier of at least 1. |
| basic_auth(user, password) | basicAuth(user, password) | strings | Set Basic authentication before fetching. |
| bearer_auth(token) | bearerAuth(token) | string | Set a fixed bearer token for this session. |
| header_auth(name, value) | headerAuth(name, value) | strings | Set a credential header. Keep one source per session. |
| api_key_auth(name, value) | apiKeyAuth(name, value) | strings | Append a query parameter. URLs may appear in logs. |
| enable_response_cache() | enableResponseCache() | capacity, TTL seconds | Configure before fetching. Defaults to 1024 entries and 300 seconds. |
| proxy(proxy_url) | proxy(proxyUrl) | string | Configure an outbound proxy URL. |
| proxy_pool(proxies) | proxyPool(proxies) | list[str] / string[] | Configure a set of proxy URLs. |
| proxy_provider(url) | proxyProvider(url) | URL string; Node also accepts null | Configure a proxy-provider URL. |

<a id="transport"></a>

## Transport and selector recovery

A transport profile does not guarantee access to a target site. Configure browser rendering only through a build and API that expose it.

| Python | Node.js | Values / behavior |
| --- | --- | --- |
| fetcher_tier(tier) | fetcherTier(tier) | Use standard or stealthy for HTTP. The browser tier requires a browser-enabled native build and Chromium. |
| browser_profile(profile) | browserProfile(profile) | Transport profile: chrome, firefox or safari in the Node type. |
| auto_match(enabled) | autoMatch(enabled) | Enable selector recovery for supported existing extraction APIs. Not used by DatasetJob row extraction. |
| fingerprint_path(path) | fingerprintPath(path) | Location for stored selector fingerprints. |
| auto_match_weights(weights) | autoMatchWeights(weights) | Dictionary / record of numeric matching weights. |

- [Selector recovery scope](auto-match.md)
- [Authentication examples](authentication.md)

<a id="ownership"></a>

## Ownership and binding differences

clone() returns another Session wrapper backed by the native clone operation. destroy() invokes native cleanup and returns None / void; avoid destroying a session while its jobs are running.

Both bindings load config and expose retry and explicit cookie controls. Python uses snake_case names such as retry_delay and get_cookies; Node uses retryDelay and getCookies. The Python wrapper additions are in development source and require a future package release. Node authentication, caching and metrics also require a matching source build. Call metrics() on either SDK to read session counters. A clone starts with independent counters and without the original auth and cache layers.

- [Every Node Session member](reference/node/session.md)
- [Every Python Session member](reference/python/session.md)
- [Page methods](api-page.md)
