export default {
  async fetch(request, env) {
    const origin = request.headers.get("Origin") || "";
    const allowedOrigin = "https://lunarphantom0007-prog.github.io";
    const cors = {
      "Access-Control-Allow-Origin": origin === allowedOrigin ? allowedOrigin : "null",
      "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type",
      "Vary": "Origin"
    };

    if (request.method === "OPTIONS") return new Response(null, { headers: cors });

    const url = new URL(request.url);

    // Existing Alpaca market-data endpoint — retained.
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

    // Gemini-powered MarketPulse AI endpoint.
    if (url.pathname === "/ai" && request.method === "POST") {
      if (!env.GEMINI_API_KEY) {
        return Response.json({ error: "Gemini API key is not configured in the Worker." }, { status: 503, headers: cors });
      }
      let body;
      try { body = await request.json(); }
      catch { return Response.json({ error: "Invalid JSON body." }, { status: 400, headers: cors }); }

      const message = typeof body.message === "string" ? body.message.trim() : "";
      if (!message || message.length > 1800) {
        return Response.json({ error: "Question must be between 1 and 1800 characters." }, { status: 400, headers: cors });
      }

      const history = Array.isArray(body.history) ? body.history.slice(-8) : [];
      const safeHistory = history.map(item => {
        const role = item && item.role === "assistant" ? "MarketPulse AI" : "User";
        const content = item && typeof item.content === "string" ? item.content.slice(0, 1800) : "";
        return content ? role + ": " + content : "";
      }).filter(Boolean).join("\n");

      let marketContext = "No verified live quote context was supplied. Do not invent current prices, performance, news, analyst ratings, or financial figures. State when current data is needed.";
      const ticker = typeof body.symbol === "string" ? body.symbol.trim().toUpperCase() : "";
      if (/^[A-Z][A-Z0-9.-]{0,11}$/.test(ticker) && env.ALPACA_API_KEY && env.ALPACA_API_SECRET) {
        try {
          const quoteResponse = await fetch(
            `https://data.alpaca.markets/v2/stocks/snapshots?symbols=${encodeURIComponent(ticker)}&feed=iex`,
            { headers: {
              "APCA-API-KEY-ID": env.ALPACA_API_KEY,
              "APCA-API-SECRET-KEY": env.ALPACA_API_SECRET
            }}
          );
          if (quoteResponse.ok) {
            const snapshots = await quoteResponse.json();
            const snap = snapshots[ticker];
            if (snap && snap.latestTrade) {
              const trade = snap.latestTrade, day = snap.dailyBar || {}, prev = snap.prevDailyBar || {};
              marketContext = "Verified Alpaca IEX snapshot for US ticker " + ticker +
                ". Latest trade: " + trade.p + " USD. Trade timestamp: " + (trade.t || "not supplied") +
                ". Day high: " + (day.h ?? "not supplied") + ". Day low: " + (day.l ?? "not supplied") +
                ". Day volume: " + (day.v ?? "not supplied") + ". Previous daily close: " + (prev.c ?? "not supplied") +
                ". This is IEX feed data and may be delayed or differ from consolidated exchange data. Do not infer anything not in this snapshot.";
            }
          }
        } catch { /* AI can still answer without a live quote. */ }
      }

      const prompt = [
        "You are MarketPulse AI, a careful financial-market education and research assistant.",
        "Answer clearly and practically. Explain assumptions, calculations and risks. Never fabricate prices, current events, company results, forecasts or sources.",
        "If the user asks for current market news or data not included below, say you do not have verified current information for it. Do not claim to have browsed the web.",
        "Distinguish facts from interpretation. Do not give guaranteed returns or personalized buy/sell instructions. For investment decisions, explain risks and encourage independent research.",
        "Use concise headings and bullet points when useful. The user may ask about Indian or global markets; do not pretend an Alpaca US quote covers Indian exchanges.",
        "MARKET DATA CONTEXT:\n" + marketContext,
        "RECENT CONVERSATION:\n" + (safeHistory || "No previous messages."),
        "LATEST USER QUESTION:\n" + message
      ].join("\n\n");

      try {
        const response = await fetch("https://generativelanguage.googleapis.com/v1beta/interactions", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-goog-api-key": env.GEMINI_API_KEY,
            "Api-Revision": "2026-05-20"
          },
          body: JSON.stringify({ model: "gemini-3.8-flash", input: prompt, store: false })
        });
        const result = await response.json();
        if (!response.ok) {
          return Response.json({ error: result.error?.message || "Gemini request failed." }, { status: 502, headers: cors });
        }
        const answer = (result.steps || [])
          .filter(step => step.type === "model_output")
          .flatMap(step => step.content || [])
          .filter(part => part.type === "text" && typeof part.text === "string")
          .map(part => part.text)
          .join("\n")
          || result.output_text
          || "";
        if (!answer) return Response.json({ error: "Gemini returned an empty response." }, { status: 502, headers: cors });
        return Response.json({ answer, model: "gemini-3.8-flash" }, {
          headers: { ...cors, "Cache-Control": "no-store" }
        });
      } catch {
        return Response.json({ error: "AI request could not be completed." }, { status: 502, headers: cors });
      }
    }

    return Response.json({ error: "Not found" }, { status: 404, headers: cors });
  }
};