#!/usr/bin/env python3
"""Fetch official KanjiVG (CC BY-SA 3.0) SVGs for Kana, Radicals, and N5 Kanji."""
import concurrent.futures
import json
import os
import re
import urllib.error
import urllib.request

OUT_DIR = "assets/kanji"
BASE_URL = "https://raw.githubusercontent.com/KanjiVG/kanjivg/master/kanji/{}.svg"
LICENSE_HDR = "<!-- KanjiVG (CC BY-SA 3.0) © Ulrich Apel -->\n"

SOURCES = [
    "data/kana.json",
    "data/kanji/radicals-60.json",
    "data/kanji/beginners-n5.json",
    "data/kanji-look/kanji-n5.json",
    "data/kanji/n4.json",
    "data/kanji/n3.json",
    "data/kanji/n2.json",
    "data/kanji/n1.json",
]


def is_jp_glyph(ch):
    cp = ord(ch)
    return (
        0x3041 <= cp <= 0x3096  # Hiragana
        or 0x30A1 <= cp <= 0x30FA  # Katakana
        or 0x4E00 <= cp <= 0x9FFF  # CJK Unified Ideographs
        or 0x2E80 <= cp <= 0x2FDF  # CJK Radicals
    )


def collect_chars():
    chars = set()

    def walk(obj, key=""):
        if isinstance(obj, dict):
            for k, v in obj.items():
                walk(v, k)
        elif isinstance(obj, list):
            for item in obj:
                walk(item, key)
        elif isinstance(obj, str) and (key in ("char", "kanji", "kana", "hira", "kata", "symbol", "jp", "glyph") or len(obj) <= 2):
            for ch in obj:
                if is_jp_glyph(ch):
                    chars.add(ch)

    for path in SOURCES:
        if not os.path.isfile(path):
            continue
        with open(path, "r", encoding="utf-8") as f:
            walk(json.load(f))
    return sorted(chars, key=ord)


def normalize_svg(raw):
    s = re.sub(r"<\?xml[\s\S]*?\?>\s*", "", raw)
    s = re.sub(r"<!DOCTYPE[\s\S]*?\]>\s*", "", s)
    s = re.sub(r"<!--[\s\S]*?-->\s*", "", s, count=1)
    s = s.replace("stroke:#000000", "stroke:currentColor")
    s = s.replace("fill:#808080", "fill:var(--primary)")
    return LICENSE_HDR + s.strip() + "\n"


def fetch_one(ch):
    hex_id = f"{ord(ch):05x}"
    dest = os.path.join(OUT_DIR, f"{hex_id}.svg")
    if os.path.isfile(dest) and os.path.getsize(dest) > 100:
        return "cached"
    req = urllib.request.Request(
        BASE_URL.format(hex_id),
        headers={"User-Agent": "JP-Club-KanjiVG-Fetcher/1.0"},
    )
    try:
        with urllib.request.urlopen(req, timeout=12) as resp:
            raw = resp.read().decode("utf-8", errors="ignore")
        if "<svg" not in raw:
            return "invalid"
        with open(dest, "w", encoding="utf-8") as f:
            f.write(normalize_svg(raw))
        return "downloaded"
    except urllib.error.HTTPError as e:
        return "missing" if e.code == 404 else "error"
    except Exception:
        return "error"


def main():
    os.makedirs(OUT_DIR, exist_ok=True)
    chars = collect_chars()
    counts = {"downloaded": 0, "cached": 0, "missing": 0, "error": 0, "invalid": 0}
    with concurrent.futures.ThreadPoolExecutor(max_workers=12) as ex:
        for res in ex.map(fetch_one, chars):
            counts[res] = counts.get(res, 0) + 1
    total_files = len([f for f in os.listdir(OUT_DIR) if f.endswith(".svg")])
    print(
        f"Targets: {len(chars)} | Downloaded: {counts['downloaded']} | "
        f"Cached: {counts['cached']} | 404 fallback: {counts['missing']} | Errors: {counts['error']}"
    )
    print(f"Total SVGs in {OUT_DIR}/: {total_files}")


if __name__ == "__main__":
    main()
