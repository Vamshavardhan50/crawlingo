import { JsCrawl } from './native.js';
import { Session } from './session';
import { DatasetResult } from './dataset';
import { PaginationConfig } from './pagination';
import { callNative, callNativeAsync } from './errors';

export class Crawl {
  private readonly inner: JsCrawl;

  private readonly session: Session;

  constructor(startUrl: string, session?: Session, inner?: JsCrawl) {
    this.session = session ?? new Session();
    this.inner = inner ?? new JsCrawl(startUrl, this.session.inner);
  }

  public static resumable(startUrl: string, session: Session, path: string): Crawl {
    const inner = callNative(() => JsCrawl.resumable(startUrl, session.inner, path));
    return new Crawl(startUrl, session, inner);
  }

  public autoMatch(enabled: boolean): this {
    this.session.autoMatch(enabled);
    return this;
  }

  public follow(selector: string): this {
    this.inner.follow(selector);
    return this;
  }

  public withPagination(config: PaginationConfig): this {
    this.inner.withPagination(config.inner);
    return this;
  }

  public limit(limitNum: number): this {
    this.inner.limit(limitNum);
    return this;
  }

  public depth(depthNum: number): this {
    this.inner.depth(depthNum);
    return this;
  }

  public concurrency(n: number): this {
    this.inner.concurrency(n);
    return this;
  }

  public delay(seconds: number): this {
    this.inner.delay(seconds);
    return this;
  }

  public field(
    name: string,
    selector: string,
    options?: {
      selectorType?: 'css' | 'xpath';
      defaultVal?: string;
      extractType?: string;
    }
  ): this {
    this.inner.field(name, selector, options?.selectorType ?? 'css', options?.defaultVal, options?.extractType);
    return this;
  }

  public webhook(url: string): this {
    this.inner.webhook(url);
    return this;
  }

  public respectRobots(enabled: boolean): this {
    this.inner.respectRobots(enabled);
    return this;
  }

  public cancel(): void {
    this.inner.cancel();
  }

  public schedule(intervalSeconds: number): void {
    if (!Number.isInteger(intervalSeconds) || intervalSeconds < 1 || intervalSeconds > 0xffffffff) {
      throw new RangeError('intervalSeconds must be a positive 32-bit integer');
    }
    callNative(() => this.inner.schedule(intervalSeconds));
  }

  public async run(): Promise<DatasetResult[]> {
    const raw = await callNativeAsync(() => this.inner.run());
    return raw.map(r => new DatasetResult(r));
  }
}
