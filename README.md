# Rooke Markets

US-first financial market information and research website. The site is a static HTML/CSS/JavaScript project with no npm dependencies.

## Production and canonical URL

- Production site: https://rooke-markets.netlify.app/
- Canonical URLs, Open Graph URLs, robots.txt and sitemap.xml use the Netlify hostname.
- Netlify publishes the repository root (see netlify.toml).
- Keep Netlify as the primary production host. Do not change the canonical hostname or redirect the site to GitHub Pages without an explicit project decision.
- GitHub Pages is configured as a separate optional mirror; it is not the canonical production URL.

## Local development

Run a local static server from the repository root:

```sh
python -m http.server 8000
```

Open http://localhost:8000/.

Run the repository checks (Node.js 20 or newer; no install step required):

```sh
node scripts/validate-site.mjs
```

The validation workflow runs on pushes and pull requests. It checks page metadata, canonical URLs, internal file references, sitemap entries and accidental hard-coded Alpaca credentials.

## Market-data architecture

| Feature | Provider / implementation | Credential status |
|---|---|---|
| Interactive charts, market overview, movers, heatmap and calendar | TradingView embedded widgets | No site API key configured in the frontend |
| Cryptocurrency stream | Binance public market-data WebSocket | Public endpoint |
| Cryptocurrency fallback | CoinGecko public REST endpoint | Public endpoint; provider limits may apply |
| SEC company submissions and 13F filing tables | SEC EDGAR through the Cloudflare Worker | Worker sends a User-Agent; configure a descriptive contact email |
| US equity snapshots | Alpaca IEX snapshots through the Cloudflare Worker | Requires server-side Alpaca credentials |

The Cloudflare Worker source is `cloudflare-worker.js`. Its current API base URL is `https://marketpulse-api.lunarphantom0007.workers.dev`.

### Cloudflare Worker environment

Configure these in the Cloudflare Worker dashboard under Settings → Variables and Secrets:

- `ALPACA_API_KEY` — secret; Alpaca API key ID.
- `ALPACA_API_SECRET` — secret; Alpaca API secret.
- `SEC_USER_AGENT` — variable; a descriptive value containing the site name and a monitored contact email, for example `Rooke Markets contact: you@example.com`.

Never put Alpaca credentials in HTML, browser JavaScript, Git commits, screenshots or public issue reports. The worker returns HTTP 503 for quote requests when the Alpaca credentials are not configured. SEC and quote providers may impose rate limits or availability restrictions.

### Netlify deployment

The `netlify.toml` file intentionally keeps the publish directory at the repository root. If the Netlify site is connected to this GitHub repository, a successful production deploy should publish commits from `main`. A GitHub commit or a successful GitHub Pages workflow does not prove that Netlify deployed the same commit.

After each Netlify deploy, verify the production deploy is marked Published and test the homepage, `/robots.txt`, `/sitemap.xml`, `/stock.html` and one investor profile on the Netlify hostname.

## Site structure

- `index.html` — homepage and market dashboard.
- `us-markets.html` — US market dashboard.
- `stock.html` — instrument chart and research page; accepts a `symbol` query parameter.
- `investors/` — SEC 13F institutional portfolio pages and shared client loader.
- `articles/` — original US market explainers and research.
- `privacy-policy.html`, `terms.html`, `disclaimer.html`, `editorial-policy.html`, `methodology.html`, `about.html`, `contact.html` — trust, policy and disclosure pages.
- `robots.txt` and `sitemap.xml` — crawler directives and indexable URL list.

## Advertising and AdSense preparation

There is no confirmed AdSense integration in the current source. Before applying, review every public page for useful original content, verify all market data and filing timestamps, ensure the privacy policy accurately describes the actual advertising and analytics providers, and make sure ads do not obscure navigation or content. Approval is determined by Google; this repository does not guarantee approval.

The contact page currently directs visitors to the public GitHub issue tracker. Add a monitored support email or private contact form before relying on it as a long-term publisher support channel. Do not invent or publish a personal email without approval.

## Security notes

- Frontend code must contain no private API keys or secrets.
- Keep credentials in Cloudflare Worker secrets, not in Netlify build variables unless a server-side build actually needs them.
- Review any new third-party script before adding it.
- Do not treat CORS as authentication; the public Worker endpoints still need sensible rate limits and monitoring.
- Keep provider errors visible as unavailable states rather than inventing market prices.
