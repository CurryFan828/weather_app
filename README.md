# Weather App

A small React + Vite weather app: search any city and see the current
conditions, temperature (°C / °F), humidity and wind.

**Live:** https://weather-app.isaacstanek.com

## How it works

The whole app runs as one **Cloudflare Worker** (free plan):

- **Frontend:** the React app is built by Vite into `dist/`, and the Worker
  serves it as static assets. Unknown paths fall back to `index.html` (SPA).
- **Backend:** requests to `/api/*` go to [`worker/index.ts`](worker/index.ts),
  which calls OpenWeatherMap with the API key stored as a Cloudflare secret.
  The key never reaches the browser.

| Route | Purpose |
|---|---|
| `GET /api/weather?q=<city>&units=metric\|imperial` | Current weather by city name |
| `GET /api/weather?lat=<n>&lon=<n>&units=metric\|imperial` | Current weather by coordinates |
| `GET /api/geo?q=<city>` | Up to 5 matching cities (search suggestions) |

## Project structure

```
index.html              page shell (title, meta, favicon)
public/                 static files copied as-is (favicon.svg)
src/                    React app
  components/WeatherApp.jsx   main UI; calls /api/weather and /api/geo
  assets/images/        weather icons
worker/index.ts         Cloudflare Worker (API proxy + asset serving)
wrangler.jsonc          Worker config: name, assets, custom domain
.github/workflows/deploy.yml  auto-deploy on push to main
```

## Run locally

Requires Node.js 20+ and a free [OpenWeatherMap](https://openweathermap.org/api) API key.

```bash
npm install
cp .dev.vars.example .dev.vars   # then put your key in .dev.vars (gitignored)
npm run dev                      # builds, then serves at http://localhost:8787
```

`npm run dev` runs the real Worker locally, so the frontend and `/api/*`
behave exactly like production. (`npm run dev:ui` starts plain Vite with hot
reload, but the API routes won't work there.)

Other scripts: `npm run build`, `npm run lint`, `npm run deploy`.

## Deploying

**Automatic:** every push to `main` runs the GitHub Actions workflow in
`.github/workflows/deploy.yml`, which builds the app and deploys it with
Wrangler. It uses the repo secrets `CLOUDFLARE_API_TOKEN` and
`CLOUDFLARE_ACCOUNT_ID`.

**Manual (if ever needed):** `npm run deploy` (needs `npx wrangler login`).

**API key:** stored as a Worker secret, not in the repo. To change it:

```bash
npx wrangler secret put WEATHER_API_KEY
```
