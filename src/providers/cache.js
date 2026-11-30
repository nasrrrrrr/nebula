'use strict';

/** Small in-memory TTL cache with in-flight request de-duplication. */
class TtlCache {
  constructor(limit = 800) {
    this.limit = limit;
    this.entries = new Map();
    this.pending = new Map();
  }

  get(key) {
    const hit = this.entries.get(key);
    if (!hit) return undefined;
    if (hit.expires <= Date.now()) {
      this.entries.delete(key);
      return undefined;
    }
    return hit.value;
  }

  set(key, value, ttlMs) {
    if (this.entries.size >= this.limit) this.entries.delete(this.entries.keys().next().value);
    this.entries.set(key, { value, expires: Date.now() + ttlMs });
    return value;
  }

  /** Returns the cached value or runs `load` once for concurrent callers. */
  async wrap(key, ttlMs, load) {
    const cached = this.get(key);
    if (cached !== undefined) return cached;
    if (this.pending.has(key)) return this.pending.get(key);
    const job = (async () => {
      try {
        return this.set(key, await load(), ttlMs);
      } finally {
        this.pending.delete(key);
      }
    })();
    this.pending.set(key, job);
    return job;
  }

  clear() {
    this.entries.clear();
    this.pending.clear();
  }
}

module.exports = { TtlCache };
