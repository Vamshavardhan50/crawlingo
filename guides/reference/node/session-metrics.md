# SessionMetrics · Node.js

Per-session counters for fetch attempts, including retries and cache hits.

<a id="overview"></a>

## Purpose and lifecycle

Per-session counters for fetch attempts, including retries and cache hits.

- [Node.js API index](../node.md)
- [Implementation status and known gaps](../implementation-status.md)
- [Full field contract](../../api-session.md)

<a id="definition"></a>

## Definition and availability

Source snapshot: 1.0.0-alpha.3. Package export. Declared in source; this is not a runtime test result.

Signatures and source locations are generated from the SDK wrappers. Clean snapshots link to the recorded commit. Modified snapshots link to main, which may differ; file hashes identify the local inputs.

### TypeScript declaration

```typescript
export interface SessionMetrics {
  requests: number;
  successes: number;
  failures: number;
  bytes_in: number;
  avg_latency_ms: number;
  status_counts: Record<string, number>;
  per_host: Record<string, { requests: number; successes: number; failures: number }>;
}
```

- [sdk/nodejs/src/session.ts:4](https://github.com/Vamshavardhan50/crawlingo/blob/03cedb4858a2354754435c195ac6cb46f7e84df0/sdk/nodejs/src/session.ts#L4)

<a id="members"></a>

## Members

| Member | Kind | Return / value type | Source status |
| --- | --- | --- | --- |
| requests | property | number | Present in source |
| successes | property | number | Present in source |
| failures | property | number | Present in source |
| bytes_in | property | number | Present in source |
| avg_latency_ms | property | number | Present in source |
| status_counts | property | Record<string, number> | Present in source |
| per_host | property | Record<string, { requests: number; successes: number; failures: number; }> | Present in source |

- [requests](session-metrics.md#requests)
- [successes](session-metrics.md#successes)
- [failures](session-metrics.md#failures)
- [bytes_in](session-metrics.md#bytes-in)
- [avg_latency_ms](session-metrics.md#avg-latency-ms)
- [status_counts](session-metrics.md#status-counts)
- [per_host](session-metrics.md#per-host)

<a id="requests"></a>

## requests

Total attempts.

Returns / value: number.

### Signature

```typescript
requests: number;
```

- [Source · sdk/nodejs/src/session.ts:5](https://github.com/Vamshavardhan50/crawlingo/blob/03cedb4858a2354754435c195ac6cb46f7e84df0/sdk/nodejs/src/session.ts#L5)

<a id="successes"></a>

## successes

Attempts returning a response.

Returns / value: number.

### Signature

```typescript
successes: number;
```

- [Source · sdk/nodejs/src/session.ts:6](https://github.com/Vamshavardhan50/crawlingo/blob/03cedb4858a2354754435c195ac6cb46f7e84df0/sdk/nodejs/src/session.ts#L6)

<a id="failures"></a>

## failures

Attempts returning an error.

Returns / value: number.

### Signature

```typescript
failures: number;
```

- [Source · sdk/nodejs/src/session.ts:7](https://github.com/Vamshavardhan50/crawlingo/blob/03cedb4858a2354754435c195ac6cb46f7e84df0/sdk/nodejs/src/session.ts#L7)

<a id="bytes-in"></a>

## bytes_in

Bytes in returned bodies.

Returns / value: number.

### Signature

```typescript
bytes_in: number;
```

- [Source · sdk/nodejs/src/session.ts:8](https://github.com/Vamshavardhan50/crawlingo/blob/03cedb4858a2354754435c195ac6cb46f7e84df0/sdk/nodejs/src/session.ts#L8)

<a id="avg-latency-ms"></a>

## avg_latency_ms

Mean attempt duration in milliseconds.

Returns / value: number.

### Signature

```typescript
avg_latency_ms: number;
```

- [Source · sdk/nodejs/src/session.ts:9](https://github.com/Vamshavardhan50/crawlingo/blob/03cedb4858a2354754435c195ac6cb46f7e84df0/sdk/nodejs/src/session.ts#L9)

<a id="status-counts"></a>

## status_counts

Counts by HTTP status.

Returns / value: Record<string, number>.

### Signature

```typescript
status_counts: Record<string, number>;
```

- [Source · sdk/nodejs/src/session.ts:10](https://github.com/Vamshavardhan50/crawlingo/blob/03cedb4858a2354754435c195ac6cb46f7e84df0/sdk/nodejs/src/session.ts#L10)

<a id="per-host"></a>

## per_host

Request, success and failure counts for each host.

Returns / value: Record<string, { requests: number; successes: number; failures: number; }>.

### Signature

```typescript
per_host: Record<string,
```

- [Source · sdk/nodejs/src/session.ts:11](https://github.com/Vamshavardhan50/crawlingo/blob/03cedb4858a2354754435c195ac6cb46f7e84df0/sdk/nodejs/src/session.ts#L11)

<a id="errors"></a>

## Errors and operational limits

See the consuming API for validation and failure behavior. Types and enum declarations do not perform network requests by themselves.

Source availability, package publication and runtime validation are separate facts. These pages describe the source snapshot, not a claim that all platforms or every API path have passed production acceptance.

- [Build and install the matching SDK](../../installation.md)
- [DatasetJob workflow](../../api-dataset-job.md)
