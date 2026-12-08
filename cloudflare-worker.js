export default {
  async fetch(request, env) {
    const origin = request.headers.get("Origin") || "";
    const allowedOrigins = new Set(["https://lunarphantom0007-prog.github.io", "https://rooke-markets.netlify.app"]);
    const cors = {
      "Access-Control-Allow-Origin": allowedOrigins.has(origin) ? origin : "null",
      "Access-Control-Allow-Methods": "GET, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type",
      "Vary": "Origin"
    };

    if (request.method === "OPTIONS") return new Response(null, { headers: cors });
    if (request.method !== "GET") return Response.json({ error: "Method not allowed" }, { status: 405, headers: cors });

    const url = new URL(request.url);
    const secHeaders = { "User-Agent": env.SEC_USER_AGENT || "RookeMarkets/1.0", "Accept-Encoding": "gzip, deflate" };

    // SEC submissions API: data.sec.gov blocks browser CORS, so requests are proxied server-side.
    if (url.pathname.startsWith("/sec/submissions/")) {
      const path = url.pathname.slice("/sec".length);
      if (!/^\/submissions\/CIK\d{10}\.json$/.test(path)) {
        return Response.json({ error: "Invalid SEC submissions path" }, { status: 400, headers: cors });
      }
      return proxy("https://data.sec.gov" + path, secHeaders, cors);
    }

    // SEC filing archives and machine-readable 13F information tables.
    if (url.pathname.startsWith("/sec/archives/")) {
      const path = url.pathname.slice("/sec/archives".length);
      if (!/^\/edgar\/data\/\d+\/[0-9]{18}\/[A-Za-z0-9._-]+$/.test(path)) {
        return Response.json({ error: "Invalid SEC archive path" }, { status: 400, headers: cors });
      }
      return proxy("https://www.sec.gov/Archives" + path, secHeaders, cors);
    }

    if (url.pathname === "/sec/tickers") {
      return proxy("https://www.sec.gov/files/company_tickers.json", secHeaders, cors);
    }

    // Existing Alpaca IEX snapshots endpoint.
    if (url.pathname === "/" ) {
      if (!env.ALPACA_API_KEY || !env.ALPACA_API_SECRET) {
        return Response.json({ error: "Market-data credentials are not configured." }, { status: 503, headers: cors });
      }
      const symbols = (url.searchParams.get("symbols") || "AAPL").toUpperCase();
      if (!/^[A-Z0-9,.-]{1,200}$/.test(symbols)) {
        return Response.json({ error: "Invalid symbols" }, { status: 400, headers: cors });
      }
      try {
        const response = await fetch(
          `https://data.alpaca.markets/v2/stocks/snapshots?symbols=${encodeURIComponent(symbols)}&feed=iex`,
          { headers: {
            "APCA-API-KEY-ID": env.ALPACA_API_KEY,
            "APCA-API-SECRET-KEY": env.ALPACA_API_SECRET
          }}
        );
        return new Response(await response.text(), {
          status: response.status,
          headers: { ...cors, "Content-Type": "application/json", "Cache-Control": "no-store" }
        });
      } catch {
        return Response.json({ error: "Market data request failed" }, { status: 502, headers: cors });
      }
    }

    return Response.json({ error: "Not found" }, { status: 404, headers: cors });
    
    async function proxy(target, headers, corsHeaders) {
      try {
        const response = await fetch(target, { headers });
        return new Response(await response.text(), {
          status: response.status,
          headers: {
            ...corsHeaders,
            "Content-Type": response.headers.get("Content-Type") || "application/json; charset=utf-8",
            "Cache-Control": "public, max-age=300"
          }
        });
      } catch {
        return Response.json({ error: "SEC data request failed" }, { status: 502, headers: corsHeaders });
      }
    }
  }
};