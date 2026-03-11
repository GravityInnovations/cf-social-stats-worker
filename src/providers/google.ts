import { HttpError, type Env, type StatsRequest } from "../types";

interface GoogleFindPlaceResponse {
  candidates?: Array<{
    place_id?: string;
  }>;
  status?: string;
  error_message?: string;
}

interface GooglePlaceDetailsResponse {
  result?: {
    place_id?: string;
    name?: string;
    rating?: number;
    user_ratings_total?: number;
    reviews?: Array<{
      author_name?: string;
      rating?: number;
      text?: string;
      relative_time_description?: string;
      time?: number;
    }>;
  };
  status?: string;
  error_message?: string;
}

function getApiKey(env: Env): string {
  if (!env.GOOGLE_PLACES_API_KEY) {
    throw new HttpError(500, "Google provider is configured, but GOOGLE_PLACES_API_KEY is missing.");
  }

  return env.GOOGLE_PLACES_API_KEY;
}

async function fetchGoogleJson<T>(url: string): Promise<T> {
  const response = await fetch(url);

  if (!response.ok) {
    throw new HttpError(502, `Google API request failed with status ${response.status}.`);
  }

  return (await response.json()) as T;
}

async function resolvePlaceId(value: string, apiKey: string): Promise<string> {
  const url = new URL("https://maps.googleapis.com/maps/api/place/findplacefromtext/json");
  url.searchParams.set("input", value);
  url.searchParams.set("inputtype", "textquery");
  url.searchParams.set("fields", "place_id");
  url.searchParams.set("key", apiKey);

  const payload = await fetchGoogleJson<GoogleFindPlaceResponse>(url.toString());

  if (payload.status && payload.status !== "OK") {
    if (payload.status === "ZERO_RESULTS") {
      throw new HttpError(404, "Google place not found for the provided query.");
    }

    throw new HttpError(502, payload.error_message || `Google find place failed with status ${payload.status}.`);
  }

  const placeId = payload.candidates?.[0]?.place_id;

  if (!placeId) {
    throw new HttpError(404, "Google place not found for the provided query.");
  }

  return placeId;
}

export async function fetchGoogleStats(statsRequest: StatsRequest, env: Env) {
  const apiKey = getApiKey(env);
  const placeId = statsRequest.type === "query"
    ? await resolvePlaceId(statsRequest.value, apiKey)
    : statsRequest.value;

  const url = new URL("https://maps.googleapis.com/maps/api/place/details/json");
  url.searchParams.set("place_id", placeId);
  url.searchParams.set("fields", "place_id,name,rating,user_ratings_total,reviews");
  url.searchParams.set("reviews_sort", "newest");
  url.searchParams.set("key", apiKey);

  const payload = await fetchGoogleJson<GooglePlaceDetailsResponse>(url.toString());

  if (payload.status && payload.status !== "OK") {
    throw new HttpError(502, payload.error_message || `Google place details failed with status ${payload.status}.`);
  }

  const place = payload.result;

  if (!place?.place_id) {
    throw new HttpError(404, "Google place details were not found.");
  }

  return {
    placeId: place.place_id,
    name: place.name || statsRequest.value,
    rating: place.rating ?? null,
    reviewCount: place.user_ratings_total ?? 0,
    topReviews: (place.reviews ?? []).slice(0, 5).map((review) => ({
      author: review.author_name || "Unknown",
      rating: review.rating ?? null,
      text: review.text || "",
      relativeTime: review.relative_time_description || "",
      publishedTime: review.time ?? null,
    })),
  };
}