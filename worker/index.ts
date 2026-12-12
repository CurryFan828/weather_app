// Cloudflare Worker: serves the React app (static assets) and a tiny API
// that proxies OpenWeatherMap so the API key never reaches the browser.
//
//   GET /api/weather?q=<city>&units=metric|imperial
//   GET /api/weather?lat=<n>&lon=<n>&units=metric|imperial
//   GET /api/geo?q=<city>            (city search suggestions, max 5)

interface Env {
  ASSETS: Fetcher;
  WEATHER_API_KEY: string;
}

const OWM = "https://api.openweathermap.org";

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json; charset=utf-8" },
  });

async function proxy(upstream: URL, env: Env, cacheSeconds: number): Promise<Response> {
  upstream.searchParams.set("appid", env.WEATHER_API_KEY);
  const res = await fetch(upstream.toString(), {
    cf: { cacheTtl: cacheSeconds, cacheEverything: true },
  });
  return new Response(res.body, {
    status: res.status,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": `public, max-age=${cacheSeconds}`,
    },
  });
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    const p = url.searchParams;

    if (!url.pathname.startsWith("/api/")) {
      return env.ASSETS.fetch(request);
    }
    if (request.method !== "GET") {
      return json({ error: "Method not allowed" }, 405);
    }
    if (!env.WEATHER_API_KEY) {
      return json({ error: "Server is missing WEATHER_API_KEY" }, 500);
    }

    if (url.pathname === "/api/weather") {
      const units = p.get("units") === "imperial" ? "imperial" : "metric";
      const upstream = new URL(`${OWM}/data/2.5/weather`);
      upstream.searchParams.set("units", units);

      const q = p.get("q")?.trim();
      const lat = Number(p.get("lat"));
      const lon = Number(p.get("lon"));
      if (q) {
        upstream.searchParams.set("q", q.slice(0, 100));
      } else if (p.has("lat") && p.has("lon") && Number.isFinite(lat) && Number.isFinite(lon)) {
        upstream.searchParams.set("lat", String(lat));
        upstream.searchParams.set("lon", String(lon));
      } else {
        return json({ error: "Provide q, or lat and lon" }, 400);
      }
      return proxy(upstream, env, 300);
    }

    if (url.pathname === "/api/geo") {
      const q = p.get("q")?.trim();
      if (!q) return json([]);
      const upstream = new URL(`${OWM}/geo/1.0/direct`);
      upstream.searchParams.set("q", q.slice(0, 100));
      upstream.searchParams.set("limit", "5");
      return proxy(upstream, env, 86400);
    }

    return json({ error: "Not found" }, 404);
  },
} satisfies ExportedHandler<Env>;
