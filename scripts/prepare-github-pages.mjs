import fs from "node:fs";
import path from "node:path";

const ROOT = process.cwd();
const ORIGIN = "https://lunarphantom0007-prog.github.io";
const BASE_PATH = "/marketpulse";
const OLD_ORIGIN = "https://rooke-markets.netlify.app";

const TITLE_OVERRIDES = {
  "articles/index.html": "US Stock Market Research and Analysis | Rooke Markets",
  "articles/federal-reserve-interest-rates.html": "Federal Reserve Rates: Effects on US Stocks",
  "articles/forex-trading-basics-us.html": "Forex Trading for Beginners: Pairs, Pips and Risk",
  "articles/nvidia-stock-price-moves.html": "Why NVIDIA Stock Moves: Earnings and AI Demand",
  "articles/sp500-weekly-analysis.html": "S&P 500 Weekly Analysis: Five Signals to Watch",
  "articles/warren-buffett-latest-13f.html": "Warren Buffett's Latest 13F: What It Reveals",
  "forex-trading.html": "Forex Trading: Major Currency Pairs and USD",
  "investors/appaloosa-management.html": "David Tepper Portfolio: Appaloosa 13F Holdings",
  "investors/baupost-group.html": "Seth Klarman Portfolio: Baupost 13F Holdings",
  "investors/berkshire-hathaway.html": "Warren Buffett Portfolio: Berkshire 13F Holdings",
  "investors/bridgewater-associates.html": "Ray Dalio Portfolio: Bridgewater 13F Holdings",
  "investors/citadel-advisors.html": "Ken Griffin Portfolio: Citadel 13F Holdings",
  "investors/coatue-management.html": "Philippe Laffont Portfolio: Coatue 13F Holdings",
  "investors/d-e-shaw.html": "D. E. Shaw Portfolio: 13F Holdings",
  "investors/duquesne-family-office.html": "Stanley Druckenmiller: Duquesne 13F Portfolio",
  "investors/elliott-investment-management.html": "Paul Singer Portfolio: Elliott 13F Holdings",
  "investors/pershing-square.html": "Bill Ackman Portfolio: Pershing Square 13F",
  "investors/renaissance-technologies.html": "Jim Simons Portfolio: Renaissance 13F Holdings",
  "investors/scion-asset-management.html": "Michael Burry Portfolio: Scion 13F Holdings",
  "investors/tiger-global.html": "Chase Coleman Portfolio: Tiger Global 13F",
  "investors/two-sigma.html": "Two Sigma Portfolio: 13F Holdings",
  "investors/viking-global.html": "Andreas Halvorsen Portfolio: Viking 13F",
  "us-markets.html": "US Stock Market Today: S&P 500, Nasdaq and Dow"
};

const DESCRIPTION_OVERRIDES = {
  "stock.html": "Explore US stock charts, market quotes, technical indicators and company research for S&P 500, Nasdaq and NYSE-listed shares.",
  "forex-trading.html": "Major forex pairs, EUR/USD, GBP/USD and USD/JPY charts, US dollar trends, Eastern Time trading hours and beginner guides.",
  "investors/index.html": "Compare SEC 13F filings from 24 hedge funds and institutions. Review reported stock holdings, quarterly changes and filing dates.",
  "investors/duquesne-family-office.html": "Review Stanley Druckenmiller's reported Duquesne 13F holdings, filing dates, share counts and quarter-to-quarter changes.",
  "investors/elliott-investment-management.html": "Review Paul Singer's reported Elliott 13F holdings, filing dates, share counts and quarter-to-quarter changes.",
  "investors/renaissance-technologies.html": "Review Renaissance Technologies' reported 13F holdings, filing dates, share counts and quarter-to-quarter changes."
};

function walk(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    if ([".git", "node_modules", ".github"].includes(entry.name)) return [];
    const full = path.join(dir, entry.name);
    return entry.isDirectory() ? walk(full) : [full];
  });
}

const files = walk(ROOT);
let htmlCount = 0;
for (const file of files.filter((name) => name.toLowerCase().endsWith(".html"))) {
  let html = fs.readFileSync(file, "utf8");
  html = html.replaceAll(OLD_ORIGIN, ORIGIN + BASE_PATH);
  const rel = path.relative(ROOT, file).split(path.sep).join("/");
  const route = rel === "index.html" ? "/" :
    rel === "investors/index.html" ? "/investors/" :
    rel === "articles/index.html" ? "/articles/" : "/" + rel;
  const expectedCanonical = ORIGIN + BASE_PATH + route;
  // Force canonical and social URL tags to the actual GitHub Pages URL.
  html = html.replace(/(<link\s+rel=["']canonical["']\s+href=["'])[^"']*(["'][^>]*>)/i, "$1" + expectedCanonical + "$2");
  html = html.replace(/(<meta\s+property=["']og:url["']\s+content=["'])[^"']*(["'][^>]*>)/i, "$1" + expectedCanonical + "$2");
  if (TITLE_OVERRIDES[rel]) {
    html = html.replace(/<title[^>]*>[\s\S]*?<\/title>/i, "<title>" + TITLE_OVERRIDES[rel] + "</title>");
  }
  if (DESCRIPTION_OVERRIDES[rel]) {
    html = html.replace(/(<meta\s+name=["']description["']\s+content=["'])[^"']*(["'][^>]*>)/i, "$1" + DESCRIPTION_OVERRIDES[rel] + "$2");
  }
  let titleText = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1]?.replace(/&amp;/g, "&").trim();
  if (titleText && titleText.length > 60) {
    let compactTitle = titleText.replace(/\s*\|\s*Rooke Markets$/i, "").replace(/\s+Holdings$/i, "");
    compactTitle = compactTitle.replace(/\s+Investment Management/gi, "").replace(/\s+Family Office/gi, "");
    if (compactTitle.length > 60) compactTitle = compactTitle.slice(0, 59).replace(/\s+\S*$/, "").trim();
    html = html.replace(/<title[^>]*>[\s\S]*?<\/title>/i, "<title>" + compactTitle + "</title>");
  }
  let descriptionText = html.match(/<meta\s+name=["']description["']\s+content=["']([^"']*)["']/i)?.[1];
  if (descriptionText && descriptionText.length > 160) {
    let compactDescription = descriptionText.replace(/\s+on Rooke Markets\.?$/i, "");
    if (compactDescription.length > 160) compactDescription = compactDescription.slice(0, 157).replace(/\s+\S*$/, "").trim() + "...";
    html = html.replace(/(<meta\s+name=["']description["']\s+content=["'])[^"']*(["'][^>]*>)/i, "$1" + compactDescription + "$2");
  }
  // GitHub project sites live below /marketpulse/, so root-relative assets and links need that prefix.
  html = html.replace(/(\b(?:href|src|action|poster)=["'])\/(?!\/|marketpulse\/)/gi, "$1" + BASE_PATH + "/");
  html = html.replace(/url\((["']?)\/(?!\/|marketpulse\/)/gi, "url($1" + BASE_PATH + "/");
  fs.writeFileSync(file, html);
  htmlCount++;
}

const sitemapPath = path.join(ROOT, "sitemap.xml");
if (fs.existsSync(sitemapPath)) {
  let sitemap = fs.readFileSync(sitemapPath, "utf8");
  sitemap = sitemap.replaceAll("\\n", "\n").replaceAll(OLD_ORIGIN, ORIGIN + BASE_PATH);
  const urls = [...sitemap.matchAll(/<loc>([\s\S]*?)<\/loc>/gi)].map((match) => match[1].trim());
  if (!urls.length || urls.some((url) => !url.startsWith(ORIGIN + BASE_PATH + "/"))) {
    throw new Error("GitHub Pages sitemap validation failed: missing or non-canonical URL");
  }
  fs.writeFileSync(sitemapPath, sitemap.endsWith("\n") ? sitemap : sitemap + "\n");
}

const robotsPath = path.join(ROOT, "robots.txt");
if (fs.existsSync(robotsPath)) {
  let robots = fs.readFileSync(robotsPath, "utf8");
  robots = robots.replaceAll(OLD_ORIGIN, ORIGIN + BASE_PATH);
  fs.writeFileSync(robotsPath, robots.endsWith("\n") ? robots : robots + "\n");
}

const expectedUrls = new Set();
for (const file of files.filter((name) => name.toLowerCase().endsWith(".html"))) {
  const rel = path.relative(ROOT, file).split(path.sep).join("/");
  const route = rel === "index.html" ? "/" :
    rel === "investors/index.html" ? "/investors/" :
    rel === "articles/index.html" ? "/articles/" : "/" + rel;
  const expected = ORIGIN + BASE_PATH + route;
  const html = fs.readFileSync(file, "utf8");
  const canonicals = [...html.matchAll(/<link\s+rel=["']canonical["']\s+href=["']([^"']+)["'][^>]*>/gi)];
  if (canonicals.length !== 1 || canonicals[0][1] !== expected) {
    throw new Error("Canonical validation failed for " + rel + "; expected " + expected);
  }
  if (html.includes(OLD_ORIGIN)) throw new Error("Old Netlify hostname remains in " + rel);
  const ogUrls = [...html.matchAll(/<meta\s+property=["']og:url["']\s+content=["']([^"']+)["'][^>]*>/gi)];
  if (ogUrls.some((match) => match[1] !== expected)) throw new Error("Open Graph URL mismatch in " + rel);
  const title = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1]?.replace(/&amp;/g, "&").trim();
  const description = html.match(/<meta\s+name=["']description["']\s+content=["']([^"']*)["']/i)?.[1];
  if (!title || title.length > 60) throw new Error("Title validation failed for " + rel + ": " + (title || "missing"));
  if (!description || description.length > 160) throw new Error("Meta description validation failed for " + rel + ": " + (description || "missing"));
  if (/\b(?:href|src|action|poster)=["']\/(?!\/|marketpulse\/)/i.test(html)) {
    throw new Error("Unprefixed root-relative URL remains in " + rel);
  }
  expectedUrls.add(expected);
}

const sitemapText = fs.readFileSync(sitemapPath, "utf8");
const sitemapUrls = [...sitemapText.matchAll(/<loc>([\s\S]*?)<\/loc>/gi)].map((match) => match[1].trim());
if (sitemapUrls.length !== expectedUrls.size || new Set(sitemapUrls).size !== sitemapUrls.length) {
  throw new Error("Sitemap count or duplicate URL validation failed");
}
if (sitemapUrls.some((url) => !expectedUrls.has(url))) {
  throw new Error("Sitemap contains a URL that does not match a published HTML page");
}
const robotsText = fs.readFileSync(robotsPath, "utf8");
if (!robotsText.includes("Sitemap: " + ORIGIN + BASE_PATH + "/sitemap.xml")) {
  throw new Error("robots.txt sitemap directive is missing or incorrect");
}

console.log("Prepared " + htmlCount + " HTML pages for " + ORIGIN + BASE_PATH + "/");
