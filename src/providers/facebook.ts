import { HttpError, type Env, type StatsRequest } from "../types";

interface MetaGraphErrorResponse {
  error?: {
    message?: string;
  };
}

interface FacebookPageResponse extends MetaGraphErrorResponse {
  id?: string;
  name?: string;
  fan_count?: number;
  followers_count?: number;
}

function getToken(env: Env): string {
  if (!env.META_PAGE_ACCESS_TOKEN) {
    throw new HttpError(
      500,
      "Facebook provider is available, but META_PAGE_ACCESS_TOKEN is not configured.",
    );
  }

  return env.META_PAGE_ACCESS_TOKEN;
}

export async function fetchFacebookStats(statsRequest: StatsRequest, env: Env) {
  const token = getToken(env);
  const url = new URL(`https://graph.facebook.com/v22.0/${encodeURIComponent(statsRequest.value)}`);
  url.searchParams.set("fields", "id,name,fan_count,followers_count");
  url.searchParams.set("access_token", token);

  const response = await fetch(url.toString());
  const payload = (await response.json()) as FacebookPageResponse;

  if (!response.ok || payload.error) {
    throw new HttpError(502, payload.error?.message || "Facebook Graph API request failed.");
  }

  if (!payload.id) {
    throw new HttpError(404, "Facebook page details were not found.");
  }

  return {
    pageId: payload.id,
    name: payload.name || statsRequest.value,
    likes: payload.fan_count ?? 0,
    followers: payload.followers_count ?? 0,
  };
}