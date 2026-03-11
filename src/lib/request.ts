import { HttpError, type Platform, type StatsRequest, SUPPORTED_PLATFORMS } from "../types";

interface RequestPayload {
  site?: unknown;
  platform?: unknown;
  type?: unknown;
  value?: unknown;
}

function trimString(value: unknown): string | undefined {
  if (typeof value !== "string") {
    return undefined;
  }

  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : undefined;
}

async function getPostPayload(request: Request): Promise<RequestPayload> {
  const contentType = request.headers.get("content-type") || "";

  if (!contentType.toLowerCase().includes("application/json")) {
    throw new HttpError(400, "POST requests must use application/json.");
  }

  let payload: unknown;

  try {
    payload = await request.json<unknown>();
  } catch {
    throw new HttpError(400, "Request body must be valid JSON.");
  }

  if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
    throw new HttpError(400, "Request body must be a JSON object.");
  }

  return payload as RequestPayload;
}

function getQueryPayload(request: Request): RequestPayload {
  const url = new URL(request.url);

  return {
    site: url.searchParams.get("site") ?? undefined,
    platform: url.searchParams.get("platform") ?? undefined,
    type: url.searchParams.get("type") ?? undefined,
    value: url.searchParams.get("value") ?? undefined,
  };
}

function normalizePlatform(value: string | undefined): Platform {
  if (!value) {
    throw new HttpError(400, "site, platform, and value are required.");
  }

  const platform = value.toLowerCase() as Platform;

  if (!SUPPORTED_PLATFORMS.includes(platform)) {
    throw new HttpError(400, `Unsupported platform: ${value}.`);
  }

  return platform;
}

function validateRequest(payload: RequestPayload): StatsRequest {
  const site = trimString(payload.site);
  const platform = normalizePlatform(trimString(payload.platform));
  const type = trimString(payload.type);
  const value = trimString(payload.value);

  if (!site || !value) {
    throw new HttpError(400, "site, platform, and value are required.");
  }

  return { site, platform, type, value };
}

export async function parseRequest(request: Request): Promise<StatsRequest> {
  const method = request.method.toUpperCase();
  const queryPayload = getQueryPayload(request);

  if (method === "GET") {
    return validateRequest(queryPayload);
  }

  if (method === "POST") {
    const bodyPayload = await getPostPayload(request);

    return validateRequest({
      site: bodyPayload.site ?? queryPayload.site,
      platform: bodyPayload.platform ?? queryPayload.platform,
      type: bodyPayload.type ?? queryPayload.type,
      value: bodyPayload.value ?? queryPayload.value,
    });
  }

  throw new HttpError(405, "Method not allowed.");
}

export function getOptionsSite(request: Request): string | undefined {
  const site = new URL(request.url).searchParams.get("site");
  return trimString(site);
}