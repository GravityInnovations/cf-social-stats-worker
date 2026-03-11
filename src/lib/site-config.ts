import type { Env, SiteConfig } from "../types";

interface RawSiteConfig {
  enabled?: unknown;
  allowedOrigins?: unknown;
}

function normalizeOrigin(origin: string): string | null {
  try {
    return new URL(origin).origin;
  } catch {
    return null;
  }
}

export async function getSiteConfig(env: Env, site: string): Promise<SiteConfig | null> {
  const rawValue = await env.SITES_CONFIG.get(`site:${site}`);

  if (!rawValue) {
    return null;
  }

  let parsed: RawSiteConfig;

  try {
    parsed = JSON.parse(rawValue) as RawSiteConfig;
  } catch {
    return null;
  }

  const allowedOrigins = Array.isArray(parsed.allowedOrigins)
    ? parsed.allowedOrigins
        .filter((origin): origin is string => typeof origin === "string")
        .map((origin) => normalizeOrigin(origin))
        .filter((origin): origin is string => Boolean(origin))
    : [];

  return {
    enabled: parsed.enabled === true,
    allowedOrigins,
  };
}

export function isOriginAllowed(origin: string | null, siteConfig: SiteConfig): boolean {
  if (!origin) {
    return true;
  }

  const normalizedOrigin = normalizeOrigin(origin);

  if (!normalizedOrigin) {
    return false;
  }

  return siteConfig.allowedOrigins.includes(normalizedOrigin);
}