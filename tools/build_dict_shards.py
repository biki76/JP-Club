#!/usr/bin/env python3
"""Build offline sharded dictionary JSONs from lessons, N3 tracks, bridge, readers, shadowing, and kanji."""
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


def extract_vocab_fields(item, source_id, idx, extra_tags=None, bn_glossary=None):
    furi = (item.get("furigana") or item.get("reading") or item.get("kana") or "").strip()
    ja = (item.get("kanji") or item.get("japanese") or item.get("word") or item.get("ja") or furi).strip()
    if not ja:
        return None
    if not furi:
        furi = ja
    bn = (item.get("bengali_meaning") or item.get("meaning_bn") or item.get("bn") or "").strip()
    if not bn and bn_glossary:
        bn = (bn_glossary.get(ja) or bn_glossary.get(furi) or "").strip()
    tags = list(item.get("tags") or [])
    for t in (extra_tags or []):
        if t and t not in tags:
            tags.append(t)
    return {
        "id": item.get("id") or f"{source_id}-v{idx:03d}",
        "ja": ja,
        "furi": furi,
        "romaji": (item.get("romaji") or "").strip(),
        "en": (item.get("english_meaning") or item.get("meaning_en") or item.get("en") or item.get("meaning") or "").strip(),
        "bn": bn,
        "lesson": source_id,
        "type": "vocab",
        "tags": tags,
    }


def extract_grammar_fields(item, source_id, idx, extra_tags=None):
    pat = (item.get("pattern") or item.get("pattern_ja") or item.get("title") or "").strip()
    if not pat:
        return None
    examples = item.get("examples") or []
    first_ex = examples[0] if examples and isinstance(examples[0], dict) else None
    ex_obj = None
    if first_ex:
        ex_obj = {
            "jp": (first_ex.get("jp") or first_ex.get("ja") or "").strip(),
            "furi": (first_ex.get("furigana") or first_ex.get("reading") or "").strip(),
            "en": (first_ex.get("en") or first_ex.get("english") or "").strip(),
            "bn": (first_ex.get("bn") or first_ex.get("bengali") or "").strip(),
        }
    elif item.get("example_jp"):
        ex_obj = {
            "jp": str(item.get("example_jp") or "").strip(),
            "furi": "",
            "en": str(item.get("example_en") or "").strip(),
            "bn": str(item.get("example_bn") or "").strip(),
        }
    tags = list(item.get("tags") or ["grammar"])
    for t in (extra_tags or []):
        if t and t not in tags:
            tags.append(t)
    return {
        "id": item.get("id") or f"{source_id}-g{idx:02d}",
        "ja": pat,
        "furi": pat,
        "romaji": "",
        "en": (item.get("meaning_en") or item.get("en") or item.get("meaning") or "").strip(),
        "bn": (item.get("meaning_bn") or item.get("bn") or "").strip(),
        "lesson": source_id,
        "type": "grammar",
        "example": ex_obj,
        "tags": tags,
    }


def main():
    os.makedirs(OUT_DIR, exist_ok=True)
    shards = {k: [] for k, _ in KANA_ROWS}
    shards["other"] = []
    seen_vocab = {}
    grammar_list = []
    seen_grammar = set()
    kanji_map = {}
    lessons_found = []

    bn_glossary = {}
    if os.path.isfile("data/mimikara/bengali_glossary.json"):
        raw_g = json.load(open("data/mimikara/bengali_glossary.json", encoding="utf-8"))
        if isinstance(raw_g, dict):
            bn_glossary = raw_g

    def add_vocab(entry):
        if not entry or not entry["ja"]:
            return
        dedup_key = (entry["ja"], entry["furi"])
        if dedup_key in seen_vocab:
            existing = seen_vocab[dedup_key]
            if not existing["bn"] and entry["bn"]:
                existing["bn"] = entry["bn"]
            if not existing["en"] and entry["en"]:
                existing["en"] = entry["en"]
            if not existing["romaji"] and entry["romaji"]:
                existing["romaji"] = entry["romaji"]
            for t in entry["tags"]:
                if t not in existing["tags"]:
                    existing["tags"].append(t)
            return
        seen_vocab[dedup_key] = entry
        sk = shard_for_kana(entry["furi"] or entry["ja"])
        shards[sk].append(entry)
        if KANJI_RE.search(entry["ja"]):
            kanji_map.setdefault(entry["ja"], [])
            if sk not in kanji_map[entry["ja"]]:
                kanji_map[entry["ja"]].append(sk)

    def add_grammar(entry):
        if not entry or not entry["ja"] or entry["ja"] in seen_grammar:
            return
        seen_grammar.add(entry["ja"])
        grammar_list.append(entry)

    # 1. 50 Minna Lessons
    if os.path.isdir(LESSONS_DIR):
        for ldir in sorted(d for d in os.listdir(LESSONS_DIR) if os.path.isdir(os.path.join(LESSONS_DIR, d))):
            lessons_found.append(ldir)
            lvl_tag = "N5" if ldir <= "minna-025" else "N4"
            vpath = os.path.join(LESSONS_DIR, ldir, "vocabulary.json")
            if os.path.isfile(vpath):
                vdata = json.load(open(vpath, encoding="utf-8"))
                if isinstance(vdata, list):
                    for i, raw in enumerate(vdata, 1):
                        if isinstance(raw, dict):
                            add_vocab(extract_vocab_fields(raw, ldir, i, [lvl_tag], bn_glossary))
            gpath = os.path.join(LESSONS_DIR, ldir, "grammar.json")
            if os.path.isfile(gpath):
                gdata = json.load(open(gpath, encoding="utf-8"))
                if isinstance(gdata, list):
                    for i, raw in enumerate(gdata, 1):
                        if isinstance(raw, dict):
                            add_grammar(extract_grammar_fields(raw, ldir, i, [lvl_tag]))

    # 2. N3 Core Vocabulary & N3 Grammar Mastery
    if os.path.isfile("data/mimikara/vocabulary.json"):
        mdata = json.load(open("data/mimikara/vocabulary.json", encoding="utf-8"))
        items = mdata.get("vocabulary", mdata) if isinstance(mdata, dict) else mdata
        if isinstance(items, list):
            for i, raw in enumerate(items, 1):
                if isinstance(raw, dict):
                    add_vocab(extract_vocab_fields(raw, "n3-vocab", i, ["N3"], bn_glossary))

    if os.path.isfile("data/shin-kanzen/grammar.json"):
        gdata = json.load(open("data/shin-kanzen/grammar.json", encoding="utf-8"))
        items = gdata.get("grammar", gdata) if isinstance(gdata, dict) else gdata
        if isinstance(items, list):
            for i, raw in enumerate(items, 1):
                if isinstance(raw, dict):
                    add_grammar(extract_grammar_fields(raw, "n3-grammar", i, ["N3"]))

    # 3. 24 Intermediate Bridge Lessons
    if os.path.isdir("data/bridge"):
        for fn in sorted(os.listdir("data/bridge")):
            if not fn.startswith("bridge-") or not fn.endswith(".json"):
                continue
            bid = fn[:-5]
            bdata = json.load(open(os.path.join("data/bridge", fn), encoding="utf-8"))
            if not isinstance(bdata, dict):
                continue
            for i, raw in enumerate(bdata.get("vocabulary") or [], 1):
                if isinstance(raw, dict):
                    add_vocab(extract_vocab_fields(raw, bid, i, ["N4-N3", "bridge"], bn_glossary))
            for i, raw in enumerate(bdata.get("grammar") or [], 1):
                if isinstance(raw, dict):
                    add_grammar(extract_grammar_fields(raw, bid, i, ["N4-N3", "bridge"]))

    # 4. 50 Graded Readers Glossary
    if os.path.isfile("data/readers/graded-50.json"):
        rdata = json.load(open("data/readers/graded-50.json", encoding="utf-8"))
        stories = rdata.get("readers") or rdata.get("stories") or (rdata if isinstance(rdata, list) else [])
        if isinstance(stories, list):
            for st in stories:
                if not isinstance(st, dict):
                    continue
                sid = st.get("id") or "reader"
                lvl = st.get("level") or "Reader"
                for i, raw in enumerate(st.get("vocab") or st.get("glossary") or [], 1):
                    if isinstance(raw, dict):
                        add_vocab(extract_vocab_fields(raw, sid, i, [lvl, "reader"], bn_glossary))

    # 5. Shadowing Key Phrases/Vocab
    for sfn in ("elem.json", "inter.json", "business.json", "domains.json"):
        sp = os.path.join("data/shadowing", sfn)
        if not os.path.isfile(sp):
            continue
        sdata = json.load(open(sp, encoding="utf-8"))
        items = sdata.get("dialogues") or sdata.get("items") or (sdata if isinstance(sdata, list) else [])
        if isinstance(items, list):
            for it in items:
                if not isinstance(it, dict):
                    continue
                sid = it.get("id") or "shadowing"
                for i, raw in enumerate(it.get("vocab") or it.get("keywords") or [], 1):
                    if isinstance(raw, dict):
                        add_vocab(extract_vocab_fields(raw, sid, i, ["speaking"], bn_glossary))

    # 6. Pre-N5 Basics & N5-N1 Kanji Entries
    if os.path.isfile("data/basics.json"):
        bdata = json.load(open("data/basics.json", encoding="utf-8"))
        cats = bdata.get("categories", []) if isinstance(bdata, dict) else []
        for cat in cats:
            for i, raw in enumerate(cat.get("items") or [], 1):
                if isinstance(raw, dict):
                    add_vocab(extract_vocab_fields(raw, "basics", i, ["Pre-N5"], bn_glossary))

    for kfn, lvl_tag in (
        ("beginners-n5.json", "N5"),
        ("n4.json", "N4"),
        ("n3.json", "N3"),
        ("n2.json", "N2"),
        ("n1.json", "N1"),
    ):
        kp = os.path.join("data/kanji", kfn)
        if not os.path.isfile(kp):
            continue
        kdata = json.load(open(kp, encoding="utf-8"))
        for idx, k in enumerate(kdata.get("kanji") or [], 1):
            ch = k.get("char")
            if not ch:
                continue
            reading = (k.get("kun") or k.get("on") or ch).split("・")[0].replace("-", "")
            add_vocab(extract_vocab_fields({
                "id": k.get("id") or f"kanji-{lvl_tag}-{idx}",
                "ja": ch,
                "furi": reading or ch,
                "en": k.get("en", ""),
                "bn": k.get("bn", ""),
                "tags": [lvl_tag, "kanji"],
            }, f"kanji-{lvl_tag.lower()}", idx, None, bn_glossary))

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
        "version": "1.1.0",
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

    print(f"Built data/dict/: {total_vocab} unique vocab, {len(grammar_list)} grammar entries.")


if __name__ == "__main__":
    main()
