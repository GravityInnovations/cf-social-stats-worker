import type { SiteConfig } from "../types";
import { isOriginAllowed } from "./site-config";

const ALLOWED_METHODS = "GET, POST, OPTIONS";
const ALLOWED_HEADERS = "Content-Type, Authorization";

function buildCorsHeaders(request: Request, siteConfig?: SiteConfig): Headers {
  const headers = new Headers({
    "Access-Control-Allow-Methods": ALLOWED_METHODS,
    "Access-Control-Allow-Headers": ALLOWED_HEADERS,
    Vary: "Origin",
  });

  const origin = request.headers.get("Origin");

  if (origin && siteConfig && isOriginAllowed(origin, siteConfig)) {
    headers.set("Access-Control-Allow-Origin", origin);
  }

  return headers;
}

export function handleOptions(request: Request, siteConfig?: SiteConfig): Response {
  return new Response(null, {
    status: 204,
    headers: buildCorsHeaders(request, siteConfig),
  });
}

export function withCors(response: Response, request: Request, siteConfig?: SiteConfig): Response {
  const headers = new Headers(response.headers);
  const corsHeaders = buildCorsHeaders(request, siteConfig);

  corsHeaders.forEach((value, key) => {
    headers.set(key, value);
  });

  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
}