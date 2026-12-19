#!/usr/bin/env python3
"""Collect gaming headlines for the Retro World news page.

Reads public RSS/Atom feeds from gaming sites and writes data/gaming-news.json with
headline, link, source, date and category only (no article text or images: readers
click through to the original site). Standard library only. Run daily by
.github/workflows/gaming-news.yml.
"""
import json, re, sys, html, os, email.utils, datetime as dt
import urllib.request
import xml.etree.ElementTree as ET

FEEDS = [
    # (source name, feed url, default category)
    ("Time Extension", "https://www.timeextension.com/feeds/latest", "retro"),
    ("Retro Dodo", "https://retrododo.com/feed/", "retro"),
    ("Gaming Retro", "https://gamingretro.co.uk/feed/", "retro"),
    ("Retro Handhelds", "https://retrohandhelds.gg/feed/", "retro"),
    ("Nintendo Life", "https://www.nintendolife.com/feeds/latest", "games"),
    ("Push Square", "https://www.pushsquare.com/feeds/latest", "games"),
    ("Pure Xbox", "https://www.purexbox.com/feeds/latest", "games"),
    ("VGC", "https://www.videogameschronicle.com/feed/", "games"),
    ("Eurogamer", "https://www.eurogamer.net/feed", "games"),
    ("Rock Paper Shotgun", "https://www.rockpapershotgun.com/feed", "games"),
]
HARDWARE_WORDS = re.compile(r"\b(console|consoles|handheld|handhelds|fpga|replica|plug-and-play|mini|crt|"
                            r"cartridges?|controller|hardware|motherboard|clone)\b", re.I)
RETRO_HW_BRANDS = re.compile(r"\b(analogue|anbernic|retroid|ayaneo|miyoo|trimui|evercade|polymega|mister|neo ?geo|"
                             r"aes\+|amiga|a1200|thea1200|c64|zx spectrum|atari|intellivision|gamestation|replai|"
                             r"retro games ltd|8bitdo|modretro|krikzz|everdrive)\b", re.I)
RETRO_WORDS = re.compile(r"\b(retro|classic|arcade archives|console archives|remaster|remake|rom hack|homebrew|"
                         r"16-bit|8-bit|pixel|sega|snes|nes|n64|mega drive|amiga|c64|spectrum|atari|"
                         r"anniversary|collection|'?[89]0s)\b", re.I)
OUT = os.path.join(os.path.dirname(__file__), "..", "data", "gaming-news.json")
MAX_ITEMS, MAX_AGE_DAYS = 60, 21
PER_SOURCE = {"retro": 12, "games": 5}  # keep the mix retro-first
# Community threads, polls, buying guides and deal lists are not news
SKIP = re.compile(r"^(talking point|poll|guide|psa|deals?|weekly|soapbox)\b|what are (you|we|we all) (all )?playing|"
                  r"\b(best deals|deals? (on|for)|reduced by|% off|sale 20\d\d|vehicle location)\b", re.I)
UA = "Mozilla/5.0 (compatible; RetroWorldNewsBot/1.0; +https://retroworld.eu.cc/news.html)"


def text(el):
    return (el.text or "").strip() if el is not None else ""


def clean_title(t):
    t = html.unescape(re.sub(r"<[^>]+>", "", t or "")).strip()
    return re.sub(r"\s+", " ", t)[:180]


def parse_date(s):
    s = (s or "").strip()
    if not s:
        return None
    try:
        d = email.utils.parsedate_to_datetime(s)
    except Exception:
        try:
            d = dt.datetime.fromisoformat(s.replace("Z", "+00:00"))
        except Exception:
            return None
    if d.tzinfo is None:
        d = d.replace(tzinfo=dt.timezone.utc)
    return d.astimezone(dt.timezone.utc)


def parse_feed(xml_bytes):
    """Yield (title, link, date) from RSS 2.0 or Atom."""
    root = ET.fromstring(xml_bytes)
    strip = lambda tag: tag.split("}", 1)[-1]
    for item in root.iter():
        name = strip(item.tag)
        if name not in ("item", "entry"):
            continue
        title = link = date = ""
        for ch in item:
            n = strip(ch.tag)
            if n == "title":
                title = "".join(ch.itertext())
            elif n == "link":
                href = ch.get("href")
                if href and ch.get("rel", "alternate") == "alternate":
                    link = href
                elif not href and text(ch):
                    link = text(ch)
            elif n in ("pubDate", "published", "updated", "date") and not date:
                date = text(ch)
        yield clean_title(title), link.strip(), parse_date(date)


def categorise(title, default):
    hw = HARDWARE_WORDS.search(title)
    retro = default == "retro" or RETRO_WORDS.search(title)
    if RETRO_HW_BRANDS.search(title) or (hw and retro):
        return "consoles"
    if retro:
        return "retro"
    return "games"


def fetch(url):
    req = urllib.request.Request(url, headers={"User-Agent": UA, "Accept": "application/rss+xml, application/atom+xml, application/xml, text/xml"})
    with urllib.request.urlopen(req, timeout=25) as r:
        return r.read()


def main(sample_dir=None):
    now = dt.datetime.now(dt.timezone.utc)
    items, seen, report = [], set(), []
    for source, url, default in FEEDS:
        try:
            if sample_dir:
                p = os.path.join(sample_dir, re.sub(r"\W+", "_", source) + ".xml")
                if not os.path.exists(p):
                    continue
                data = open(p, "rb").read()
            else:
                data = fetch(url)
            got = 0
            for title, link, date in parse_feed(data):
                if not title or not link.startswith(("https://", "http://")) or SKIP.search(title):
                    continue
                if date and (now - date).days > MAX_AGE_DAYS:
                    continue
                key = re.sub(r"\W+", "", title.lower())[:80]
                if key in seen:
                    continue
                seen.add(key)
                items.append({"title": title, "url": link, "source": source,
                              "date": (date or now).strftime("%Y-%m-%dT%H:%MZ"),
                              "cat": categorise(title, default)})
                got += 1
                if got >= PER_SOURCE[default]:
                    break
            report.append(f"{source}: {got}")
        except Exception as e:  # one broken feed must not stop the rest
            report.append(f"{source}: FAILED ({type(e).__name__}: {str(e)[:80]})")
    print("\n".join(report))
    if len(items) < 5:
        print("Too few headlines; keeping the previous file.")
        return 0
    items.sort(key=lambda i: i["date"], reverse=True)
    out = {"updated": now.strftime("%Y-%m-%dT%H:%MZ"), "items": items[:MAX_ITEMS]}
    os.makedirs(os.path.dirname(OUT), exist_ok=True)
    old = None
    if os.path.exists(OUT):
        try:
            old = json.load(open(OUT))
        except Exception:
            pass
    if old and old.get("items") == out["items"]:
        print("No new headlines.")
        return 0
    with open(OUT, "w") as f:
        json.dump(out, f, ensure_ascii=False, indent=1)
    print(f"Wrote {len(out['items'])} headlines.")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1] if len(sys.argv) > 1 else None))
