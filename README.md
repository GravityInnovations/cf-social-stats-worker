# Cloudflare Social Stats Worker

This project provides a minimal but production-minded Cloudflare Worker that exposes a single `/stats` endpoint for normalized social and review stats across multiple providers.

It supports:

- `GET /stats?...` and `POST /stats`
- Site-based access control using the `SITES_CONFIG` KV namespace
- Origin allowlists from KV-backed site config
- Normalized JSON responses across providers
- Two-hour edge caching with the Cloudflare Cache API
- Google Places, YouTube, Facebook, and Instagram provider modules

## Request shape

The Worker accepts this shape through query parameters or a JSON POST body:

```json
{
  "site": "amber",
  "platform": "google",
  "type": "placeId",
  "value": "ChIJ..."
}
```

Required fields:

- `site`
- `platform`
- `value`

Supported platforms:

- `google`
- `youtube`
- `facebook`
- `instagram`

## Example request URLs

- `/stats?site=amber&platform=google&type=placeId&value=ChIJ...`
- `/stats?site=amber&platform=google&type=query&value=Amber%20Assist`
- `/stats?site=amber&platform=youtube&type=channelId&value=UC...`
- `/stats?site=amber&platform=youtube&type=query&value=MrBeast`
- `/stats?site=amber&platform=facebook&type=pageId&value=cocacola`
- `/stats?site=amber&platform=instagram&type=igUserId&value=178414...`

## Response format

Successful responses:

```json
{
  "ok": true,
  "platform": "google",
  "type": "placeId",
  "value": "ChIJ...",
  "cached": false,
  "data": {
    "placeId": "ChIJ...",
    "name": "Amber Assist",
    "rating": 4.7,
    "reviewCount": 183,
    "topReviews": []
  }
}
```

Error responses:

```json
{
  "ok": false,
  "platform": "google",
  "type": "placeId",
  "value": "ChIJ...",
  "error": "message"
}
```

## Local development

1. Install dependencies:

```bash
npm install
```

2. Start the Worker locally:

```bash
npm run dev
```

3. Typecheck the project:

```bash
npm run typecheck
```

## KV binding

The Worker expects an existing KV namespace bound as `SITES_CONFIG`.

Example key:

```text
site:amber
```

Example value:

```json
{
  "enabled": true,
  "allowedOrigins": [
    "https://www.amber-assist.com",
    "https://amber-assist.com",
    "http://localhost:3000"
  ],
  "brevo": { "apiKey": "dummy", "listId": 5 },
  "basin": { "endpoint": "https://usebasin.com/f/example" }
}
```

Only `enabled` and `allowedOrigins` are used by this Worker.

Update the placeholder KV IDs in `wrangler.jsonc` before deploying.

## Secrets

Add provider credentials with Wrangler secrets as needed:

```bash
wrangler secret put GOOGLE_PLACES_API_KEY
wrangler secret put YOUTUBE_API_KEY
wrangler secret put META_PAGE_ACCESS_TOKEN
wrangler secret put META_IG_ACCESS_TOKEN
```

Notes:

- Google Places requires `GOOGLE_PLACES_API_KEY`.
- YouTube Data API requires `YOUTUBE_API_KEY`.
- Facebook requires a valid Meta Graph API page access token.
- Instagram requires official Meta/Instagram Graph API setup and an Instagram user ID.
- Facebook and Instagram providers are implemented now, but they only work once the relevant Meta setup and tokens are in place.

## CORS notes

- Allowed origins are read from the site config in KV.
- The Worker reflects the allowed `Origin` and sets `Vary: Origin`.
- Methods allowed: `GET`, `POST`, `OPTIONS`.
- Headers allowed: `Content-Type`, `Authorization`.
- For browser preflight requests, include `site` in the query string so the Worker can resolve the correct site config during `OPTIONS`.

## Cache behavior

- Successful responses are cached at the edge for 2 hours.
- Failed responses are not cached.
- Successful responses include `Cache-Control: public, max-age=7200`.
- Responses include `X-Cache: HIT` or `X-Cache: MISS`.

## curl examples

GET example:

```bash
curl "http://127.0.0.1:8787/stats?site=amber&platform=google&type=query&value=Amber%20Assist"
```

POST example:

```bash
curl -X POST "http://127.0.0.1:8787/stats?site=amber" \
  -H "Content-Type: application/json" \
  -d '{
    "platform": "youtube",
    "type": "query",
    "value": "MrBeast"
  }'
```

Deploy when ready:

```bash
npm run deploy
```
