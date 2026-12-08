# Rooke Markets

US-first financial market information and research website. Static HTML/CSS/JavaScript; no npm dependencies.

## Live website and hosting

- **Current public website:** https://lunarphantom0007-prog.github.io/marketpulse/
- **GitHub repository:** https://github.com/lunarphantom0007-prog/marketpulse
- **GitHub Pages is the current live host.** The deployment workflow publishes the repository and prepares the project-site paths before upload.
- **Previous Netlify URL:** https://rooke-markets.netlify.app/ — keep it intact; it may show an older deployment until Netlify publishing is available again.
- No custom domain, DNS, Netlify configuration, or redirect is changed by the GitHub Pages workflow.

During GitHub Pages deployment, `scripts/prepare-github-pages.mjs` rewrites the published copy's canonical URLs, Open Graph URLs, structured-data URLs, root-relative links/assets, sitemap, and robots.txt to the GitHub Pages project URL. The source files retain the Netlify hostname so the old Netlify build configuration is not silently repointed.

## Local development and validation

Run a local static server from the repository root:

```sh
python -m http.server 8000
```

Open http://localhost:8000/.

Run the source checks (Node.js 20 or newer; no install step required):

```sh
node scripts/validate-site.mjs
```

The validation workflow checks page metadata, source canonical URLs, local file references, sitemap entries, required trust pages, JSON-LD syntax, and accidental hard-coded Alpaca credentials. The Pages deployment workflow also validates the transformed output's canonical URLs, Open Graph URLs, sitemap coverage, robots directive, and project-path links before deployment.

## Market-data architecture

| Feature | Provider / implementation | Credential status |
|---|---|---|
| Interactive charts, market overview, movers, heatmap and calendar | TradingView embedded widgets | No site API key configured in the frontend |
| Cryptocurrency stream | Binance public market-data WebSocket | Public endpoint |
| Cryptocurrency fallback | CoinGecko public REST endpoint | Public endpoint; provider limits may apply |
| SEC company submissions and 13F filing tables | SEC EDGAR through the Cloudflare Worker | Worker sends a User-Agent; configure a descriptive contact email |
| US equity snapshots | Alpaca IEX snapshots through the Cloudflare Worker | Requires server-side Alpaca credentials |

The Cloudflare Worker source is `cloudflare-worker.js`. Its API base URL is `https://marketpulse-api.lunarphantom0007.workers.dev`.

### Cloudflare Worker environment

Configure these in the Cloudflare Worker dashboard under Settings → Variables and Secrets:

- `ALPACA_API_KEY` — secret; Alpaca API key ID.
- `ALPACA_API_SECRET` — secret; Alpaca API secret.
- `SEC_USER_AGENT` — variable; a descriptive value containing the site name and a monitored contact email.

Never put Alpaca credentials in HTML, browser JavaScript, Git commits, screenshots or public issue reports. The worker returns HTTP 503 for quote requests when Alpaca credentials are not configured. SEC and quote providers may impose rate limits or availability restrictions.

## Site structure

- `index.html` — homepage and market dashboard.
- `us-markets.html` — US market dashboard.
- `stock.html` — instrument chart and research page; accepts a `symbol` query parameter.
- `investors/` — SEC 13F institutional portfolio pages and shared client loader.
- `articles/` — US market explainers and research.
- `privacy-policy.html`, `terms.html`, `disclaimer.html`, `editorial-policy.html`, `methodology.html`, `about.html`, `contact.html` — trust, policy and disclosure pages.
- `robots.txt` and `sitemap.xml` — crawler directives and indexable URL list.

## Publishing and search indexing

Every push to `main` triggers the GitHub Pages deployment workflow. A successful GitHub Actions run confirms that GitHub Pages accepted the deployment; it does not guarantee search-engine indexing or traffic.

After the public URL is stable:
1. Verify the URL-prefix property in Google Search Console.
2. Submit `https://lunarphantom0007-prog.github.io/marketpulse/sitemap.xml`.
3. Inspect the homepage, a market page, one investor profile, an article, `/robots.txt`, and `/sitemap.xml`.
4. Monitor indexing and Core Web Vitals in Search Console.

## Editorial and data quality

Prioritize original US-market analysis, transparent data timestamps, source links to SEC/official releases, methodology notes, and clear distinctions between reported 13F holdings and current market values. A 13F filing is delayed and does not reveal a fund's complete current portfolio. Quote coverage depends on provider availability; unavailable data should remain clearly unavailable rather than being estimated.

The contact page currently directs visitors to the public GitHub issue tracker. A monitored support email or private contact form can be added when one is approved; do not publish an unmonitored or invented address.

## Security

- Keep private API keys and secrets out of frontend files.
- Store credentials in Cloudflare Worker secrets.
- Do not treat CORS as authentication; public Worker endpoints still need sensible rate limits and monitoring.
- Review third-party scripts before adding them.
- Keep provider errors visible as unavailable states rather than inventing market prices.
