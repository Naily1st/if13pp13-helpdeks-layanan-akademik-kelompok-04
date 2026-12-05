import { Request } from 'express';

interface AttemptBucket {
  count: number;
  resetAt: number;
}

export interface LoginRateLimiterOptions {
  maxFailedAttempts?: number;
  maxIpFailedAttempts?: number;
  windowMs?: number;
}

export interface RateLimitCheckResult {
  blocked: boolean;
  retryAfterSeconds: number;
}

/**
 * [NFR-01] Pembatas percobaan login gagal beruntun (anti brute-force)
 * berbasis kombinasi alamat IP dan email akun.
 */
export function createLoginRateLimiter(options: LoginRateLimiterOptions = {}) {
  const maxFailedAttempts = options.maxFailedAttempts ?? 5;
  const maxIpFailedAttempts = options.maxIpFailedAttempts ?? 25;
  const windowMs = options.windowMs ?? 60_000;

  const accountBuckets = new Map<string, AttemptBucket>();
  const ipBuckets = new Map<string, AttemptBucket>();

  function getClientIp(req: Request): string {
    const forwarded = req.headers['x-forwarded-for'];
    if (typeof forwarded === 'string' && forwarded.trim().length > 0) {
      return forwarded.split(',')[0].trim();
    }
    return req.ip || req.socket.remoteAddress || 'unknown';
  }

  function pruneExpired(now: number): void {
    if (accountBuckets.size > 500) {
      for (const [k, v] of accountBuckets.entries()) {
        if (v.resetAt <= now) accountBuckets.delete(k);
      }
    }
    if (ipBuckets.size > 500) {
      for (const [k, v] of ipBuckets.entries()) {
        if (v.resetAt <= now) ipBuckets.delete(k);
      }
    }
  }

  function getActiveBucket(
    store: Map<string, AttemptBucket>,
    key: string,
    now: number
  ): AttemptBucket | undefined {
    const bucket = store.get(key);
    if (!bucket) return undefined;
    if (bucket.resetAt <= now) {
      store.delete(key);
      return undefined;
    }
    return bucket;
  }

  function incrementBucket(
    store: Map<string, AttemptBucket>,
    key: string,
    now: number
  ): void {
    const existing = getActiveBucket(store, key, now);
    if (existing) {
      existing.count += 1;
      return;
    }
    store.set(key, {
      count: 1,
      resetAt: now + windowMs,
    });
  }

  return {
    check(req: Request, normalizedEmail: string): RateLimitCheckResult {
      const now = Date.now();
      pruneExpired(now);

      const ip = getClientIp(req);
      const accountKey = `${ip}:${normalizedEmail}`;

      const ipBucket = getActiveBucket(ipBuckets, ip, now);
      if (ipBucket && ipBucket.count >= maxIpFailedAttempts) {
        return {
          blocked: true,
          retryAfterSeconds: Math.max(
            1,
            Math.ceil((ipBucket.resetAt - now) / 1000)
          ),
        };
      }

      const accBucket = getActiveBucket(accountBuckets, accountKey, now);
      if (accBucket && accBucket.count >= maxFailedAttempts) {
        return {
          blocked: true,
          retryAfterSeconds: Math.max(
            1,
            Math.ceil((accBucket.resetAt - now) / 1000)
          ),
        };
      }

      return { blocked: false, retryAfterSeconds: 0 };
    },

    recordFailure(req: Request, normalizedEmail: string): void {
      const now = Date.now();
      const ip = getClientIp(req);
      const accountKey = `${ip}:${normalizedEmail}`;

      incrementBucket(ipBuckets, ip, now);
      if (normalizedEmail) {
        incrementBucket(accountBuckets, accountKey, now);
      }
    },

    resetAccount(req: Request, normalizedEmail: string): void {
      const ip = getClientIp(req);
      accountBuckets.delete(`${ip}:${normalizedEmail}`);
    },
  };
}
