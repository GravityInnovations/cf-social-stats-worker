import { HttpError, type Env, type StatsRequest } from "../types";

interface YouTubeSearchResponse {
  items?: Array<{
    id?: {
      channelId?: string;
    };
  }>;
}

interface YouTubeChannelsResponse {
  items?: Array<{
    id?: string;
    snippet?: {
      title?: string;
    };
    statistics?: {
      subscriberCount?: string;
      videoCount?: string;
      viewCount?: string;
    };
  }>;
}

function getApiKey(env: Env): string {
  if (!env.YOUTUBE_API_KEY) {
    throw new HttpError(500, "YouTube provider is configured, but YOUTUBE_API_KEY is missing.");
  }

  return env.YOUTUBE_API_KEY;
}

async function fetchYouTubeJson<T>(url: string): Promise<T> {
  const response = await fetch(url);

  if (!response.ok) {
    throw new HttpError(502, `YouTube API request failed with status ${response.status}.`);
  }

  return (await response.json()) as T;
}

async function resolveChannelId(value: string, apiKey: string): Promise<string> {
  const url = new URL("https://www.googleapis.com/youtube/v3/search");
  url.searchParams.set("part", "snippet");
  url.searchParams.set("type", "channel");
  url.searchParams.set("maxResults", "1");
  url.searchParams.set("q", value);
  url.searchParams.set("key", apiKey);

  const payload = await fetchYouTubeJson<YouTubeSearchResponse>(url.toString());
  const channelId = payload.items?.[0]?.id?.channelId;

  if (!channelId) {
    throw new HttpError(404, "YouTube channel not found for the provided query.");
  }

  return channelId;
}

export async function fetchYouTubeStats(statsRequest: StatsRequest, env: Env) {
  const apiKey = getApiKey(env);
  const channelId = statsRequest.type === "channelId"
    ? statsRequest.value
    : await resolveChannelId(statsRequest.value, apiKey);

  const url = new URL("https://www.googleapis.com/youtube/v3/channels");
  url.searchParams.set("part", "snippet,statistics");
  url.searchParams.set("id", channelId);
  url.searchParams.set("key", apiKey);

  const payload = await fetchYouTubeJson<YouTubeChannelsResponse>(url.toString());
  const channel = payload.items?.[0];

  if (!channel?.id) {
    throw new HttpError(404, "YouTube channel details were not found.");
  }

  return {
    channelId: channel.id,
    title: channel.snippet?.title || statsRequest.value,
    subscriberCount: channel.statistics?.subscriberCount || "0",
    videoCount: channel.statistics?.videoCount || "0",
    viewCount: channel.statistics?.viewCount || "0",
  };
}