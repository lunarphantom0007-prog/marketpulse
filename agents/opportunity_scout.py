#!/usr/bin/env python3
"""ULTRON Opportunity Scout: research signals -> AI analysis -> Telegram briefing.

This agent researches public RSS/Hacker News signals and sends an evidence-linked
opportunity memo. It does not buy, sell, publish, message prospects, or spend money.
"""
import json
import os
import sys
import time
import urllib.parse
import urllib.request
import xml.etree.ElementTree as ET
from datetime import datetime, timezone

TIMEOUT = 25
MAX_ITEMS = 24

def get(url, headers=None):
    req = urllib.request.Request(url, headers=headers or {"User-Agent": "UltronOpportunityScout/1.0"})
    with urllib.request.urlopen(req, timeout=TIMEOUT) as response:
        return response.read()

def google_news(query):
    url = "https://news.google.com/rss/search?q=" + urllib.parse.quote(query) + "&hl=en-IN&gl=IN&ceid=IN:en"
    root = ET.fromstring(get(url))
    rows = []
    for item in root.findall(".//item")[:8]:
        rows.append({
            "title": (item.findtext("title") or "").strip(),
            "url": (item.findtext("link") or "").strip(),
            "published": (item.findtext("pubDate") or "").strip(),
            "summary": " ".join((item.findtext("description") or "").split())[:500],
            "source": "Google News RSS"
        })
    return rows

def hacker_news(query):
    url = "https://hn.algolia.com/api/v1/search_by_date?tags=story&hitsPerPage=8&query=" + urllib.parse.quote(query)
    data = json.loads(get(url))
    rows = []
    for hit in data.get("hits", []):
        title = (hit.get("title") or "").strip()
        link = hit.get("url") or ("https://news.ycombinator.com/item?id=" + str(hit.get("objectID", "")))
        if title:
            rows.append({
                "title": title, "url": link,
                "published": hit.get("created_at", ""),
                "summary": (hit.get("story_text") or "")[:400],
                "source": "Hacker News"
            })
    return rows

def gemini_report(items):
    api_key = os.environ["GEMINI_API_KEY"]
    model = os.environ.get("GEMINI_MODEL") or "gemini-2.5-flash"
    endpoint = f"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent?key={urllib.parse.quote(api_key)}"
    prompt = """You are ULTRON's Opportunity Scout for a solo founder in India with ₹0 starting budget.
Analyse only the supplied public-source signals. Find up to 5 realistic, ethical ways to earn money online.
Prioritise service businesses, small digital products, content-led businesses, and useful automation.
For each opportunity include: (1) customer and painful problem, (2) specific offer, (3) how to validate demand in 48 hours for free, (4) first customer acquisition route, (5) likely effort and risks, (6) evidence URLs from supplied sources.
Score each 1-10 for demand evidence, ease for a beginner, zero-cost start, and speed to first revenue. Explain uncertainty.
Do NOT promise income, invent market sizes, claim a source proves willingness to pay, recommend scams, spam, scraping private data, fake reviews, or copying protected content.
End with ONE best next action for today. If evidence is weak, say so.
Keep the complete report under 3,200 characters. Use plain text/Markdown.

PUBLIC SIGNALS:
""" + json.dumps(items, ensure_ascii=False)
    payload = {
        "contents": [{"parts": [{"text": prompt}]}],
        "generationConfig": {"temperature": 0.35, "maxOutputTokens": 1800}
    }
    req = urllib.request.Request(
        endpoint, data=json.dumps(payload).encode("utf-8"),
        headers={"Content-Type": "application/json"}, method="POST"
    )
    result = json.loads(get(endpoint, headers={"User-Agent": "ULTRON/1.0"}) if False else urllib.request.urlopen(req, timeout=60).read())
    candidates = result.get("candidates", [])
    if not candidates:
        raise RuntimeError("Gemini returned no candidates: " + json.dumps(result)[:1000])
    return "".join(p.get("text", "") for p in candidates[0].get("content", {}).get("parts", [])).strip()

def telegram_send(text):
    token = os.environ.get("TELEGRAM_BOT_TOKEN")
    chat_id = os.environ.get("TELEGRAM_CHAT_ID")
    if not token or not chat_id:
        print("Telegram secrets not configured; report will be saved as an artifact.")
        return
    url = f"https://api.telegram.org/bot{token}/sendMessage"
    # Telegram text messages are limited to 4096 characters.
    chunks = [text[i:i+3900] for i in range(0, len(text), 3900)]
    for chunk in chunks:
        body = urllib.parse.urlencode({"chat_id": chat_id, "text": chunk, "disable_web_page_preview": "true"}).encode()
        req = urllib.request.Request(url, data=body, method="POST")
        response = json.loads(urllib.request.urlopen(req, timeout=TIMEOUT).read())
        if not response.get("ok"):
            raise RuntimeError("Telegram send failed: " + str(response))

def main():
    queries = [
        ("AI automation small business India", google_news),
        ("creator economy monetization India", google_news),
        ("small business digital services demand", google_news),
        ("indie business SaaS bootstrapping", hacker_news),
        ("freelance automation agency", hacker_news),
    ]
    items = []
    for query, fn in queries:
        try:
            items.extend(fn(query))
        except Exception as exc:
            print(f"Source warning for {query}: {exc}", file=sys.stderr)
    # Deduplicate by URL and keep the freshest collected signals.
    seen, unique = set(), []
    for item in items:
        url = item.get("url", "")
        if url and url not in seen:
            seen.add(url)
            unique.append(item)
    unique = unique[:MAX_ITEMS]
    if not unique:
        raise RuntimeError("No research signals collected; refusing to generate an evidence-free report.")
    report = "# ULTRON — Opportunity Scout\n" + datetime.now(timezone.utc).strftime("UTC run: %Y-%m-%d %H:%M") + "\n\n"
    report += gemini_report(unique)
    report += "\n\n---\nSources collected: " + str(len(unique)) + ". Research signals are not proof of paying demand."
    os.makedirs("reports", exist_ok=True)
    with open("reports/latest.md", "w", encoding="utf-8") as f:
        f.write(report + "\n")
    print(report)
    telegram_send(report)

if __name__ == "__main__":
    main()
