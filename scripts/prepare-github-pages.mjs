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
  // GitHub project sites live below /marketpulse/, so root-relative assets and links need that prefix.
  html = html.replace(/(\\b(?:href|src|action|poster)=["'])\\/(?!\\/|marketpulse\\/)/gi, "$1" + BASE_PATH + "/");
  html = html.replace(/url\\((["']?)\\/(?!\\/|marketpulse\\/)/gi, "url($1" + BASE_PATH + "/");
  fs.writeFileSync(file, html);
  htmlCount++;
}

const sitemapPath = path.join(ROOT, "sitemap.xml");
if (fs.existsSync(sitemapPath)) {
  let sitemap = fs.readFileSync(sitemapPath, "utf8");
  sitemap = sitemap.replaceAll("\\\\n", "\n").replaceAll(OLD_ORIGIN, ORIGIN + BASE_PATH);
  const urls = [...sitemap.matchAll(/<loc>([\\s\\S]*?)<\\/loc>/gi)].map((match) => match[1].trim());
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

console.log(`Prepared ${htmlCount} HTML pages for ${ORIGIN + BASE_PATH}/`);
