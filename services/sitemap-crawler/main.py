"""
Sitemap crawler — curl_cffi edition.

curl_cffi impersonates Chrome's TLS fingerprint → bypasses Cloudflare without a browser.
Raw HTTP response → raw XML → parse <loc> tags → done.

POST /parse-sitemap { "domain": "getjobber.com" }
→ { "pages": [{"url": "...", "lastmod": "..."|null}], "total": N, "sitemap_url": "..." }
"""

import gzip
import re
import xml.etree.ElementTree as ET
from typing import Optional

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from curl_cffi.requests import AsyncSession

app = FastAPI(title="Sitemap Crawler")
app.add_middleware(CORSMiddleware, allow_origins=["*"], allow_methods=["*"], allow_headers=["*"])

IMPERSONATE = "chrome110"
TIMEOUT = 15  # seconds per request


# ── fetch ─────────────────────────────────────────────────────────────────────

async def get(session: AsyncSession, url: str) -> Optional[str]:
    """Fetch URL, auto-decompress gzip, return text or None."""
    try:
        r = await session.get(url, timeout=TIMEOUT, allow_redirects=True)
        if r.status_code >= 400:
            return None
        content = r.content
        # Decompress .gz if needed
        if url.endswith(".gz") or content[:2] == b"\x1f\x8b":
            content = gzip.decompress(content)
        return content.decode("utf-8", errors="replace")
    except Exception:
        return None


# ── XML ───────────────────────────────────────────────────────────────────────

def _ns(el: ET.Element, tag: str) -> Optional[ET.Element]:
    found = el.find(f"{{http://www.sitemaps.org/schemas/sitemap/0.9}}{tag}")
    return found if found is not None else el.find(tag)

def _t(el: Optional[ET.Element]) -> Optional[str]:
    return el.text.strip() if el is not None and el.text else None

def parse_xml(raw: str) -> tuple[list[dict], bool]:
    """Returns (entries, is_index). Strips namespaces if ET can't parse."""
    raw = raw.strip().lstrip("\ufeff")
    try:
        root = ET.fromstring(raw)
    except ET.ParseError:
        raw = re.sub(r'\s+xmlns(?::\w+)?="[^"]*"', "", raw)
        try:
            root = ET.fromstring(raw)
        except ET.ParseError:
            return [], False

    tag = root.tag.split("}")[-1] if "}" in root.tag else root.tag

    if tag == "sitemapindex":
        return [
            {"url": loc, "lastmod": _t(_ns(c, "lastmod"))}
            for c in root if (loc := _t(_ns(c, "loc")))
        ], True

    if tag == "urlset":
        return [
            {"url": loc, "lastmod": _t(_ns(c, "lastmod"))}
            for c in root if (loc := _t(_ns(c, "loc")))
        ], False

    return [], False


def sitemap_urls_from_robots(text: str) -> list[str]:
    return [
        m.group(1).strip()
        for line in text.splitlines()
        if (m := re.match(r"^\s*sitemap\s*:\s*(.+)$", line, re.IGNORECASE))
    ]


# ── core logic ────────────────────────────────────────────────────────────────

async def crawl(domain: str) -> dict:
    base = f"https://{domain}"
    seen: set[str] = set()

    async with AsyncSession(impersonate=IMPERSONATE) as session:

        # 1. robots.txt → find declared sitemap URLs
        candidates: list[str] = []
        robots = await get(session, f"{base}/robots.txt")
        if robots:
            candidates.extend(sitemap_urls_from_robots(robots))

        # 2. common fallback paths (skip already found)
        for path in ["/sitemap.xml", "/sitemap.xml.gz",
                     "/sitemap_index.xml", "/sitemap-index.xml",
                     "/sitemap/", "/sitemap"]:
            url = f"{base}{path}"
            if url not in candidates:
                candidates.append(url)

        # 3. try each candidate — stop at first that yields pages
        pages: list[dict] = []
        used_url: Optional[str] = None

        for candidate in candidates:
            if candidate in seen:
                continue
            seen.add(candidate)

            raw = await get(session, candidate)
            if not raw:
                continue

            entries, is_index = parse_xml(raw)
            if not entries:
                continue

            if is_index:
                # fetch every child sitemap and collect page URLs
                result: list[dict] = []
                for child in entries:
                    child_url = child["url"]
                    if child_url in seen:
                        continue
                    seen.add(child_url)
                    child_raw = await get(session, child_url)
                    if child_raw:
                        child_entries, _ = parse_xml(child_raw)
                        result.extend(child_entries)
                    if len(result) >= 50_000:
                        break
            else:
                result = entries

            if result:
                pages = result
                used_url = candidate
                break

    # deduplicate by URL
    seen_urls: set[str] = set()
    deduped = [p for p in pages if not (p["url"] in seen_urls or seen_urls.add(p["url"]))]  # type: ignore[func-returns-value]

    return {"pages": deduped[:50_000], "total": len(deduped), "sitemap_url": used_url}


# ── routes ────────────────────────────────────────────────────────────────────

class ParseRequest(BaseModel):
    domain: str

@app.post("/parse-sitemap")
async def parse_sitemap(req: ParseRequest):
    domain = req.domain.strip().removeprefix("https://").removeprefix("http://").rstrip("/")
    return await crawl(domain)

@app.get("/health")
async def health():
    return {"status": "ok"}
