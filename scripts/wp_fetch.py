#!/usr/bin/env python3
"""Fetch raw WordPress REST API data + sitemaps into data/wordpress-export/.

Usage: python3 scripts/wp_fetch.py
Only public, unauthenticated GET requests. No image files are downloaded.
"""
import json
import pathlib
import re
import time
import urllib.request
from datetime import datetime, timezone

BASE = "https://www.eventengineering.com.au"
API = BASE + "/wp-json/wp/v2"
UA = "Mozilla/5.0 (content-inventory script)"
OUT = pathlib.Path(__file__).resolve().parent.parent / "data" / "wordpress-export"
DELAY = 0.4

# output file name -> REST base
ENDPOINTS = {
    "pages": "pages",
    "projects": "project",
    "project_categories": "project_category",
    "project_tags": "project_tag",
    "posts": "posts",
    "categories": "categories",
    "tags": "tags",
    "media": "media",
    "users": "users",
}


def get(url):
    req = urllib.request.Request(url, headers={"User-Agent": UA})
    for attempt in range(4):
        try:
            with urllib.request.urlopen(req, timeout=60) as r:
                return r.read(), dict(r.headers)
        except Exception as e:  # noqa: BLE001
            if attempt == 3:
                raise
            print(f"  retry {attempt + 1} for {url}: {e}")
            time.sleep(2 * (attempt + 1))


def fetch_all(rest_base):
    items, page, total_pages, total = [], 1, 1, None
    while page <= total_pages:
        url = f"{API}/{rest_base}?per_page=100&page={page}&orderby=id&order=asc"
        body, headers = get(url)
        h = {k.lower(): v for k, v in headers.items()}
        total_pages = int(h.get("x-wp-totalpages", 1))
        total = int(h.get("x-wp-total", 0))
        items.extend(json.loads(body))
        print(f"  {rest_base}: page {page}/{total_pages} ({len(items)}/{total})")
        page += 1
        time.sleep(DELAY)
    return items, total


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    meta = {
        "source": BASE,
        "fetched_at": datetime.now(timezone.utc).isoformat(timespec="seconds"),
        "endpoints": {},
        "sitemaps": [],
    }
    for name, rest_base in ENDPOINTS.items():
        print(f"Fetching {name}")
        items, total = fetch_all(rest_base)
        ids = [i["id"] for i in items]
        if len(set(ids)) != len(ids) or len(items) != total:
            print(f"  WARNING: {name} got {len(items)} items ({len(set(ids))} unique), header said {total}")
        (OUT / f"{name}.json").write_text(json.dumps(items, indent=2, ensure_ascii=False))
        meta["endpoints"][name] = {
            "url": f"{API}/{rest_base}",
            "x_wp_total": total,
            "fetched": len(items),
            "unique_ids": len(set(ids)),
        }

    smdir = OUT / "sitemaps"
    smdir.mkdir(exist_ok=True)
    index, _ = get(BASE + "/sitemap_index.xml")
    (smdir / "sitemap_index.xml").write_bytes(index)
    meta["sitemaps"].append(BASE + "/sitemap_index.xml")
    for loc in re.findall(r"<loc>([^<]+)</loc>", index.decode()):
        print(f"Fetching sitemap {loc}")
        body, _ = get(loc)
        (smdir / loc.rsplit("/", 1)[-1]).write_bytes(body)
        meta["sitemaps"].append(loc)
        time.sleep(DELAY)

    (OUT / "_meta.json").write_text(json.dumps(meta, indent=2))
    print("Done.")


if __name__ == "__main__":
    main()
