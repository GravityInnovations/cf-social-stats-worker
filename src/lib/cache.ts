import type { ExecutionContext } from "@cloudflare/workers-types";
import type { NormalizedSuccessResponse, StatsRequest } from "../types";

const CACHE_TTL_SECONDS = 7200;

function buildCacheUrl(statsRequest: StatsRequest): string {
  const url = new URL("https://social-stats-cache.internal/stats");
  url.searchParams.set("site", statsRequest.site);
  url.searchParams.set("platform", statsRequest.platform);
  url.searchParams.set("type", statsRequest.type ?? "");
  url.searchParams.set("value", statsRequest.value);
  return url.toString();
}

export function buildCacheKey(statsRequest: StatsRequest): Request {
  return new Request(buildCacheUrl(statsRequest), { method: "GET" });
}

export async function maybeGetCached(statsRequest: StatsRequest): Promise<Response | null> {
  const cachedResponse = await caches.default.match(buildCacheKey(statsRequest));

  if (!cachedResponse) {
    return null;
  }

  const cachedBody = (await cachedResponse.json()) as NormalizedSuccessResponse;
  const bodyWithCacheFlag: NormalizedSuccessResponse = {
    ...cachedBody,
    cached: true,
  };

  const headers = new Headers(cachedResponse.headers);
  headers.set("Content-Type", "application/json; charset=utf-8");
  headers.set("X-Cache", "HIT");

  return new Response(JSON.stringify(bodyWithCacheFlag), {
    status: cachedResponse.status,
    headers,
  });
}

export function maybeStoreCached(
  statsRequest: StatsRequest,
  response: Response,
  ctx: ExecutionContext,
): void {
  if (response.status < 200 || response.status >= 300) {
    return;
  }

  const headers = new Headers(response.headers);
  headers.set("Cache-Control", `public, max-age=${CACHE_TTL_SECONDS}`);

  const responseToCache = new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });

  ctx.waitUntil(caches.default.put(buildCacheKey(statsRequest), responseToCache.clone()));
}