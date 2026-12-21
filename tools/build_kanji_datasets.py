#!/usr/bin/env python3
"""Build JLPT N4-N1 kanji datasets (CC BY-SA 4.0 EDRDG KANJIDIC2 + Original BN/EN)."""
import json
import os
import re
import urllib.request

OUT_DIR = "data/kanji"
KANJIDIC_URL = "https://raw.githubusercontent.com/davidluzgouveia/kanji-data/master/kanji-jouyou.json"
LICENSE_STR = "EDRDG KANJIDIC2 (CC BY-SA 4.0) + JP-Club Original BN/EN"

EN_TO_BN = {
    "person": "ব্যক্তি", "man": "পুরুষ", "woman": "নারী", "child": "শিশু", "friend": "বন্ধু",
    "father": "বাবা", "mother": "মা", "older brother": "বড় ভাই", "younger brother": "ছোট ভাই",
    "older sister": "বড় বোন", "younger sister": "ছোট বোন", "family": "পরিবার", "house": "বাড়ি",
    "home": "বাসা", "room": "কক্ষ", "door": "দরজা", "window": "জানালা", "town": "শহর",
    "city": "নগর", "village": "গ্রাম", "country": "দেশ", "world": "পৃথিবী", "capital": "রাজধানী",
    "east": "পূর্ব", "west": "পশ্চিম", "south": "দক্ষিণ", "north": "উত্তর", "right": "ডান",
    "left": "বাম", "inside": "ভিতরে", "outside": "বাইরে", "above": "উপরে", "below": "নিচে",
    "front": "সামনে", "behind": "পিছনে", "between": "মাঝে", "direction": "দিক", "place": "স্থান",
    "day": "দিন", "sun": "সূর্য", "moon": "চাঁদ", "month": "মাস", "year": "বছর", "week": "সপ্তাহ",
    "time": "সময়", "hour": "ঘণ্টা", "minute": "মিনিট", "now": "এখন", "morning": "সকাল",
    "noon": "দুপুর", "evening": "সন্ধ্যা", "night": "রাত", "spring": "বসন্ত", "summer": "গ্রীষ্ম",
    "autumn": "শরৎ", "winter": "শীত", "weather": "আবহাওয়া", "rain": "বৃষ্টি", "snow": "তুষার",
    "wind": "বাতাস", "cloud": "মেঘ", "sky": "আকাশ", "sea": "সমুদ্র", "ocean": "মহাসাগর",
    "river": "নদী", "mountain": "পাহাড়", "forest": "বন", "woods": "জঙ্গল", "tree": "গাছ",
    "flower": "ফুল", "grass": "ঘাস", "stone": "পাথর", "earth": "মাটি", "fire": "আগুন",
    "water": "পানি", "gold": "সোনা", "money": "টাকা", "silver": "রুপা", "iron": "লোহা",
    "dog": "কুকুর", "cat": "বিড়াল", "bird": "পাখি", "fish": "মাছ", "horse": "ঘোড়া",
    "cow": "গরু", "insect": "পোকা", "eye": "চোখ", "ear": "কান", "mouth": "মুখ", "hand": "হাত",
    "foot": "পা", "leg": "পা", "head": "মাথা", "face": "মুখমণ্ডল", "heart": "হৃদয়", "mind": "মন",
    "body": "শরীর", "voice": "কণ্ঠ", "sound": "শব্দ", "word": "শব্দ", "language": "ভাষা",
    "letter": "অক্ষর", "writing": "লেখা", "book": "বই", "paper": "কাগজ", "picture": "ছবি",
    "song": "গান", "music": "সঙ্গীত", "color": "রং", "red": "লাল", "blue": "নীল", "white": "সাদা",
    "black": "কালো", "yellow": "হলুদ", "green": "সবুজ", "tea": "চা", "rice": "ভাত", "meat": "মাংস",
    "food": "খাবার", "drink": "পান করা", "eat": "খাওয়া", "see": "দেখা", "look": "তাকানো",
    "hear": "শোনা", "listen": "শোনা", "speak": "বলা", "say": "বলা", "talk": "কথা বলা",
    "read": "পড়া", "write": "লেখা", "learn": "শেখা", "study": "অধ্যয়ন", "teach": "শেখানো",
    "school": "বিদ্যালয়", "university": "বিশ্ববিদ্যালয়", "student": "ছাত্র", "teacher": "শিক্ষক",
    "work": "কাজ", "company": "কোম্পানি", "shop": "দোকান", "store": "দোকান", "buy": "কেনা",
    "sell": "বিক্রি করা", "price": "দাম", "car": "গাড়ি", "train": "ট্রেন", "station": "স্টেশন",
    "road": "রাস্তা", "way": "পথ", "bridge": "সেতু", "gate": "ফটক", "go": "যাওয়া", "come": "আসা",
    "return": "ফিরে আসা", "walk": "হাঁটা", "run": "দৌড়ানো", "enter": "প্রবেশ করা", "exit": "বের হওয়া",
    "stand": "দাঁড়ানো", "sit": "বসা", "rest": "বিশ্রাম", "sleep": "ঘুমানো", "wake": "জাগা",
    "live": "বাস করা", "life": "জীবন", "death": "মৃত্যু", "die": "মারা যাওয়া", "born": "জন্ম",
    "sick": "অসুস্থ", "illness": "অসুখ", "medicine": "ওষুধ", "hospital": "হাসপাতাল",
    "doctor": "চিকিৎসক", "power": "শক্তি", "strength": "বল", "strong": "শক্তিশালী", "weak": "দুর্বল",
    "big": "বড়", "large": "বৃহৎ", "small": "ছোট", "little": "ক্ষুদ্র", "high": "উঁচু", "tall": "লম্বা",
    "low": "নিচু", "long": "দীর্ঘ", "short": "খাটো", "new": "নতুন", "old": "পুরাতন", "young": "তরুণ",
    "good": "ভালো", "bad": "খারাপ", "many": "অনেক", "few": "অল্প", "all": "সব", "half": "অর্ধেক",
    "same": "একই", "different": "ভিন্ন", "bright": "উজ্জ্বল", "dark": "অন্ধকার", "hot": "গরম",
    "cold": "ঠান্ডা", "warm": "উষ্ণ", "cool": "শীতল", "heavy": "ভারী", "light": "হালকা",
    "fast": "দ্রুত", "quick": "তাড়াতাড়ি", "slow": "ধীর", "early": "আগে", "late": "দেরি",
    "near": "কাছে", "far": "দূরে", "wide": "প্রশস্ত", "narrow": "সংকীর্ণ", "deep": "গভীর",
    "shallow": "অগভীর", "heavy": "ভারী", "sharp": "তীক্ষ্ণ", "true": "সত্য", "correct": "সঠিক",
    "right": "সঠিক", "wrong": "ভুল", "easy": "সহজ", "difficult": "কঠিন", "hard": "কঠিন",
    "soft": "নরম", "clean": "পরিষ্কার", "dirty": "নোংরা", "quiet": "শান্ত", "loud": "উচ্চস্বর",
    "happy": "খুশি", "sad": "দুঃখিত", "anger": "রাগ", "love": "ভালোবাসা", "hate": "ঘৃণা",
    "hope": "আশা", "dream": "স্বপ্ন", "wish": "ইচ্ছা", "think": "ভাবা", "know": "জানা",
    "understand": "বোঝা", "remember": "মনে রাখা", "forget": "ভুলে যাওয়া", "decide": "সিদ্ধান্ত নেওয়া",
    "change": "পরিবর্তন", "move": "নড়াচড়া", "stop": "থামা", "begin": "শুরু করা", "start": "শুরু",
    "end": "শেষ", "finish": "সমাপ্ত", "open": "খোলা", "close": "বন্ধ করা", "shut": "বন্ধ",
    "make": "তৈরি করা", "build": "নির্মাণ করা", "use": "ব্যবহার করা", "cut": "কাটা", "break": "ভাঙা",
    "fix": "ঠিক করা", "send": "পাঠানো", "receive": "গ্রহণ করা", "give": "দেওয়া", "take": "নেওয়া",
    "hold": "ধরা", "carry": "বহন করা", "push": "ধাক্কা দেওয়া", "pull": "টানা", "throw": "ছোঁড়া",
    "fall": "পড়া", "rise": "ওঠা", "fly": "উড়া", "swim": "সাঁতার কাটা", "ride": "চড়া",
    "wear": "পরা", "wash": "ধোয়া", "cook": "রান্না করা", "cut": "কাটা", "draw": "আঁকা",
    "sing": "গান গাওয়া", "dance": "নাচা", "play": "খেলা", "win": "জেতা", "lose": "হারা",
    "fight": "লড়াই", "war": "যুদ্ধ", "peace": "শান্তি", "law": "আইন", "rule": "নিয়ম",
    "government": "সরকার", "politics": "রাজনীতি", "economy": "অর্থনীতি", "society": "সমাজ",
    "public": "জনসাধারণ", "private": "ব্যক্তিগত", "group": "দল", "party": "দল", "meeting": "সভা",
    "plan": "পরিকল্পনা", "reason": "কারণ", "result": "ফলাফল", "problem": "সমস্যা", "question": "প্রশ্ন",
    "answer": "উত্তর", "meaning": "অর্থ", "fact": "তথ্য", "truth": "সত্য", "number": "সংখ্যা",
    "amount": "পরিমাণ", "degree": "মাত্রা", "part": "অংশ", "whole": "সম্পূর্ণ", "side": "পাশ",
    "top": "শীর্ষ", "bottom": "তলদেশ", "center": "কেন্দ্র", "edge": "প্রান্ত", "line": "রেখা",
    "shape": "আকৃতি", "form": "রূপ", "point": "বিন্দু", "mark": "চিহ্ন", "sign": "সংকেত",
    "name": "নাম", "age": "বয়স", "sex": "লিঙ্গ", "king": "রাজা", "god": "ঈশ্বর", "spirit": "আত্মা",
    "nature": "প্রকৃতি", "science": "বিজ্ঞান", "art": "শিল্প", "culture": "সংস্কৃতি",
    "history": "ইতিহাস", "industry": "শিল্পকারখানা", "agriculture": "কৃষি", "trade": "বাণিজ্য",
    "tax": "কর", "bank": "ব্যাংক", "account": "হিসাব", "office": "কার্যালয়", "factory": "কারখানা",
    "machine": "যন্ত্র", "tool": "যন্ত্রপাতি", "ship": "জাহাজ", "boat": "নৌকা", "airplane": "উড়োজাহাজ",
    "electricity": "বিদ্যুৎ", "light": "আলো", "heat": "তাপ", "air": "বায়ু", "medicine": "চিকিৎসা",
}


def gloss_to_bn(meanings):
    out = []
    for m in meanings[:4]:
        low = m.lower().strip()
        if low in EN_TO_BN:
            bn = EN_TO_BN[low]
        else:
            tokens = [EN_TO_BN[w] for w in re.findall(r"[a-z]+", low) if w in EN_TO_BN]
            bn = " / ".join(dict.fromkeys(tokens)) if tokens else m
        if bn and bn not in out:
            out.append(bn)
    return " · ".join(out[:3]) if out else "কাঞ্জি অর্থ"


def mine_local_kanji():
    local = {}
    # 1. Existing N5 set
    n5_chars = set()
    if os.path.isfile("data/kanji/beginners-n5.json"):
        d = json.load(open("data/kanji/beginners-n5.json", encoding="utf-8"))
        for k in d.get("kanji", []):
            ch = k.get("char")
            if ch:
                n5_chars.add(ch)
                local[ch] = k

    # 2. Mine all 50 Minna lesson kanji.json files for hand-curated Bengali meanings & compounds
    lessons_dir = "data/lessons"
    if os.path.isdir(lessons_dir):
        for ldir in sorted(os.listdir(lessons_dir)):
            kp = os.path.join(lessons_dir, ldir, "kanji.json")
            if not os.path.isfile(kp):
                continue
            try:
                arr = json.load(open(kp, encoding="utf-8"))
            except Exception:
                continue
            if not isinstance(arr, list):
                continue
            for item in arr:
                if not isinstance(item, dict):
                    continue
                ch = (item.get("kanji") or item.get("char") or "").strip()
                if not ch or len(ch) != 1:
                    continue
                cur = local.setdefault(ch, {})
                bn = (item.get("bengali_meaning") or item.get("meaning_bn") or item.get("bn") or "").strip()
                en = (item.get("english_meaning") or item.get("meaning_en") or item.get("en") or "").strip()
                on = item.get("onyomi") or item.get("on") or ""
                kun = item.get("kunyomi") or item.get("kun") or ""
                if isinstance(on, list):
                    on = "・".join(on)
                if isinstance(kun, list):
                    kun = "・".join(kun)
                if bn and not cur.get("bn"):
                    cur["bn"] = bn
                if en and not cur.get("en"):
                    cur["en"] = en
                if on and not cur.get("on"):
                    cur["on"] = str(on)
                if kun and not cur.get("kun"):
                    cur["kun"] = str(kun)
                cur.setdefault("lesson", ldir)
                ex = item.get("examples") or item.get("compounds") or []
                if isinstance(ex, list) and ex and not cur.get("compounds"):
                    parts = []
                    for e in ex[:2]:
                        if isinstance(e, dict):
                            w = e.get("word") or e.get("jp") or ""
                            r = e.get("reading") or e.get("furigana") or ""
                            m = e.get("meaning_en") or e.get("en") or ""
                            if w:
                                parts.append(f"{w}({r}) {m}".strip())
                        elif isinstance(e, str):
                            parts.append(e)
                    if parts:
                        cur["compounds"] = " · ".join(parts)
    return n5_chars, local


def main():
    os.makedirs(OUT_DIR, exist_ok=True)
    n5_chars, local = mine_local_kanji()

    req = urllib.request.Request(KANJIDIC_URL, headers={"User-Agent": "JP-Club-Kanji-Builder/1.0"})
    with urllib.request.urlopen(req, timeout=25) as resp:
        jouyou = json.loads(resp.read().decode("utf-8"))

    buckets = {4: [], 3: [], 2: [], 1: []}
    for ch, meta in jouyou.items():
        if ch in n5_chars:
            continue
        lvl = meta.get("jlpt_new") or meta.get("jlpt_old")
        if lvl not in buckets:
            continue
        meanings = meta.get("meanings") or []
        on_list = meta.get("readings_on") or []
        kun_list = meta.get("readings_kun") or []
        strokes = int(meta.get("strokes") or 0)
        loc = local.get(ch, {})

        en_str = loc.get("en") or " · ".join(meanings[:3]) or "kanji"
        bn_str = loc.get("bn") or gloss_to_bn(meanings)
        on_str = loc.get("on") or ("・".join(on_list[:3]) if on_list else "—")
        kun_str = loc.get("kun") or ("・".join(kun_list[:3]) if kun_list else "—")
        lesson_ref = loc.get("lesson", "")

        mnem_en = f"{strokes}-stroke JLPT N{lvl} kanji meaning '{en_str}'."
        if lesson_ref:
            mnem_en += f" ({lesson_ref})"
        mnem_bn = f"{strokes} স্ট্রোকের JLPT N{lvl} কাঞ্জি — অর্থ: {bn_str}।"

        buckets[lvl].append({
            "char": ch,
            "strokes": strokes,
            "grade": meta.get("grade") or 9,
            "freq": meta.get("freq") or 9999,
            "on": on_str,
            "kun": kun_str,
            "en": en_str,
            "bn": bn_str,
            "mnem_en": mnem_en,
            "mnem_bn": mnem_bn,
            "compounds": loc.get("compounds", ""),
        })

    for lvl in (4, 3, 2, 1):
        items = sorted(buckets[lvl], key=lambda x: (x["grade"], x["freq"], x["strokes"], ord(x["char"])))
        for idx, item in enumerate(items, 1):
            item["id"] = f"n{lvl}-k-{idx:04d}"
            item.pop("grade", None)
            item.pop("freq", None)
        out_path = os.path.join(OUT_DIR, f"n{lvl}.json")
        payload = {
            "version": "1.0.0",
            "level": f"N{lvl}",
            "license": LICENSE_STR,
            "total": len(items),
            "kanji": items,
        }
        with open(out_path, "w", encoding="utf-8") as f:
            json.dump(payload, f, ensure_ascii=False, separators=(",", ":"))
        print(f"Wrote {out_path}: {len(items)} kanji")


if __name__ == "__main__":
    main()
