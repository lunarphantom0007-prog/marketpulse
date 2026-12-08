import fs from "node:fs";
import path from "node:path";

const ROOT = process.cwd();
const ORIGIN = "https://lunarphantom0007-prog.github.io";
const BASE_PATH = "/marketpulse";
const OLD_ORIGIN = "https://rooke-markets.netlify.app";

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
