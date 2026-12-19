import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { authorizationPolicy, hasCurrentAuthorization } from "./auth.ts";
import { limitOAuthPost, limitRequestBody, MAX_REQUEST_BODY_BYTES } from "./request-body.ts";

describe("request body limit", () => {
  it("preserves the payload at the size limit", async () => {
    const body = "x".repeat(MAX_REQUEST_BODY_BYTES);
    const request = new Request("https://piyo.example/mcp", { method: "POST", body });
    const bounded = await limitRequestBody(request);
    assert.equal(await bounded?.text(), body);
  });

  it("rejects an oversized declared body before consuming it", async () => {
    const request = new Request("https://piyo.example/mcp", {
      method: "POST",
      headers: { "Content-Length": String(MAX_REQUEST_BODY_BYTES + 1) },
      body: "x",
    });
    assert.equal(await limitRequestBody(request), null);
    assert.equal(request.bodyUsed, false);
  });

  it("rejects cumulative bytes over the limit when content length is absent", async () => {
    const request = new Request("https://piyo.example/mcp", {
      method: "POST",
      // Node requires duplex for a streaming request body.
      duplex: "half",
      body: new ReadableStream<Uint8Array>({
        start(controller) {
          controller.enqueue(new Uint8Array(MAX_REQUEST_BODY_BYTES));
          controller.enqueue(new Uint8Array(1));
          controller.close();
        },
      }),
    } as RequestInit);
    assert.equal(await limitRequestBody(request), null);
  });
});

describe("OAuth POST error responses", () => {
  const origin = "https://client.example";
  for (const path of ["/oauth/register", "/oauth/token"]) {
    for (const status of [413, 429]) {
      it(`exposes the ${status} response to a browser posting to ${path}`, async () => {
        const limiter = { limit: async () => ({ success: status !== 429 }) };
        const unused = { limit: async () => assert.fail("unexpected rate limiter") };
        const request = new Request(`https://piyo.example${path}`, {
          method: "POST",
          headers: { Origin: origin },
          body: status === 413 ? "x".repeat(MAX_REQUEST_BODY_BYTES + 1) : "x",
        });
        const result = await limitOAuthPost(request, new URL(request.url).pathname, {
          TOKEN_RATE_LIMIT: path === "/oauth/token" ? limiter : unused,
          REGISTRATION_RATE_LIMIT: path === "/oauth/register" ? limiter : unused,
        });
        assert.ok(result instanceof Response);
        assert.equal(result.status, status);
        assert.equal(result.headers.get("Access-Control-Allow-Origin"), origin);
        assert.equal(result.headers.get("Vary"), "Origin");
        assert.ok(result.headers.get("Access-Control-Expose-Headers")?.split(/,\s*/).includes("Retry-After"));
        assert.equal(result.headers.get("Retry-After"), status === 429 ? "60" : null);
      });
    }
  }
});

describe("authorization policy", () => {
  const env = {
    AUTH_PASSWORD: "initial password",
    COOKIE_ENCRYPTION_KEY: "test signing key",
    AUTH_GRANT_EPOCH: "initial",
    GOOGLE_LOGIN_ENABLED: "true",
    GOOGLE_ALLOWED_DOMAINS: "example.org",
  } as Env;

  it("accepts a grant issued under the current policy", async () => {
    const props = { authorizationPolicy: await authorizationPolicy(env) };
    assert.equal(await hasCurrentAuthorization(env, props), true);
  });

  it("rejects legacy grants without a policy marker", async () => {
    assert.equal(await hasCurrentAuthorization(env, { family: true }), false);
  });

  for (const change of [
    { AUTH_PASSWORD: "new password" },
    { GOOGLE_ALLOWED_DOMAINS: "another.example" },
    { GOOGLE_LOGIN_ENABLED: "false" },
    { AUTH_GRANT_EPOCH: "new epoch" },
  ]) {
    it(`rejects an existing grant when ${Object.keys(change)[0]} changes`, async () => {
      const props = { authorizationPolicy: await authorizationPolicy(env) };
      assert.equal(await hasCurrentAuthorization({ ...env, ...change }, props), false);
    });
  }
});
