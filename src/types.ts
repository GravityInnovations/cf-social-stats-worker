export const SUPPORTED_PLATFORMS = ["google", "youtube", "facebook", "instagram"] as const;

export type Platform = (typeof SUPPORTED_PLATFORMS)[number];

export interface Env {
  SITES_CONFIG: KVNamespace;
  GOOGLE_PLACES_API_KEY?: string;
  YOUTUBE_API_KEY?: string;
  META_PAGE_ACCESS_TOKEN?: string;
  META_IG_ACCESS_TOKEN?: string;
}

export interface StatsRequest {
  site: string;
  platform: Platform;
  type?: string;
  value: string;
}

export interface SiteConfig {
  enabled: boolean;
  allowedOrigins: string[];
}

export interface NormalizedSuccessResponse<TData = unknown> {
  ok: true;
  platform: Platform;
  type?: string;
  value: string;
  cached: boolean;
  data: TData;
}

export interface NormalizedErrorResponse {
  ok: false;
  platform?: string;
  type?: string;
  value?: string;
  error: string;
}

export type NormalizedResponse<TData = unknown> =
  | NormalizedSuccessResponse<TData>
  | NormalizedErrorResponse;

export class HttpError extends Error {
  readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.name = "HttpError";
    this.status = status;
  }
}