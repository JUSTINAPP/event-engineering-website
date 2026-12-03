#!/usr/bin/env python3
"""Build docs/content-inventory.md + media-inventory.csv from data/wordpress-export/.

Run scripts/wp_fetch.py first. This script only reads the exported JSON,
plus HEAD/GET requests to check internal links (pass --no-link-check to skip).
"""
import collections
import csv
import hashlib
import html
import json
import pathlib
import re
import sys
import time
import urllib.error
import urllib.parse
import urllib.request

ROOT = pathlib.Path(__file__).resolve().parent.parent
EXP = ROOT / "data" / "wordpress-export"
DOC = ROOT / "docs" / "content-inventory.md"
HOST = "www.eventengineering.com.au"
BASE = f"https://{HOST}"
UA = "Mozilla/5.0 (content-inventory script)"

# Confirmed with the site owner: individual person pages are team members.
TEAM_SLUGS = {
    "damian-ferrari", "michael-sheehy", "tatiana-bolshakova",
    "reinaldo-tucki", "jeremy-sparks", "morgan-sheehy",
}
# Confirmed skips (layout/test content, not real pages): slug -> reason
SKIP = {
    ("page", "footer"): "Divi footer layout stored as a page, not real content",
}
# Real posts whose slugs are left over from duplicating a test post.
TEST_SLUG_RE = re.compile(r"(^|-)(test|sample|dummy|lorem)(-|$)|-copy(-|$)")
IMG_EXT = r"(?:jpe?g|png|gif|webp|svg|avif)"
UPLOAD_RE = re.compile(
    r"(?:https?:)?//(?:www\.)?eventengineering\.com\.au(/wp-content/uploads/[^\s\"'”″<>\)\]]+?\." + IMG_EXT + r")",
    re.I,
)
VIDEO_RE = re.compile(r"/wp-content/uploads/[^\s\"'”″<>\)\]]+?\.(?:mp4|mov|webm)", re.I)
# attr="..." in HTML, or attr=”...″ in texturized Divi shortcodes
ATTR_Q = r"[\"”″“]"
HREF_RE = re.compile(r"\bhref=" + ATTR_Q + r"([^\"”″“]+)" + ATTR_Q, re.I)
SC_URL_RE = re.compile(r"\b(?:url|button_url|button_one_url|button_two_url|link_option_url)=" + ATTR_Q + r"([^\"”″“]+)" + ATTR_Q, re.I)
GALLERY_RE = re.compile(r"gallery_ids=" + ATTR_Q + r"([\d,\s]+)" + ATTR_Q)
SHARED_MIN_ITEMS = 20  # an image on this many items is site-wide boilerplate, not item content
SIZE_SUFFIX_RE = re.compile(r"-(?:\d+x\d+|scaled|rotated)(?=\.\w+$)", re.I)


def load(name):
    return json.loads((EXP / f"{name}.json").read_text())


def text(s):
    return html.unescape(s or "").strip()


def norm_img(path):
    """Map any resized/scaled variant back to the original upload path."""
    path = urllib.parse.unquote(path.split("?")[0]).replace("×", "x")  # wptexturize turns 1024x768 into 1024×768
    return SIZE_SUFFIX_RE.sub("", path).lower()


def path_of(url):
    p = urllib.parse.urlparse(url)
    return p.path or "/"


def build_media_index(media):
    by_path, by_id = {}, {}
    for m in media:
        by_id[m["id"]] = m
        urls = [m["source_url"]] + [s.get("source_url", "") for s in (m.get("media_details", {}).get("sizes") or {}).values()]
        for u in urls:
            if u:
                by_path[norm_img(path_of(u))] = m["id"]
    return by_path, by_id


def images_in(item, by_path, by_id):
    """Return (set of normalized image paths, unmatched paths) for an item."""
    c = text(item["content"]["rendered"])
    found = {norm_img(p) for p in UPLOAD_RE.findall(c)}
    for ids in GALLERY_RE.findall(c):
        for i in ids.split(","):
            i = i.strip()
            if i.isdigit() and int(i) in by_id:
                found.add(norm_img(path_of(by_id[int(i)]["source_url"])))
    fm = item.get("featured_media") or 0
    if fm and fm in by_id:
        found.add(norm_img(path_of(by_id[fm]["source_url"])))
    unmatched = {p for p in found if p not in by_path}
    return found, unmatched


def links_in(item):
    c = text(item["content"]["rendered"])
    return set(HREF_RE.findall(c)) | set(SC_URL_RE.findall(c))


class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, *a, **k):
        return None


OPENER = urllib.request.build_opener(NoRedirect)


def check(url):
    for method in ("HEAD", "GET"):
        req = urllib.request.Request(url, method=method, headers={"User-Agent": UA})
        try:
            with OPENER.open(req, timeout=30) as r:
                return r.status, ""
        except urllib.error.HTTPError as e:
            if method == "HEAD" and e.code in (403, 405, 501):
                continue
            return e.code, e.headers.get("Location", "") or ""
        except Exception as e:  # noqa: BLE001
            return None, str(e)[:80]
    return None, ""


def plural(t):
    t = t.title()
    return t[:-1] + "ies" if t.endswith("y") else t + "s"


def md_escape(s):
    return str(s).replace("|", "\\|").replace("\n", " ")


def main():
    do_links = "--no-link-check" not in sys.argv
    pages, projects, posts = load("pages"), load("projects"), load("posts")
    pcats, ptags, cats, tags = load("project_categories"), load("project_tags"), load("categories"), load("tags")
    media, meta = load("media"), load("_meta")
    by_path, by_id = build_media_index(media)

    items, skipped = [], []
    for kind, src in (("page", pages), ("project", projects), ("news post", posts)):
        for it in src:
            t = "team member" if kind == "page" and it["slug"] in TEAM_SLUGS else kind
            if (kind, it["slug"]) in SKIP:
                skipped.append((it, kind, SKIP[(kind, it["slug"])]))
                continue
            imgs, unmatched = images_in(it, by_path, by_id)
            items.append({
                "obj": it, "type": t, "title": text(it["title"]["rendered"]) or "(no title)",
                "url": it["link"], "slug": it["slug"], "images": imgs, "unmatched": unmatched,
                "links": links_in(it),
                "hash": hashlib.md5(re.sub(r"\s+", "", text(it["content"]["rendered"])).encode()).hexdigest(),
            })
    img_freq = collections.Counter(p for i in items for p in i["images"])
    shared_imgs = {p for p, n in img_freq.items() if n >= SHARED_MIN_ITEMS}
    for i in items:
        i["own_images"] = i["images"] - shared_imgs
    terms = []
    for t, src in (("project category", pcats), ("project tag", ptags), ("news category", cats), ("news tag", tags)):
        for term in src:
            terms.append({"type": t, "title": text(term["name"]), "url": term["link"], "count": term["count"], "slug": term["slug"]})

    # ---------- media usage ----------
    used_by = collections.defaultdict(list)
    for i in items:
        for p in i["images"]:
            if p in by_path:
                used_by[by_path[p]].append(i["url"])
    for c in (pcats, ptags, cats):  # term thumbnails are not exposed; nothing to add
        pass

    # ---------- oddities ----------
    odd = collections.defaultdict(list)
    for i in items:
        m = re.search(r"^(.+)-(\d)$", i["slug"])
        if m:
            base = m.group(1)
            twin = [j for j in items if j["slug"] == base]
            if twin:
                odd["-2 style slugs"].append(f"[{i['title']}]({i['url']}) ({i['type']}): `{base}` also exists, see [{twin[0]['title']}]({twin[0]['url']}) ({twin[0]['type']})")
            elif m.group(2) == "2":
                odd["-2 style slugs"].append(f"[{i['title']}]({i['url']}) ({i['type']}): no `{base}` exists, so WordPress probably added `-2` because the slug was taken when this was created (by a since-deleted or trashed item)")
        if i["slug"].isdigit():
            odd["Numeric slugs"].append(f"[{i['title']}]({i['url']}) ({i['type']}): saved without a title, so WordPress used the post ID as the slug")
        if i["obj"]["content"]["rendered"].lstrip().startswith(("[et_pb", "<p>[et_pb")):
            odd["Content returned as raw Divi shortcodes"].append(f"[{i['title']}]({i['url']}) ({i['type']})")
        if TEST_SLUG_RE.search(i["slug"]):
            odd["Real content with test/copy slugs"].append(
                f"[{i['title']}]({i['url']}) ({i['type']}): slug `{i['slug']}` looks like test content but this is a real, published article. Kept; give it a proper slug and redirect.")
    by_title = collections.defaultdict(list)
    for i in items:
        by_title[i["title"].lower()].append(i)
    for t, group in by_title.items():
        if len(group) > 1:
            odd["Duplicate titles"].append(f"**{group[0]['title']}**: " + ", ".join(f"[{g['slug']}]({g['url']}) ({g['type']})" for g in group))
    by_hash = collections.defaultdict(list)
    for i in items:
        by_hash[i["hash"]].append(i)
    for h, group in by_hash.items():
        if len(group) > 1:
            odd["Identical content"].append(", ".join(f"[{g['title']}]({g['url']})" for g in group))
    for term in terms:
        if term["count"] == 0:
            odd["Empty taxonomy terms (0 items, archive page still live)"].append(f"{term['type']} [{term['title']}]({term['url']})")
    page_slugs = {i["slug"]: i for i in items if i["type"] == "page"}
    for term in terms:
        twin = page_slugs.get(term["slug"] + "-2")
        if twin:
            odd["Two URLs for the same section"].append(
                f"{term['type']} archive [{term['url']}]({term['url']}) and page [{twin['url']}]({twin['url']}) are both live. "
                f"The page probably got `-2` because the archive already used `/{term['slug']}/`.")
    cat_slugs = {t["slug"] for t in pcats}
    for t in ptags:
        if t["slug"] in cat_slugs:
            odd["Same slug used as both project category and project tag"].append(f"`{t['slug']}`")

    # sitemaps vs API
    sm_urls = set()
    for f in (EXP / "sitemaps").glob("*.xml"):
        if f.name == "sitemap_index.xml":
            continue
        sm_urls |= set(re.findall(r"<loc>([^<]+)</loc>", f.read_text()))
    sm_urls = {u for u in sm_urls if "/wp-content/uploads/" not in u}
    api_urls = {i["url"] for i in items} | {s[0]["link"] for s in skipped} | {t["url"] for t in terms}
    not_in_sm = sorted(api_urls - sm_urls)
    not_in_api = sorted(sm_urls - api_urls)
    news_missing = [u for u in not_in_sm if any(i["url"] == u and i["type"] == "news post" for i in items)]
    if news_missing:
        odd["Missing from sitemaps"].append(f"All {len(news_missing)} news posts: Yoast has no `post-sitemap.xml` (post sitemap disabled).")
    for u in not_in_sm:
        if u not in news_missing:
            kind = next((x["type"] for x in items + terms if x["url"] == u), "skipped")
            odd["Missing from sitemaps"].append(f"{u} ({kind})")
    for u in not_in_api:
        odd["In sitemap but not in the API"].append(u)

    # gmail safe-redirect / google redirect links + external
    internal_links, ext_links, bad_links = collections.defaultdict(set), collections.defaultdict(set), []
    for i in items:
        for raw in i["links"]:
            u = html.unescape(raw).strip()
            if not u or u.startswith(("#", "mailto:", "tel:", "javascript:")):
                continue
            if u.startswith("/") and not u.startswith("//"):
                u = BASE + u
            p = urllib.parse.urlparse(u)
            if p.netloc in ("www.google.com", "google.com") and p.path == "/url":
                bad_links.append((i, u))
            if p.netloc.endswith("eventengineering.com.au"):
                internal_links[u.split("#")[0]].add(i["url"])
            elif p.scheme in ("http", "https"):
                ext_links[u].add(i["url"])
    for i, u in bad_links:
        odd["Links wrapped in Google redirect URLs (pasted from Gmail)"].append(f"[{i['title']}]({i['url']}): `{u[:90]}…`")

    unmatched_total = collections.defaultdict(set)
    for i in items:
        for p in i["unmatched"]:
            unmatched_total[p].add(i["url"])

    link_results = {}
    if do_links:
        targets = sorted(u for u in internal_links
                         if "/wp-content/uploads/" not in u or norm_img(path_of(u)) not in by_path)
        print(f"Checking {len(targets)} internal links…")
        for n, u in enumerate(targets, 1):
            link_results[u] = check(u)
            time.sleep(0.25)
            if n % 25 == 0:
                print(f"  {n}/{len(targets)}")
        # also check images referenced in content but missing from the media library
        for p in sorted(unmatched_total):
            link_results[BASE + p] = check(BASE + p)
            time.sleep(0.25)

    broken, redirected = [], []
    for u, (code, loc) in link_results.items():
        srcs = internal_links.get(u) or unmatched_total.get(path_of(u)) or set()
        if code is None or code >= 400:
            broken.append((u, code, loc, srcs))
        elif 300 <= code < 400:
            redirected.append((u, code, loc, srcs))

    # ---------- media CSV ----------
    csv_path = EXP / "media-inventory.csv"
    with csv_path.open("w", newline="") as f:
        w = csv.writer(f)
        w.writerow(["id", "title", "source_url", "mime_type", "width", "height", "filesize_bytes", "alt_text", "attached_to_id", "used_on_count", "used_on"])
        for m in media:
            md = m.get("media_details") or {}
            w.writerow([m["id"], text(m["title"]["rendered"]), m["source_url"], m["mime_type"], md.get("width", ""), md.get("height", ""),
                        m.get("filesize") or md.get("filesize") or "", text(m.get("alt_text")), m.get("post") or "",
                        len(set(used_by.get(m["id"], []))), " ".join(sorted(set(used_by.get(m["id"], []))))])

    # ---------- markdown ----------
    imgs = [m for m in media if m["mime_type"].startswith("image/")]
    vids = [m for m in media if m["mime_type"].startswith("video/")]
    no_alt = [m for m in imgs if not text(m.get("alt_text"))]
    unused = [m for m in media if m["id"] not in used_by]
    total_bytes = sum((m.get("filesize") or (m.get("media_details") or {}).get("filesize") or 0) for m in media)
    big = sorted(media, key=lambda m: -(m.get("filesize") or 0))[:10]
    type_order = ["page", "team member", "project", "news post"]
    counts = collections.Counter(i["type"] for i in items)
    tcounts = collections.Counter(t["type"] for t in terms)

    L = []
    a = L.append
    a("# Content inventory: eventengineering.com.au\n")
    a(f"Source: WordPress REST API (`/wp-json/wp/v2/`) and Yoast sitemaps, fetched {meta['fetched_at']} UTC. "
      "Raw JSON is in [`data/wordpress-export/`](../data/wordpress-export/). Regenerate with `python3 scripts/wp_fetch.py && python3 scripts/wp_inventory.py`.\n")
    a("## Counts\n")
    a("| Type | Count | Notes |\n|---|---:|---|")
    notes = {
        "page": "Excludes team member pages and skipped items",
        "team member": "Top-level person pages (no team post type exists)",
        "project": "Custom post type `project`, URLs under `/project/`",
        "news post": "Standard WP posts, all in category News",
    }
    for t in type_order:
        a(f"| {plural(t)} | {counts[t]} | {notes[t]} |")
    for t in ("project category", "project tag", "news category", "news tag"):
        a(f"| {plural(t)} | {tcounts[t]} | |")
    a(f"| Media items | {len(media)} | {len(imgs)} images, {len(vids)} videos, {total_bytes / 1e6:,.0f} MB total. "
      f"API header reports {meta['endpoints']['media']['x_wp_total']} (see notes) |")
    a(f"| Skipped | {len(skipped)} | See below |\n")

    a("## Skipped\n")
    for it, kind, why in skipped:
        a(f"- [{text(it['title']['rendered'])}]({it['link']}) ({kind}, id {it['id']}): {why}. Still in the raw JSON.")
    a("- **Not skipped:** `test-post-copy-copy` and `test-post-copy-2` have test-style slugs but are real, published news articles "
      "(EUCALYPT CANOPIES and YIMALIKO MAKORO). They are inventoried and flagged below.\n")

    a("## Anything odd\n")
    if broken:
        a("### Broken links\n")
        a("| Link | Status | Found on |\n|---|---|---|")
        for u, code, loc, srcs in sorted(broken):
            a(f"| {md_escape(u)} | {code or md_escape(loc) or 'error'} | {'<br>'.join(sorted(srcs))} |")
        a("")
    elif do_links:
        a("### Broken links\n\nNone. All internal links and content image URLs returned 2xx/3xx.\n")
    if redirected:
        a("### Internal links that already redirect\n")
        a("These work today but point at old URLs. Update them in the new site.\n")
        a("| Link | Status | Redirects to | Found on |\n|---|---|---|---|")
        for u, code, loc, srcs in sorted(redirected):
            a(f"| {md_escape(u)} | {code} | {md_escape(loc)} | {'<br>'.join(sorted(srcs))} |")
        a("")
    if unmatched_total:
        a("### Images used in content that are not in the media library\n")
        a(f"{len(unmatched_total)} image paths are referenced in content but match no media item, "
          "usually because the file was uploaded outside WordPress or its media item was deleted. Status is from a live check.\n")
        a("| Image path | Status | Used on |\n|---|---|---|")
        for p in sorted(unmatched_total):
            code, _ = link_results.get(BASE + p, ("not checked", ""))
            a(f"| `{md_escape(p)}` | {code} | {'<br>'.join(sorted(unmatched_total[p]))} |")
        a("")
    if "Content returned as raw Divi shortcodes" in odd:
        odd["Content returned as raw Divi shortcodes"].insert(0,
            "For these items the API returns raw Divi shortcodes rather than HTML, so an importer must parse the shortcodes. "
            "Their images are still counted (from shortcode `src`/`gallery_ids`). Check the live pages separately before assuming they render badly:")
    for heading, lines in odd.items():
        a(f"### {heading}\n")
        for line in lines:
            a(f"- {line}")
        a("")
    a("### Shared image block on project pages\n")
    a(f"- {len(shared_imgs)} images appear on {SHARED_MIN_ITEMS} or more items. They come from the \"More work from Event Engineering\" grid "
      "(Divi global module 206109) at the bottom of project pages, which shows other projects' thumbnails. They are left out of the per-item "
      "image counts below, but still count as used in the media CSV.\n")
    a("### Media\n")
    a(f"- **API count mismatch:** `X-WP-Total` says {meta['endpoints']['media']['x_wp_total']} but pagination returned "
      f"{meta['endpoints']['media']['fetched']}. WordPress counts attachments whose parent post is private or draft but does not "
      "return them unauthenticated. The missing item needs a logged-in export to recover.")
    a(f"- **Missing alt text:** {len(no_alt)} of {len(imgs)} images ({len(no_alt) / max(len(imgs), 1):.0%}).")
    a(f"- **Not used by any inventoried item:** {len(unused)} of {len(media)} media items (not referenced in content or as a featured image). "
      "Likely candidates to leave behind in the migration. Images used only in theme templates or widgets may also be counted here.")
    a(f"- **Videos:** {len(vids)} ({', '.join(sorted({m['mime_type'] for m in vids}))}); `.mov` files will not play in most browsers.")
    a("- **Largest files:** " + ", ".join(f"[{m['source_url'].rsplit('/', 1)[-1]}]({m['source_url']}) ({(m.get('filesize') or 0) / 1e6:.1f} MB)" for m in big))
    a(f"- Full list with URL, alt text, dimensions, file size and where each item is used: [`media-inventory.csv`](../data/wordpress-export/media-inventory.csv).\n")
    a(f"### External links\n\n{len(ext_links)} unique external links found in content. Listed only, not checked.\n")
    a("<details><summary>Show external links</summary>\n")
    for u in sorted(ext_links):
        a(f"- {u}")
    a("\n</details>\n")

    a("## Every item\n")
    a("Image count = unique images in the item's content plus its featured image, with resized copies (e.g. `-1024x768`) counted once.\n")
    for t in type_order:
        group = sorted((i for i in items if i["type"] == t), key=lambda i: i["title"].lower())
        a(f"### {plural(t)} ({len(group)})\n")
        a("| Title | Current URL | Type | Images |\n|---|---|---|---:|")
        for i in group:
            a(f"| {md_escape(i['title'])} | {i['url']} | {t} | {len(i['own_images'])} |")
        a("")
    a(f"### Taxonomy archives ({len(terms)})\n")
    a("| Title | Current URL | Type | Items |\n|---|---|---|---:|")
    for term in sorted(terms, key=lambda x: (x["type"], x["title"].lower())):
        a(f"| {md_escape(term['title'])} | {term['url']} | {term['type']} | {term['count']} |")
    a("")

    a("## URLs that need redirects\n")
    a("Every public URL on the current site. New URLs are left blank until the new site's URL structure is decided. "
      "Media URLs (`/wp-content/uploads/…`) are not listed. If image paths change, add a single pattern rule rather than one redirect per file.\n")
    a("| Current URL | Type | New URL | Notes |\n|---|---|---|---|")
    rows = []
    for i in items:
        n = []
        if TEST_SLUG_RE.search(i["slug"]):
            n.append("test-style slug: pick a real slug")
        if re.search(r"-2$", i["slug"]) and i["url"].rstrip("/") != BASE:
            n.append("`-2` slug")
        if i["url"] in not_in_sm:
            n.append("not in sitemap")
        rows.append((type_order.index(i["type"]), i["url"], i["type"], "; ".join(n)))
    for it, kind, why in skipped:
        rows.append((8, it["link"], f"{kind} (skipped)", "layout page: redirect to `/` or return 410"))
    for u in not_in_api:
        rows.append((7, u, "archive (sitemap only)", "post type archive, not returned by the API"))
    for term in terms:
        rows.append((9, term["url"], term["type"], "empty" if term["count"] == 0 else ""))
    for _, u, t, n in sorted(rows):
        a(f"| {u} | {t} | | {n} |")
    a("")
    existing = [(u, loc, srcs) for u, code, loc, srcs in redirected
                if loc.rstrip("/") != u.rstrip("/") and loc.lower().rstrip("/") != u.lower().rstrip("/")]
    if existing:
        a("### Redirects the live site already has\n")
        a("Found while checking content links. Ignores trailing-slash-only redirects. Carry these over so old links keep working. "
          "The server or Yoast redirect manager may hold more, which needs WP admin access to export.\n")
        a("| Old URL | Currently redirects to | New URL |\n|---|---|---|")
        for u, loc, _ in sorted(existing):
            a(f"| {u} | {loc} | |")
        a("")
    dead = [(u, srcs) for u, code, loc, srcs in broken if code == 404 and "/wp-content/" not in u]
    if dead:
        a("### Old URLs that 404 but are still linked\n")
        a("These appear to be URLs from an earlier version of the site. Consider redirecting them to the matching service page.\n")
        a("| Old URL | Linked from | New URL |\n|---|---|---|")
        for u, srcs in sorted(dead):
            a(f"| {u} | {'<br>'.join(sorted(srcs))} | |")
        a("")

    DOC.parent.mkdir(exist_ok=True)
    DOC.write_text("\n".join(L))
    print(f"Wrote {DOC.relative_to(ROOT)} and {csv_path.relative_to(ROOT)}")
    print(f"items={dict(counts)} terms={dict(tcounts)} skipped={len(skipped)} broken={len(broken)} redirected={len(redirected)} unmatched_imgs={len(unmatched_total)} internal_links={len(internal_links)} ext={len(ext_links)}")


if __name__ == "__main__":
    main()
