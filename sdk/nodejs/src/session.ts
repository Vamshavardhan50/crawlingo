import { JsSession } from './native.js';
import { callNative } from './errors';

export interface SessionMetrics {
  requests: number;
  successes: number;
  failures: number;
  bytes_in: number;
  avg_latency_ms: number;
  status_counts: Record<string, number>;
  per_host: Record<string, { requests: number; successes: number; failures: number }>;
}

export class Session {
  public readonly inner: JsSession;

  constructor(inner?: JsSession) {
    this.inner = inner ?? new JsSession();
  }

  /** Load TOML/JSON and CRAWLINGO_* environment overrides with Rust validation. */
  public static fromConfig(path?: string): Session {
    return new Session(callNative(() => JsSession.fromConfig(path)));
  }

  public headers(headers: Record<string, string>): this {
    callNative(() => this.inner.headers(headers));
    return this;
  }

  public cookies(cookies: Record<string, string>): this {
    callNative(() => this.inner.cookies(cookies));
    return this;
  }

  /** Snapshot of explicit session defaults; this is not a browser cookie jar. */
  public getCookies(): Record<string, string> {
    return callNative(() => this.inner.getCookies());
  }

  /** Remove a default cookie. A missing name is a no-op. */
  public deleteCookie(name: string): this {
    callNative(() => this.inner.deleteCookie(name));
    return this;
  }

  /** Remove all default cookies. */
  public clearCookies(): this {
    callNative(() => this.inner.clearCookies());
    return this;
  }

  /** Additional attempts after the initial request. Zero disables retries. */
  public retries(count: number): this {
    if (!Number.isInteger(count) || count < 0 || count > 0xffffffff) {
      throw new RangeError('retries must be an integer between 0 and 4294967295');
    }
    callNative(() => this.inner.retries(count));
    return this;
  }

  /** Exponential delay multiplier, finite and >= 1. */
  public retryBackoff(factor: number): this {
    if (!Number.isFinite(factor) || factor < 1) {
      throw new RangeError('retryBackoff must be finite and >= 1');
    }
    callNative(() => this.inner.retryBackoff(factor));
    return this;
  }

  /** Initial delay in whole seconds (0–86400); Retry-After takes precedence. */
  public retryDelay(seconds: number): this {
    if (!Number.isInteger(seconds) || seconds < 0 || seconds > 86400) {
      throw new RangeError('retryDelay must be an integer between 0 and 86400 seconds');
    }
    callNative(() => this.inner.retryDelay(seconds));
    return this;
  }

  public metrics(): SessionMetrics {
    return callNative(() => this.inner.metrics()) as SessionMetrics;
  }

  public enableResponseCache(maxEntries = 1024, ttlSeconds = 300): this {
    if (![maxEntries, ttlSeconds].every(n => Number.isInteger(n) && n >= 0 && n <= 0xffffffff) || !maxEntries) {
      throw new RangeError('Cache capacity must be positive and TTL nonnegative, both 32-bit integers');
    }
    callNative(() => this.inner.enableResponseCache(maxEntries, ttlSeconds));
    return this;
  }

  public basicAuth(username: string, password: string): this {
    callNative(() => this.inner.setAuth('basic', username, password));
    return this;
  }

  public bearerAuth(token: string): this {
    callNative(() => this.inner.setAuth('bearer', '', token));
    return this;
  }

  public headerAuth(name: string, value: string): this {
    callNative(() => this.inner.setAuth('header', name, value));
    return this;
  }

  public apiKeyAuth(name: string, value: string): this {
    callNative(() => this.inner.setAuth('query', name, value));
    return this;
  }

  public proxy(proxyUrl: string): this {
    callNative(() => this.inner.proxy(proxyUrl));
    return this;
  }

  public rateLimit(requestsPerSecond: number): this {
    if (!Number.isFinite(requestsPerSecond) || requestsPerSecond < 0) {
      throw new RangeError('rateLimit must be finite and nonnegative (0 disables pacing)');
    }
    callNative(() => this.inner.rateLimit(requestsPerSecond));
    return this;
  }

  public autoMatch(enabled: boolean): this {
    callNative(() => this.inner.autoMatch(enabled));
    return this;
  }

  public timeout(seconds: number): this {
    if (!Number.isInteger(seconds) || seconds < 1 || seconds > 86400) {
      throw new RangeError('timeout must be an integer between 1 and 86400 seconds');
    }
    callNative(() => this.inner.timeout(seconds));
    return this;
  }

  public fingerprintPath(path: string): this {
    callNative(() => this.inner.fingerprintPath(path));
    return this;
  }

  public fetcherTier(tier: 'standard' | 'stealthy' | 'browser'): this {
    callNative(() => this.inner.fetcherTier(tier));
    return this;
  }

  public browserProfile(profile: 'chrome' | 'firefox' | 'safari'): this {
    callNative(() => this.inner.browserProfile(profile));
    return this;
  }

  public autoMatchWeights(weights: Record<string, number>): this {
    callNative(() => this.inner.autoMatchWeights(weights));
    return this;
  }

  public proxyPool(proxies: string[]): this {
    callNative(() => this.inner.proxyPool(proxies));
    return this;
  }

  public proxyProvider(url: string | null): this {
    callNative(() => this.inner.proxyProvider(url));
    return this;
  }

  public clone(): Session {
    return new Session(callNative(() => this.inner.clone()));
  }

  public destroy(): void {
    callNative(() => this.inner.destroy());
  }
}
