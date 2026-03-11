import { maybeGetCached, maybeStoreCached } from "./lib/cache";
import { handleOptions } from "./lib/cors";
import { parseRequest, getOptionsSite } from "./lib/request";
import { json } from "./lib/response";
import { getSiteConfig, isOriginAllowed } from "./lib/site-config";
import { fetchFacebookStats } from "./providers/facebook";
import { fetchGoogleStats } from "./providers/google";
import { fetchInstagramStats } from "./providers/instagram";
import { fetchYouTubeStats } from "./providers/youtube";
import { HttpError, type Env, type NormalizedErrorResponse, type Platform, type StatsRequest } from "./types";

type ProviderHandler = (statsRequest: StatsRequest, env: Env) => Promise<unknown>;

interface ErrorContext {
  site?: string;
  platform?: string;
  type?: string;
  value?: string;
}

const providerHandlers: Record<Platform, ProviderHandler> = {
  google: fetchGoogleStats,
  youtube: fetchYouTubeStats,
  facebook: fetchFacebookStats,
  instagram: fetchInstagramStats,
};

function buildErrorBody(statsRequest: ErrorContext, message: string): NormalizedErrorResponse {
  return {
    ok: false,
    platform: statsRequest.platform,
    type: statsRequest.type,
    value: statsRequest.value,
    error: message,
  };
}

function successHeaders(cacheStatus: "HIT" | "MISS"): HeadersInit {
  return {
    "Cache-Control": "public, max-age=7200",
    "X-Cache": cacheStatus,
  };
}

function errorHeaders(): HeadersInit {
  return {
    "X-Cache": "MISS",
  };
}

async function handleStatsRequest(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
  const statsRequest = await parseRequest(request);
  const siteConfig = await getSiteConfig(env, statsRequest.site);

  if (!siteConfig || !siteConfig.enabled) {
    throw new HttpError(403, "Site is not enabled.");
  }

  const origin = request.headers.get("Origin");

  if (!isOriginAllowed(origin, siteConfig)) {
    return json(
      buildErrorBody(statsRequest, "Origin is not allowed for this site."),
      403,
      request,
      siteConfig,
      errorHeaders(),
    );
  }

  const cachedResponse = await maybeGetCached(statsRequest);

  if (cachedResponse) {
    return json(
      {
        ...(await cachedResponse.json()),
      },
      cachedResponse.status,
      request,
      siteConfig,
      cachedResponse.headers,
    );
  }

  try {
    const providerData = await providerHandlers[statsRequest.platform](statsRequest, env);
    const response = json(
      {
        ok: true,
        platform: statsRequest.platform,
        type: statsRequest.type,
        value: statsRequest.value,
        cached: false,
        data: providerData,
      },
      200,
      request,
      siteConfig,
      successHeaders("MISS"),
    );

    maybeStoreCached(statsRequest, response.clone(), ctx);
    return response;
  } catch (error) {
    if (error instanceof HttpError) {
      return json(
        buildErrorBody(statsRequest, error.message),
        error.status,
        request,
        siteConfig,
        errorHeaders(),
      );
    }

    return json(
      buildErrorBody(statsRequest, "Unexpected server error."),
      500,
      request,
      siteConfig,
      errorHeaders(),
    );
  }
}

export default {
  async fetch(request, env, ctx): Promise<Response> {
    const method = request.method.toUpperCase();
    const url = new URL(request.url);

    if (url.pathname !== "/stats") {
      return json(buildErrorBody({}, "Not found."), 404, request, undefined, errorHeaders());
    }

    if (!["GET", "POST", "OPTIONS"].includes(method)) {
      return json(buildErrorBody({}, "Method not allowed."), 405, request, undefined, errorHeaders());
    }

    if (method === "OPTIONS") {
      const site = getOptionsSite(request);

      if (!site) {
        return json(
          buildErrorBody({}, "OPTIONS requests must include ?site=... so allowed origins can be resolved."),
          400,
          request,
          undefined,
          errorHeaders(),
        );
      }

      const siteConfig = await getSiteConfig(env, site);

      if (!siteConfig || !siteConfig.enabled) {
        return json(buildErrorBody({ site }, "Site is not enabled."), 403, request, undefined, errorHeaders());
      }

      if (!isOriginAllowed(request.headers.get("Origin"), siteConfig)) {
        return json(
          buildErrorBody({ site }, "Origin is not allowed for this site."),
          403,
          request,
          siteConfig,
          errorHeaders(),
        );
      }

      return handleOptions(request, siteConfig);
    }

    try {
      return await handleStatsRequest(request, env, ctx);
    } catch (error) {
      const partialRequest = method === "GET"
        ? {
            site: url.searchParams.get("site") ?? undefined,
            platform: url.searchParams.get("platform") ?? undefined,
            type: url.searchParams.get("type") ?? undefined,
            value: url.searchParams.get("value") ?? undefined,
          }
        : {};

      if (error instanceof HttpError) {
        return json(
          buildErrorBody(partialRequest, error.message),
          error.status,
          request,
          undefined,
          errorHeaders(),
        );
      }

      return json(
        buildErrorBody(partialRequest, "Unexpected server error."),
        500,
        request,
        undefined,
        errorHeaders(),
      );
    }
  },
} satisfies ExportedHandler<Env>;