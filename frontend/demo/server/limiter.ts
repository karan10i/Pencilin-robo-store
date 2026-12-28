import { refuse } from "./errors";

/** Refuses an email or a browser that tries too often, like Limiter in the backend. */
export class Limiter {
  private seen = new Map<string, number[]>();

  constructor(
    private times: number,
    private minutes: number,
  ) {}

  check(key: string) {
    const recent = (this.seen.get(key) ?? []).filter((time) => time > Date.now() - this.minutes * 60_000);
    this.seen.set(key, recent);
    if (recent.length >= this.times) refuse(429, `Too many tries. Wait ${this.minutes} minutes and try again.`);
  }

  add(key: string) {
    this.seen.set(key, [...(this.seen.get(key) ?? []), Date.now()]);
  }
}
