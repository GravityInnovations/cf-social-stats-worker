import type { NormalizedResponse, SiteConfig } from "../types";
import { withCors } from "./cors";

export function json(
  data: NormalizedResponse,
  status: number,
  request: Request,
  siteConfig?: SiteConfig,
  extraHeaders?: HeadersInit,
): Response {
  const headers = new Headers(extraHeaders);
  headers.set("Content-Type", "application/json; charset=utf-8");

  return withCors(
    new Response(JSON.stringify(data), {
      status,
      headers,
    }),
    request,
    siteConfig,
  );
}