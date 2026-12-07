export default {
  async fetch(request, env) {
    const origin = request.headers.get("Origin") || "";
    const allowedOrigin = "https://lunarphantom0007-prog.github.io";
    const cors = {
      "Access-Control-Allow-Origin": origin === allowedOrigin ? allowedOrigin : "null",
      "Access-Control-Allow-Methods": "GET, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type",
      "Vary": "Origin"
    };

    if (request.method === "OPTIONS") return new Response(null, { headers: cors });

    const url = new URL(request.url);
    if (url.pathname === "/" && request.method === "GET") {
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
  }
};
