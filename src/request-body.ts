export const MAX_REQUEST_BODY_BYTES = 64 * 1024;

/** Read at most the configured limit before handing a replayable body to a parser. */
export async function limitRequestBody(request: Request): Promise<Request | null> {
  if (!request.body) {
    return request;
  }
  if (Number(request.headers.get("Content-Length")) > MAX_REQUEST_BODY_BYTES) {
    return null;
  }

  const reader = request.body.getReader();
  const body = new Uint8Array(MAX_REQUEST_BODY_BYTES);
  let length = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) {
        break;
      }
      if (value.byteLength > body.byteLength - length) {
        void reader.cancel().catch(() => {});
        return null;
      }
      body.set(value, length);
      length += value.byteLength;
    }
  } finally {
    reader.releaseLock();
  }
  return new Request(request, { body: body.subarray(0, length) });
}

/** Apply the OAuth endpoint limits before handing the request to the provider. */
export async function limitOAuthPost(
  request: Request,
  pathname: string,
  env: Pick<Env, "TOKEN_RATE_LIMIT" | "REGISTRATION_RATE_LIMIT">,
): Promise<Request | Response> {
  if (pathname !== "/oauth/token" && pathname !== "/oauth/register") return request;
  const limiter = pathname === "/oauth/token" ? env.TOKEN_RATE_LIMIT : env.REGISTRATION_RATE_LIMIT;
  const key = request.headers.get("CF-Connecting-IP") ?? "unknown";
  const { success } = await limiter.limit({ key });
  if (success) {
    const bounded = await limitRequestBody(request);
    if (bounded) return bounded;
  }

  const headers = new Headers({ "Cache-Control": "no-store", Vary: "Origin" });
  const origin = request.headers.get("Origin");
  if (origin) {
    headers.set("Access-Control-Allow-Origin", origin);
    headers.set("Access-Control-Expose-Headers", "WWW-Authenticate, Retry-After");
  }
  if (!success) {
    headers.set("Retry-After", "60");
    return new Response("Too many requests", { status: 429, headers });
  }
  return new Response("Request body too large", { status: 413, headers });
}
