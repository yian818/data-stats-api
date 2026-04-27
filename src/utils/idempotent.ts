import { createHash } from 'crypto';
import { logger } from './logger';

const IDEMPOTENT_KEY_TTL = 5 * 60 * 1000;
const DUPLICATE_CHECK_TTL = 10 * 1000;
const MAX_PROPERTIES_SIZE = 10 * 1024;

interface CacheEntry<T> {
  value: T;
  expireAt: number;
}

class CacheManager {
  private cache: Map<string, CacheEntry<unknown>> = new Map();

  set<T>(key: string, value: T, ttl: number): void {
    this.cache.set(key, {
      value,
      expireAt: Date.now() + ttl,
    });
  }

  get<T>(key: string): T | null {
    const entry = this.cache.get(key);
    if (!entry) return null;

    if (Date.now() > entry.expireAt) {
      this.cache.delete(key);
      return null;
    }

    return entry.value as T;
  }

  has(key: string): boolean {
    const entry = this.cache.get(key);
    if (!entry) return false;

    if (Date.now() > entry.expireAt) {
      this.cache.delete(key);
      return false;
    }

    return true;
  }

  delete(key: string): void {
    this.cache.delete(key);
  }

  cleanup(): number {
    const now = Date.now();
    let deleted = 0;
    for (const [key, entry] of this.cache.entries()) {
      if (now > entry.expireAt) {
        this.cache.delete(key);
        deleted++;
      }
    }
    return deleted;
  }

  size(): number {
    return this.cache.size;
  }
}

export const cacheManager = new CacheManager();

setInterval(() => {
  const deleted = cacheManager.cleanup();
  if (deleted > 0) {
    logger.debug(`[CacheManager] 清理过期缓存，删除 ${deleted} 条记录`);
  }
}, 60 * 1000);

export function generateIdempotentKey(
  userId: string,
  eventType: string,
  eventName: string,
  timestamp: number,
  properties?: Record<string, unknown>
): string {
  const propertiesStr = properties ? JSON.stringify(properties) : '';
  const rawKey = `${userId}:${eventType}:${eventName}:${timestamp}:${propertiesStr}`;
  return createHash('sha256').update(rawKey).digest('hex');
}

export function generateRequestIdempotentKey(
  idempotencyKey: string,
  userId?: string
): string {
  const rawKey = userId ? `${userId}:${idempotencyKey}` : idempotencyKey;
  return createHash('sha256').update(rawKey).digest('hex');
}

export function isDuplicateReport(
  userId: string,
  eventType: string,
  eventName: string,
  timestamp: number,
  properties?: Record<string, unknown>
): boolean {
  const key = generateIdempotentKey(userId, eventType, eventName, timestamp, properties);
  const cacheKey = `duplicate:check:${key}`;

  if (cacheManager.has(cacheKey)) {
    logger.warn(`[Idempotent] 检测到重复上报 - userId: ${userId}, eventType: ${eventType}, eventName: ${eventName}`);
    return true;
  }

  cacheManager.set(cacheKey, true, DUPLICATE_CHECK_TTL);
  return false;
}

export function checkIdempotencyKey(
  idempotencyKey: string,
  userId?: string
): { isDuplicate: boolean; cachedResult?: unknown } {
  const key = generateRequestIdempotentKey(idempotencyKey, userId);
  const cacheKey = `idempotent:request:${key}`;

  const cached = cacheManager.get<unknown>(cacheKey);
  if (cached !== null) {
    logger.info(`[Idempotent] 幂等键命中 - key: ${idempotencyKey.substring(0, 20)}...`);
    return { isDuplicate: true, cachedResult: cached };
  }

  return { isDuplicate: false };
}

export function saveIdempotentResult(
  idempotencyKey: string,
  result: unknown,
  userId?: string
): void {
  const key = generateRequestIdempotentKey(idempotencyKey, userId);
  const cacheKey = `idempotent:request:${key}`;
  cacheManager.set(cacheKey, result, IDEMPOTENT_KEY_TTL);
  logger.debug(`[Idempotent] 保存幂等结果 - key: ${idempotencyKey.substring(0, 20)}...`);
}

export function validateProperties(properties: Record<string, unknown>): {
  isValid: boolean;
  error?: string;
  cleaned?: Record<string, unknown>;
} {
  try {
    const jsonStr = JSON.stringify(properties);
    if (jsonStr.length > MAX_PROPERTIES_SIZE) {
      return {
        isValid: false,
        error: `properties数据过大，当前大小: ${jsonStr.length} 字节，最大允许: ${MAX_PROPERTIES_SIZE} 字节`,
      };
    }

    const cleaned = cleanAndSanitize(properties);
    return { isValid: true, cleaned };
  } catch (error) {
    return {
      isValid: false,
      error: 'properties格式无效，无法序列化',
    };
  }
}

function cleanAndSanitize(value: unknown, depth: number = 0): unknown {
  const MAX_DEPTH = 10;

  if (depth > MAX_DEPTH) {
    return '[object depth limit exceeded]';
  }

  if (value === null || value === undefined) {
    return null;
  }

  if (typeof value === 'string') {
    return sanitizeString(value);
  }

  if (typeof value === 'number' || typeof value === 'boolean') {
    return value;
  }

  if (Array.isArray(value)) {
    return value.map((item) => cleanAndSanitize(item, depth + 1));
  }

  if (typeof value === 'object') {
    const cleaned: Record<string, unknown> = {};
    for (const [key, val] of Object.entries(value)) {
      const sanitizedKey = sanitizeKey(key);
      if (sanitizedKey) {
        cleaned[sanitizedKey] = cleanAndSanitize(val, depth + 1);
      }
    }
    return cleaned;
  }

  return String(value);
}

function sanitizeString(str: string): string {
  const MAX_STRING_LENGTH = 1000;
  if (str.length > MAX_STRING_LENGTH) {
    return str.substring(0, MAX_STRING_LENGTH);
  }

  return str
    .replace(/\x00/g, '')
    .replace(/[\u0000-\u0008\u000B-\u000C\u000E-\u001F]/g, '')
    .trim();
}

function sanitizeKey(key: string): string | null {
  if (!key || typeof key !== 'string') return null;

  const MAX_KEY_LENGTH = 50;
  const sanitized = key
    .replace(/[^a-zA-Z0-9_]/g, '_')
    .substring(0, MAX_KEY_LENGTH)
    .trim();

  return sanitized || null;
}

export const IDMPT_CONSTANTS = {
  IDEMPOTENT_KEY_TTL,
  DUPLICATE_CHECK_TTL,
  MAX_PROPERTIES_SIZE,
  MAX_DEPTH: 10,
  MAX_STRING_LENGTH: 1000,
  MAX_KEY_LENGTH: 50,
};
