import fs from "node:fs";
import path from "node:path";
import process from "node:process";

const ROOT = process.cwd();
const CANONICAL_ORIGIN = "https://rooke-markets.netlify.app";
const errors = [];
const warnings = [];

function walk(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    if (entry.name === ".git" || entry.name === "node_modules" || entry.name === ".github") return [];
    const full = path.join(dir, entry.name);
    return entry.isDirectory() ? walk(full) : [full];
  });
}

const files = walk(ROOT);
const htmlFiles = files.filter((file) => file.toLowerCase().endsWith(".html"));
const relative = (file) => path.relative(ROOT, file).split(path.sep).join("/");

function localTarget(sourceFile, rawUrl) {
  if (!rawUrl || rawUrl.startsWith("#") || /^(mailto:|tel:|javascript:|data:|blob:)/i.test(rawUrl)) return null;
  let parsed;
  try {
    parsed = new URL(rawUrl, "https://rooke-markets.netlify.app/" + relative(sourceFile));
  } catch {
    errors.push(`${relative(sourceFile)}: invalid URL "${rawUrl}"`);
    return null;
  }
  if (parsed.origin !== CANONICAL_ORIGIN) return null;
  let pathname;
  try { pathname = decodeURIComponent(parsed.pathname); }
  catch { errors.push(`${relative(sourceFile)}: invalid URL encoding "${rawUrl}"`); return null; }
  if (pathname === "/") pathname = "/index.html";
  else if (pathname.endsWith("/")) pathname += "index.html";
  return path.join(ROOT, pathname.replace(/^\/+/, ""));
}

for (const file of htmlFiles) {
  const html = fs.readFileSync(file, "utf8");
  const name = relative(file);
  const titles = [...html.matchAll(/<title\b[^>]*>([\s\S]*?)<\/title>/gi)];
  const descriptions = [...html.matchAll(/<meta\s+name=["']description["']\s+content=["']([^"']*)["'][^>]*>/gi)];
  const canonicals = [...html.matchAll(/<link\s+rel=["']canonical["']\s+href=["']([^"']+)["'][^>]*>/gi)];
  if (titles.length !== 1 || !titles[0][1].trim()) errors.push(`${name}: expected exactly one non-empty title`);
  if (descriptions.length !== 1 || !descriptions[0][1].trim()) errors.push(`${name}: expected exactly one non-empty meta description`);
  if (canonicals.length !== 1) errors.push(`${name}: expected exactly one canonical URL`);
  else if (!canonicals[0][1].startsWith(CANONICAL_ORIGIN + "/")) errors.push(`${name}: canonical must use ${CANONICAL_ORIGIN}`);

  for (const match of html.matchAll(/\b(?:href|src)=["']([^"']+)["']/gi)) {
    const rawUrl = match[1].trim();
    const target = localTarget(file, rawUrl);
    if (target && !fs.existsSync(target)) errors.push(`${name}: missing local reference "${rawUrl}"`);
  }

  for (const match of html.matchAll(/<a\b([^>]*)target=["']_blank["']([^>]*)>/gi)) {
    const attrs = match[1] + match[2];
    if (!/\brel=["'][^"']*\bnoopener\b/i.test(attrs)) warnings.push(`${name}: external new-tab link should include rel="noopener"`);
  }

  for (const match of html.matchAll(/<script\b[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)) {
    try { JSON.parse(match[1]); }
    catch { errors.push(`${name}: invalid JSON-LD block`); }
  }
}

const sitemapPath = path.join(ROOT, "sitemap.xml");
if (!fs.existsSync(sitemapPath)) errors.push("sitemap.xml: missing");
else {
  const sitemap = fs.readFileSync(sitemapPath, "utf8");
  const urls = [...sitemap.matchAll(/<loc>([\s\S]*?)<\/loc>/gi)].map((m) => m[1].trim());
  if (!urls.length) errors.push("sitemap.xml: contains no <loc> entries");
  if (new Set(urls).size !== urls.length) errors.push("sitemap.xml: duplicate URL entries");
  for (const value of urls) {
    let target;
    try {
      const parsed = new URL(value);
      if (parsed.origin !== CANONICAL_ORIGIN) {
        errors.push(`sitemap.xml: non-canonical host in ${value}`);
        continue;
      }
      target = localTarget(path.join(ROOT, "index.html"), value);
    } catch {
      errors.push(`sitemap.xml: invalid URL ${value}`);
      continue;
    }
    if (target && !fs.existsSync(target)) errors.push(`sitemap.xml: URL has no matching file: ${value}`);
  }
}

const robotsPath = path.join(ROOT, "robots.txt");
if (!fs.existsSync(robotsPath)) errors.push("robots.txt: missing");
else {
  const robots = fs.readFileSync(robotsPath, "utf8");
  if (!robots.includes(CANONICAL_ORIGIN + "/sitemap.xml")) errors.push("robots.txt: sitemap directive must point to the canonical sitemap");
}

const worker = fs.existsSync(path.join(ROOT, "cloudflare-worker.js"))
  ? fs.readFileSync(path.join(ROOT, "cloudflare-worker.js"), "utf8") : "";
if (/APCA-API-SECRET-KEY["']?\s*:\s*["'][^"']+["']/.test(worker)) {
  errors.push("cloudflare-worker.js: possible hard-coded Alpaca secret");
}
if (worker && (!worker.includes("env.ALPACA_API_KEY") || !worker.includes("env.ALPACA_API_SECRET"))) {
  errors.push("cloudflare-worker.js: expected server-side Alpaca environment bindings were not found");
}

const required = ["privacy-policy.html", "terms.html", "disclaimer.html", "about.html", "contact.html", "editorial-policy.html", "methodology.html"];
for (const file of required) if (!fs.existsSync(path.join(ROOT, file))) errors.push(`required trust page missing: ${file}`);

console.log(`Checked ${htmlFiles.length} HTML pages and ${files.length} repository files.`);
console.log(`Sitemap entries: ${fs.existsSync(sitemapPath) ? [...fs.readFileSync(sitemapPath, "utf8").matchAll(/<loc>/g)].length : 0}`);
for (const warning of warnings) console.warn("WARN  " + warning);
for (const error of errors) console.error("ERROR " + error);
if (errors.length) {
  console.error(`Validation failed with ${errors.length} error(s).`);
  process.exit(1);
}
console.log("Site validation passed.");
