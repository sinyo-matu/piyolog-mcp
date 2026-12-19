const DEFAULT_CHILD_NAME = "Baby";

export const ACCESS_TOKEN_TTL_SECONDS = 60 * 60;
/** Refresh token lifetime when AUTH_TTL_SECONDS is unset. */
export const DEFAULT_AUTH_TTL_SECONDS = 30 * 24 * 60 * 60;
// Registered clients need to survive token expiry so users can reconnect.
export const CLIENT_REGISTRATION_TTL_SECONDS = 180 * 24 * 60 * 60;
const KV_MIN_TTL_SECONDS = 60;

export function childName(env: Env): string {
  const value = env.CHILD_NAME?.trim();
  return value && value.length > 0 ? value : DEFAULT_CHILD_NAME;
}

/**
 * リフレッシュトークンの有効期間 (秒)。
 * 不正な値や KV の最小 TTL (60 秒) 未満の値は無視して既定値を使う。
 */
export function authTtlSeconds(env: Env): number {
  const raw = env.AUTH_TTL_SECONDS?.trim();
  if (!raw) {
    return DEFAULT_AUTH_TTL_SECONDS;
  }
  const parsed = Number(raw);
  if (!Number.isSafeInteger(parsed) || parsed < KV_MIN_TTL_SECONDS) {
    return DEFAULT_AUTH_TTL_SECONDS;
  }
  return parsed;
}
