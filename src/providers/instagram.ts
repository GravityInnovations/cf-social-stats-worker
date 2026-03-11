import { HttpError, type Env, type StatsRequest } from "../types";

interface InstagramResponse {
  id?: string;
  username?: string;
  followers_count?: number;
  media_count?: number;
  error?: {
    message?: string;
  };
}

function getToken(env: Env): string {
  if (!env.META_IG_ACCESS_TOKEN) {
    throw new HttpError(
      500,
      "Instagram provider is available, but META_IG_ACCESS_TOKEN is not configured.",
    );
  }

  return env.META_IG_ACCESS_TOKEN;
}

export async function fetchInstagramStats(statsRequest: StatsRequest, env: Env) {
  if (statsRequest.type !== "igUserId") {
    throw new HttpError(
      400,
      "Instagram currently supports igUserId only. Username lookup is not publicly supported through the official API.",
    );
  }

  const token = getToken(env);
  const url = new URL(`https://graph.facebook.com/v22.0/${encodeURIComponent(statsRequest.value)}`);
  url.searchParams.set("fields", "id,username,followers_count,media_count");
  url.searchParams.set("access_token", token);

  const response = await fetch(url.toString());
  const payload = (await response.json()) as InstagramResponse;

  if (!response.ok || payload.error) {
    throw new HttpError(502, payload.error?.message || "Instagram Graph API request failed.");
  }

  if (!payload.id) {
    throw new HttpError(404, "Instagram user details were not found.");
  }

  return {
    igUserId: payload.id,
    username: payload.username || null,
    followers: payload.followers_count ?? 0,
    mediaCount: payload.media_count ?? 0,
  };
}