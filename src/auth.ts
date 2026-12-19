import { passwordsEqual, signValue } from "./crypto.ts";

export function authorizationPolicy(env: Env): Promise<string> {
  return signValue(JSON.stringify([
    "family-authorization-v1",
    env.AUTH_GRANT_EPOCH,
    env.AUTH_PASSWORD,
    env.GOOGLE_LOGIN_ENABLED,
    env.GOOGLE_CLIENT_ID,
    env.GOOGLE_CLIENT_SECRET,
    env.GOOGLE_ALLOWED_DOMAINS,
  ]), env.COOKIE_ENCRYPTION_KEY);
}

export async function hasCurrentAuthorization(env: Env, props: unknown): Promise<boolean> {
  if (!props || typeof props !== "object" || !("authorizationPolicy" in props)) {
    return false;
  }
  return props.authorizationPolicy === await authorizationPolicy(env);
}

/**
 * 家族共有パスワード (AUTH_PASSWORD) と照合する。認可画面でのログインにだけ使う。
 * AUTH_PASSWORD 未設定時は誰も通さない。
 */
export async function verifyAuthPassword(env: Env, password: string): Promise<boolean> {
  if (!env.AUTH_PASSWORD) {
    return false;
  }
  return passwordsEqual(password, env.AUTH_PASSWORD);
}
