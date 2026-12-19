#!/usr/bin/env python3
"""Build offline sharded dictionary JSONs from data/lessons/*/vocabulary.json & grammar.json."""
import json
import os
import re

LESSONS_DIR = "data/lessons"
OUT_DIR = "data/dict"

KANA_ROWS = [
    ("a", "あいうえおぁぃぅぇぉアイウエオァィゥェォ"),
    ("ka", "かきくけこがぎぐげごカキクケコガギグゲゴ"),
    ("sa", "さしすせそざじずぜぞサシスセソザジズゼゾ"),
    ("ta", "たちつてとだぢづでどっタチツテトダヂヅデドッ"),
    ("na", "なにぬねのナニヌネノ"),
    ("ha", "はひふへほばびぶべぼぱぴぷぺぽハヒフヘホバビブベボパピプペポ"),
    ("ma", "まみむめもマミムメモ"),
    ("ya", "やゆよゃゅょヤユヨャュョ"),
    ("ra", "らりるれろラリルレロ"),
    ("wa", "わをんワヲン"),
]

KANJI_RE = re.compile(r"[\u4e00-\u9faf\u3400-\u4dbf]")


def shard_for_kana(text):
    t = (text or "").strip()
    if not t:
        return "other"
    first = t[0]
    for key, chars in KANA_ROWS:
        if first in chars:
            return key
    return "other"


def extract_vocab_fields(item, lesson_id, idx):
    furi = (item.get("furigana") or item.get("reading") or item.get("kana") or "").strip()
    ja = (item.get("kanji") or item.get("japanese") or item.get("word") or item.get("ja") or furi).strip()
    if not ja:
        return None
    if not furi:
        furi = ja
    return {
        "id": item.get("id") or f"{lesson_id}-v{idx:03d}",
        "ja": ja,
        "furi": furi,
        "romaji": (item.get("romaji") or "").strip(),
        "en": (item.get("english_meaning") or item.get("meaning_en") or item.get("en") or "").strip(),
        "bn": (item.get("bengali_meaning") or item.get("meaning_bn") or item.get("bn") or "").strip(),
        "lesson": lesson_id,
        "type": "vocab",
        "tags": item.get("tags") or [],
    }


def extract_grammar_fields(item, lesson_id, idx):
    pat = (item.get("pattern") or item.get("pattern_ja") or item.get("title") or "").strip()
    if not pat:
        return None
    examples = item.get("examples") or []
    first_ex = examples[0] if examples and isinstance(examples[0], dict) else None
    ex_obj = None
    if first_ex:
        ex_obj = {
            "jp": (first_ex.get("jp") or first_ex.get("ja") or "").strip(),
            "furi": (first_ex.get("furigana") or "").strip(),
            "en": (first_ex.get("en") or "").strip(),
            "bn": (first_ex.get("bn") or "").strip(),
        }
    return {
        "id": item.get("id") or f"{lesson_id}-g{idx:02d}",
        "ja": pat,
        "furi": pat,
        "romaji": "",
        "en": (item.get("meaning_en") or item.get("en") or "").strip(),
        "bn": (item.get("meaning_bn") or item.get("bn") or "").strip(),
        "lesson": lesson_id,
        "type": "grammar",
        "example": ex_obj,
        "tags": item.get("tags") or ["grammar"],
    }


def main():
    os.makedirs(OUT_DIR, exist_ok=True)
    shards = {k: [] for k, _ in KANA_ROWS}
    shards["other"] = []
    grammar_list = []
    kanji_map = {}
    lessons_found = []

    if os.path.isdir(LESSONS_DIR):
        lesson_dirs = sorted(
            d for d in os.listdir(LESSONS_DIR)
            if os.path.isdir(os.path.join(LESSONS_DIR, d))
        )
    else:
        lesson_dirs = []

    for ldir in lesson_dirs:
        lessons_found.append(ldir)
        vpath = os.path.join(LESSONS_DIR, ldir, "vocabulary.json")
        if os.path.isfile(vpath):
            with open(vpath, "r", encoding="utf-8") as f:
                vdata = json.load(f)
            if isinstance(vdata, list):
                for i, raw in enumerate(vdata, 1):
                    if not isinstance(raw, dict):
                        continue
                    entry = extract_vocab_fields(raw, ldir, i)
                    if not entry:
                        continue
                    sk = shard_for_kana(entry["furi"] or entry["ja"])
                    shards[sk].append(entry)
                    if KANJI_RE.search(entry["ja"]):
                        kanji_map.setdefault(entry["ja"], [])
                        if sk not in kanji_map[entry["ja"]]:
                            kanji_map[entry["ja"]].append(sk)

        gpath = os.path.join(LESSONS_DIR, ldir, "grammar.json")
        if os.path.isfile(gpath):
            with open(gpath, "r", encoding="utf-8") as f:
                gdata = json.load(f)
            if isinstance(gdata, list):
                for i, raw in enumerate(gdata, 1):
                    if not isinstance(raw, dict):
                        continue
                    entry = extract_grammar_fields(raw, ldir, i)
                    if entry:
                        grammar_list.append(entry)

    shard_meta = {}
    total_vocab = 0
    for sk, items in shards.items():
        fname = f"shard-{sk}.json"
        with open(os.path.join(OUT_DIR, fname), "w", encoding="utf-8") as f:
            json.dump(items, f, ensure_ascii=False, separators=(",", ":"))
        shard_meta[sk] = {"file": fname, "count": len(items)}
        total_vocab += len(items)

    with open(os.path.join(OUT_DIR, "grammar.json"), "w", encoding="utf-8") as f:
        json.dump(grammar_list, f, ensure_ascii=False, separators=(",", ":"))

    with open(os.path.join(OUT_DIR, "kanji-map.json"), "w", encoding="utf-8") as f:
        json.dump(kanji_map, f, ensure_ascii=False, separators=(",", ":"))

    manifest = {
        "version": "1.0.0",
        "schema": "jpclub-dict-v1",
        "totalVocab": total_vocab,
        "totalGrammar": len(grammar_list),
        "lessons": lessons_found,
        "shards": shard_meta,
        "grammarFile": "grammar.json",
        "kanjiMapFile": "kanji-map.json",
    }
    with open(os.path.join(OUT_DIR, "manifest.json"), "w", encoding="utf-8") as f:
        json.dump(manifest, f, ensure_ascii=False, indent=2)

    print(f"Built data/dict/: {total_vocab} vocab, {len(grammar_list)} grammar across {len(lessons_found)} lessons.")


if __name__ == "__main__":
    main()
