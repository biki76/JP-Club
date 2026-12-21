#!/usr/bin/env python3
"""Remove non-kanji entries and backfill placeholder meanings/readings in data/lessons/*/kanji.json."""
import glob
import json
import os
import re

KANJI_RE = re.compile(r"^[\u4e00-\u9faf\u3400-\u4dbf]$")
BAD_EN = {"", "meaning", "tbd", "todo", "?", "n/a", "none"}
BAD_BN = {"", "অর্থ", "meaning", "tbd", "todo", "?", "n/a", "none"}

EXTRA_FALLBACK = {
    "車": ("car, vehicle", "গাড়ি, যানবাহন", ["シャ"], ["くるま"], 7),
    "誰": ("who", "কে", ["スイ"], ["だれ"], 15),
    "嬉": ("glad, happy", "খুশি, আনন্দিত", ["キ"], ["うれ-しい"], 15),
    "貰": ("receive, get", "পাওয়া, গ্রহণ করা", ["セイ"], ["もら-う"], 12),
    "嘘": ("lie, falsehood", "মিথ্যা", ["キョ"], ["うそ"], 14),
    "揃": ("be complete, match", "সম্পূর্ণ হওয়া, মেলানো", ["セン"], ["そろ-う"], 12),
    "鍵": ("key", "চাবি", ["ケン"], ["かぎ"], 17),
    "箸": ("chopsticks", "চপস্টিক", ["チョ"], ["はし"], 15),
    "鞄": ("bag, briefcase", "ব্যাগ", ["ホウ"], ["かばん"], 14),
    "靴": ("shoes", "জুতো", ["カ"], ["くつ"], 13),
    "傘": ("umbrella", "ছাতা", ["サン"], ["かさ"], 12),
    "椅": ("chair", "চেয়ার", ["イ"], [], 12),
    "机": ("desk", "টেবিল, ডেস্ক", ["キ"], ["つくえ"], 6),
    "窓": ("window", "জানালা", ["ソウ"], ["まど"], 11),
    "飴": ("candy", "ক্যান্ডি, মিষ্টি", ["イ"], ["あめ"], 13),
    "卵": ("egg", "ডিম", ["ラン"], ["たまご"], 7),
    "醬": ("soy sauce", "সয়া সস", ["ショウ"], [], 17),
    "醤": ("soy sauce", "সয়া সস", ["ショウ"], [], 17),
    "麺": ("noodles", "নুডলস", ["メン"], [], 16),
    "儲": ("profit, earn", "লাভ করা", ["チョ"], ["もう-ける"], 17),
    "叩": ("hit, knock", "ধাক্কা দেওয়া, টোকা দেওয়া", ["コウ"], ["たた-く"], 5),
    "覗": ("peek, look in", "উঁকি দেওয়া", ["シ"], ["のぞ-く"], 12),
    "喧": ("noisy, clamor", "কোলাহলপূর্ণ", ["ケン"], ["やかま-しい"], 12),
    "嘩": ("noisy, quarrel", "ঝগড়া, কোলাহল", ["カ"], [], 13),
    "凄": ("amazing, dreadful", "অসাধারণ, তীব্র", ["セイ"], ["すご-い"], 10),
    "馴": ("get used to", "অভ্যস্ত হওয়া", ["ジュン"], ["な-れる"], 13),
    "噂": ("rumor", "গুজব", ["ソン"], ["うわさ"], 15),
    "噛": ("bite, chew", "কামড়ানো, চিবানো", ["コウ"], ["か-む"], 15),
    "繋": ("connect, tie", "যুক্ত করা, বাঁধা", ["ケイ"], ["つな-ぐ"], 17),
    "喋": ("chat, talk", "গল্প করা, কথা বলা", ["チョウ"], ["しゃべ-る"], 12),
    "曖": ("vague, ambiguous", "অস্পষ্ট", ["アイ"], [], 17),
    "昧": ("dark, unclear", "অস্পষ্ট", ["マイ"], [], 9),
    "宛": ("address, toward", "প্রাপক, উদ্দেশ্যে", ["エン"], ["あ-てる"], 8),
    "嵐": ("storm", "ঝড়", ["ラン"], ["あらし"], 12),
    "苺": ("strawberry", "স্ট্রবেরি", ["バイ"], ["いちご"], 8),
    "鰯": ("sardine", "সার্ডিন মাছ", [], ["いわし"], 21),
    "兎": ("rabbit", "খরগোশ", ["ト"], ["うさぎ"], 8),
    "蟹": ("crab", "কাঁকড়া", ["カイ"], ["かに"], 19),
    "柿": ("persimmon", "পার্সিমন ফল", ["シ"], ["かき"], 9),
    "鞄": ("bag", "ব্যাগ", ["ホウ"], ["かばん"], 14),
    "鯉": ("carp", "কার্প মাছ", ["リ"], ["こい"], 18),
    "鯖": ("mackerel", "ম্যাকারেল মাছ", ["セイ"], ["さば"], 19),
    "苺": ("strawberry", "স্ট্রবেরি", ["バイ"], ["いちご"], 8),
    "辿": ("trace, follow", "অনুসরণ করা", ["テン"], ["たど-る"], 6),
    "辻": ("crossroads", "চৌরাস্তা", [], ["つじ"], 6),
    "鍋": ("pot, pan", "হাঁড়ি, পাত্র", ["カ"], ["なべ"], 17),
    "髭": ("beard, mustache", "দাঁড়ি, গোঁফ", ["シ"], ["ひげ"], 15),
    "葡萄": ("grape", "আঙুর", ["ブ"], [], 12),
    "枕": ("pillow", "বালিশ", ["チン"], ["まくら"], 8),
    "餅": ("rice cake, mochi", "মোচি, চালের পিঠা", ["ヘイ"], ["もち"], 14),
    "茹": ("boil", "সিদ্ধ করা", ["ジョ"], ["ゆ-でる"], 9),
    "蝋": ("wax", "মোম", ["ロウ"], [], 14),
    "脇": ("armpit, side", "পাশ, বগল", ["キョウ"], ["わき"], 10),
    "罠": ("trap", "ফাঁদ", ["ビン"], ["わな"], 10),
}


def split_readings(val):
    if isinstance(val, list):
        raw = [str(x).strip() for x in val if str(x).strip() and str(x).strip() not in ("—", "-")]
        return raw
    s = str(val or "").strip()
    if not s or s in ("—", "-"):
        return []
    return [x.strip() for x in re.split(r"[・、,/]", s) if x.strip() and x.strip() not in ("—", "-")]


def split_gloss(val):
    if isinstance(val, list):
        parts = [str(x).strip() for x in val if str(x).strip()]
    else:
        parts = [x.strip() for x in re.split(r"[·・;]", str(val or "")) if x.strip()]
    out = []
    for p in parts:
        if p and p not in out:
            out.append(p)
    return out[:3]


def build_lookup():
    lut = {}
    for fname in ("beginners-n5.json", "n4.json", "n3.json", "n2.json", "n1.json"):
        p = os.path.join("data/kanji", fname)
        if not os.path.isfile(p):
            continue
        doc = json.load(open(p, encoding="utf-8"))
        for k in doc.get("kanji", []):
            ch = (k.get("char") or "").strip()
            if not ch or ch in lut:
                continue
            lut[ch] = {
                "en": split_gloss(k.get("en", "")),
                "bn": split_gloss(k.get("bn", "")),
                "on": split_readings(k.get("on", "")),
                "kun": split_readings(k.get("kun", "")),
                "strokes": int(k.get("strokes") or 0),
                "jlpt": doc.get("level") or "N5",
            }
    for ch, (en, bn, on, kun, st) in EXTRA_FALLBACK.items():
        if ch not in lut:
            lut[ch] = {
                "en": split_gloss(en),
                "bn": split_gloss(bn),
                "on": on,
                "kun": kun,
                "strokes": st,
                "jlpt": "N4",
            }
    return lut


def is_placeholder(arr, bad_set):
    if not isinstance(arr, list) or not arr:
        return True
    cleaned = [str(x).strip().lower() for x in arr if str(x).strip()]
    return not cleaned or all(x in bad_set for x in cleaned)


def main():
    lut = build_lookup()
    removed_non_kanji = 0
    repaired_meanings = 0
    repaired_readings = 0
    unresolved = []

    for path in sorted(glob.glob("data/lessons/*/kanji.json")):
        arr = json.load(open(path, encoding="utf-8"))
        if not isinstance(arr, list):
            continue
        out = []
        seen = set()
        for item in arr:
            if not isinstance(item, dict):
                continue
            ch = (item.get("character") or item.get("kanji") or item.get("char") or "").strip()
            if not KANJI_RE.match(ch):
                removed_non_kanji += 1
                continue
            if ch in seen:
                continue
            seen.add(ch)

            ref = lut.get(ch)
            meanings = item.get("meanings")
            if not isinstance(meanings, dict):
                meanings = {"en": [], "bn": []}
                item["meanings"] = meanings

            en_bad = is_placeholder(meanings.get("en"), BAD_EN)
            bn_bad = is_placeholder(meanings.get("bn"), BAD_BN)

            if ref:
                if en_bad and ref["en"]:
                    meanings["en"] = ref["en"]
                    repaired_meanings += 1
                if bn_bad and ref["bn"]:
                    meanings["bn"] = ref["bn"]
                if not item.get("onyomi") and ref["on"]:
                    item["onyomi"] = ref["on"]
                    repaired_readings += 1
                if not item.get("kunyomi") and ref["kun"]:
                    item["kunyomi"] = ref["kun"]
                if not item.get("strokes") and ref["strokes"]:
                    item["strokes"] = ref["strokes"]
            else:
                if en_bad or bn_bad:
                    unresolved.append((path, ch))

            out.append(item)

        with open(path, "w", encoding="utf-8") as f:
            json.dump(out, f, ensure_ascii=False, indent=2)

    # Final verification pass
    rem_non_kanji = 0
    rem_placeholder = 0
    total_entries = 0
    for path in sorted(glob.glob("data/lessons/*/kanji.json")):
        arr = json.load(open(path, encoding="utf-8"))
        if not isinstance(arr, list):
            continue
        for item in arr:
            total_entries += 1
            ch = (item.get("character") or "").strip()
            if not KANJI_RE.match(ch):
                rem_non_kanji += 1
            m = item.get("meanings") or {}
            if is_placeholder(m.get("en"), BAD_EN) or is_placeholder(m.get("bn"), BAD_BN):
                rem_placeholder += 1

    print(f"Total clean lesson kanji entries: {total_entries}")
    print(f"Removed non-kanji: {removed_non_kanji} | Repaired meanings: {repaired_meanings} | Repaired readings: {repaired_readings}")
    print(f"Remaining non-kanji: {rem_non_kanji} | Remaining placeholders: {rem_placeholder}")
    if unresolved:
        print("Unresolved kanji:", unresolved[:20])


if __name__ == "__main__":
    main()
