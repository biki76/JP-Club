#!/usr/bin/env python3
"""Build modular N5-N1 Skill Track JSONs from existing data/ packs + original drills."""
import hashlib
import json
import os
import random

OUT_ROOT = "data/tracks"
MOD_DIR = os.path.join(OUT_ROOT, "modules")


def make_mcq(num, section, prompt, script, correct, distractors, explanation, rng):
    opts = [correct] + [d for d in distractors if d != correct][:3]
    while len(opts) < 4:
        opts.append(f"選択{len(opts)+1}")
    pairs = [(o, i == 0) for i, o in enumerate(opts)]
    rng.shuffle(pairs)
    ans = next(i for i, p in enumerate(pairs) if p[1])
    return {
        "num": num,
        "section": section,
        "prompt": prompt,
        "script": script,
        "options": [p[0] for p in pairs],
        "answer": ans,
        "explanation": explanation,
    }


def load_json_safe(path, default):
    if not os.path.isfile(path):
        return default
    with open(path, "r", encoding="utf-8") as f:
        return json.load(f)


def build_vocab_tracks(vocab_items):
    by_level = {"N5": [], "N4": [], "N3": [], "N2": [], "N1": []}
    for it in vocab_items:
        lv = (it.get("level") or "N3").upper()
        if lv in by_level:
            by_level[lv].append(it)

    # Seed original N5/N4/N2/N1 starters if sparse
    seeds = {
        "N5": [
            {"kanji": "学校", "furigana": "がっこう", "english_meaning": "school", "bengali_meaning": "স্কুল"},
            {"kanji": "駅", "furigana": "えき", "english_meaning": "station", "bengali_meaning": "স্টেশন"},
            {"kanji": "水", "furigana": "みず", "english_meaning": "water", "bengali_meaning": "পানি"},
            {"kanji": "先生", "furigana": "せんせい", "english_meaning": "teacher", "bengali_meaning": "শিক্ষক"},
            {"kanji": "毎日", "furigana": "まいにち", "english_meaning": "every day", "bengali_meaning": "প্রতিদিন"},
            {"kanji": "食べる", "furigana": "たべる", "english_meaning": "to eat", "bengali_meaning": "খাওয়া"},
        ],
        "N4": [
            {"kanji": "経験", "furigana": "けいけん", "english_meaning": "experience", "bengali_meaning": "অভিজ্ঞতা"},
            {"kanji": "準備", "furigana": "じゅんび", "english_meaning": "preparation", "bengali_meaning": "প্রস্তুতি"},
            {"kanji": "連絡", "furigana": "れんらく", "english_meaning": "contact", "bengali_meaning": "যোগাযোগ"},
            {"kanji": "習慣", "furigana": "しゅうかん", "english_meaning": "habit", "bengali_meaning": "অভ্যাস"},
            {"kanji": "必要", "furigana": "ひつよう", "english_meaning": "necessary", "bengali_meaning": "প্রয়োজনীয়"},
            {"kanji": "案内", "furigana": "あんない", "english_meaning": "guidance", "bengali_meaning": "নির্দেশনা"},
        ],
        "N2": [
            {"kanji": "影響", "furigana": "えいきょう", "english_meaning": "influence", "bengali_meaning": "প্রভাব"},
            {"kanji": "解決", "furigana": "かいけつ", "english_meaning": "resolution", "bengali_meaning": "সমাধান"},
            {"kanji": "維持", "furigana": "いじ", "english_meaning": "maintenance", "bengali_meaning": "রক্ষণাবেক্ষণ"},
            {"kanji": "現象", "furigana": "げんしょう", "english_meaning": "phenomenon", "bengali_meaning": "ঘটনা/প্রপঞ্চ"},
            {"kanji": "傾向", "furigana": "けいこう", "english_meaning": "tendency", "bengali_meaning": "প্রবণতা"},
            {"kanji": "確保", "furigana": "かくほ", "english_meaning": "securing", "bengali_meaning": "নিশ্চিতকরণ"},
        ],
        "N1": [
            {"kanji": "妥当", "furigana": "だとう", "english_meaning": "valid / appropriate", "bengali_meaning": "যথার্থ / যুক্তিসংগত"},
            {"kanji": "喚起", "furigana": "かんき", "english_meaning": "arousal / awakening", "bengali_meaning": "জাগ্রতকরণ"},
            {"kanji": "網羅", "furigana": "もうら", "english_meaning": "comprehensive coverage", "bengali_meaning": "বিস্তৃত অন্তর্ভুক্তি"},
            {"kanji": "看過", "furigana": "かんか", "english_meaning": "oversight", "bengali_meaning": "উপেক্ষা"},
            {"kanji": "漸次", "furigana": "ぜんじ", "english_meaning": "gradually", "bengali_meaning": "ক্রমান্বয়ে"},
            {"kanji": "起因", "furigana": "きいん", "english_meaning": "origin / cause", "bengali_meaning": "মূল কারণ"},
        ],
    }

    tracks = []
    for lv in ("N5", "N4", "N3", "N2", "N1"):
        pool = by_level[lv] if len(by_level[lv]) >= 6 else (by_level[lv] + seeds.get(lv, []))
        sample = pool[:12]
        rng = random.Random(int(hashlib.md5(f"vocab-{lv}".encode()).hexdigest()[:8], 16))
        all_meanings = [x.get("english_meaning") or x.get("bengali_meaning") or "term" for x in pool]
        questions = []
        for idx, item in enumerate(sample, 1):
            jp = item.get("kanji") or item.get("furigana") or "語"
            furi = item.get("furigana") or jp
            en = item.get("english_meaning") or ""
            bn = item.get("bengali_meaning") or ""
            correct = f"{bn} / {en}".strip(" /")
            dists = [f"{x.get('bengali_meaning','')} / {x.get('english_meaning','')}".strip(" /") for x in sample if x is not item]
            questions.append(make_mcq(
                idx, "vocab",
                f"{jp}（{furi}）の意味はどれですか。",
                "", correct, dists,
                f"{jp} ({furi}) = {bn} ({en})", rng
            ))
        tid = f"track-{lv.lower()}-vocab"
        fname = f"{lv.lower()}-vocab.json"
        doc = {
            "id": tid, "level": lv, "skill": "vocab",
            "title_en": f"{lv} Core Vocabulary Drill",
            "title_bn": f"{lv} মূল শব্দভান্ডার অনুশীলন",
            "minutes": 15, "passTotalPct": 60, "passSectionPct": 50,
            "questions": questions,
        }
        with open(os.path.join(MOD_DIR, fname), "w", encoding="utf-8") as f:
            json.dump(doc, f, ensure_ascii=False, separators=(",", ":"))
        tracks.append({
            "id": tid, "level": lv, "skill": "vocab",
            "skill_en": "Vocabulary", "skill_bn": "শব্দভান্ডার",
            "title_en": doc["title_en"], "title_bn": doc["title_bn"],
            "questionCount": len(questions), "file": f"modules/{fname}",
        })
    return tracks


def build_grammar_tracks(grammar_items):
    by_level = {"N5": [], "N4": [], "N3": [], "N2": [], "N1": []}
    for it in grammar_items:
        lv = (it.get("level") or "N3").upper()
        if lv in by_level:
            by_level[lv].append(it)

    fallback = {
        "N5": [("〜てもいいですか", "may I", "অনুমতি চাওয়া"), ("〜ないでください", "please do not", "না করার অনুরোধ")],
        "N4": [("〜ようになる", "become able to", "সক্ষম হওয়া"), ("〜ておく", "do in advance", "আগেই করে রাখা")],
        "N2": [("〜わけではない", "not necessarily", "তার মানে এই নয়"), ("〜ざるを得ない", "cannot help but", "বাধ্য হওয়া")],
        "N1": [("〜にひきかえ", "in contrast to", "বিপরীতে"), ("〜をもって", "by means of / as of", "মাধ্যমে / অনুসারে")],
    }

    tracks = []
    for lv in ("N5", "N4", "N3", "N2", "N1"):
        pool = by_level[lv] if by_level[lv] else [
            {"pattern": p, "meaning_en": e, "meaning_bn": b} for p, e, b in fallback.get(lv, [])
        ]
        sample = pool[:10]
        rng = random.Random(int(hashlib.md5(f"gram-{lv}".encode()).hexdigest()[:8], 16))
        questions = []
        for idx, item in enumerate(sample, 1):
            pat = item.get("pattern") or "〜"
            en = item.get("meaning_en") or ""
            bn = item.get("meaning_bn") or ""
            correct = f"{bn} / {en}".strip(" /")
            dists = [f"{x.get('meaning_bn','')} / {x.get('meaning_en','')}".strip(" /") for x in sample if x is not item]
            questions.append(make_mcq(
                idx, "grammar",
                f"文型「{pat}」の使い方に最も近いものはどれですか。",
                "", correct, dists,
                f"{pat}: {bn} ({en})", rng
            ))
        tid = f"track-{lv.lower()}-grammar"
        fname = f"{lv.lower()}-grammar.json"
        doc = {
            "id": tid, "level": lv, "skill": "grammar",
            "title_en": f"{lv} Grammar Pattern Drill",
            "title_bn": f"{lv} ব্যাকরণ অনুশীলন",
            "minutes": 15, "passTotalPct": 60, "passSectionPct": 50,
            "questions": questions,
        }
        with open(os.path.join(MOD_DIR, fname), "w", encoding="utf-8") as f:
            json.dump(doc, f, ensure_ascii=False, separators=(",", ":"))
        tracks.append({
            "id": tid, "level": lv, "skill": "grammar",
            "skill_en": "Grammar", "skill_bn": "ব্যাকরণ",
            "title_en": doc["title_en"], "title_bn": doc["title_bn"],
            "questionCount": len(questions), "file": f"modules/{fname}",
        })
    return tracks


def build_reading_tracks(inter_readings, adv_readings):
    tracks = []
    configs = [
        ("N5", "Starter Passage Check", "প্রাথমিক অনুচ্ছেদ যাচাই",
         [{"title": "朝の挨拶", "text_jp": "毎朝六時に起きて、日本語を勉強します。", "text_bn": "প্রতিদিন সকাল ৬টায় উঠে জাপানি পড়ি।"}]),
        ("N4", "Everyday Notice Check", "দৈনন্দিন বিজ্ঞপ্তি যাচাই",
         [{"title": "電車の連絡", "text_jp": "雨のため、電車が十分おくれます。", "text_bn": "বৃষ্টির কারণে ট্রেন ১০ মিনিট দেরিতে চলছে।"}]),
        ("N3", "Intermediate Reading (Temabetsu)", "ইন্টারমিডিয়েট পাঠ (টেমাবেৎসু)", inter_readings[:6]),
        ("N2", "Upper-Intermediate Reading", "উচ্চ-ইন্টারমিডিয়েট পাঠ", adv_readings[:4] or inter_readings[:4]),
        ("N1", "Advanced Essay Check", "উন্নত প্রবন্ধ যাচাই", adv_readings[:6] or inter_readings[:6]),
    ]
    for lv, title_en, title_bn, items in configs:
        rng = random.Random(int(hashlib.md5(f"read-{lv}".encode()).hexdigest()[:8], 16))
        questions = []
        for idx, it in enumerate(items, 1):
            tjp = it.get("text_jp") or ""
            tbn = it.get("text_bn") or it.get("text_en") or ""
            correct = tbn[:70] if tbn else "অনুচ্ছেদের মূল ভাব"
            dists = [
                "অনুচ্ছেদে কোনো তথ্য নেই।",
                "সব পরিকল্পনা বাতিল করা হয়েছে।",
                "এটি শুধু একটি সংখ্যার তালিকা।",
            ]
            questions.append(make_mcq(
                idx, "reading",
                f"【{it.get('title', lv)}】\n{tjp}\n\nこの文章の意味として正しいものはどれですか。",
                "", correct, dists,
                tbn, rng
            ))
        tid = f"track-{lv.lower()}-reading"
        fname = f"{lv.lower()}-reading.json"
        doc = {
            "id": tid, "level": lv, "skill": "reading",
            "title_en": title_en, "title_bn": title_bn,
            "minutes": 20, "passTotalPct": 60, "passSectionPct": 50,
            "questions": questions,
        }
        with open(os.path.join(MOD_DIR, fname), "w", encoding="utf-8") as f:
            json.dump(doc, f, ensure_ascii=False, separators=(",", ":"))
        tracks.append({
            "id": tid, "level": lv, "skill": "reading",
            "skill_en": "Reading", "skill_bn": "পাঠবোধ",
            "title_en": title_en, "title_bn": title_bn,
            "questionCount": len(questions), "file": f"modules/{fname}",
        })
    return tracks


def main():
    os.makedirs(MOD_DIR, exist_ok=True)
    vocab = load_json_safe("data/mimikara/vocabulary.json", [])
    grammar = load_json_safe("data/shin-kanzen/grammar.json", [])
    inter_r = load_json_safe("data/temabetsu/intermediate-readings.json", [])
    adv_r = load_json_safe("data/temabetsu/advanced-readings.json", [])

    tracks = []
    tracks.extend(build_vocab_tracks(vocab if isinstance(vocab, list) else []))
    tracks.extend(build_grammar_tracks(grammar if isinstance(grammar, list) else []))
    tracks.extend(build_reading_tracks(
        inter_r if isinstance(inter_r, list) else [],
        adv_r if isinstance(adv_r, list) else [],
    ))

    with open(os.path.join(OUT_ROOT, "index.json"), "w", encoding="utf-8") as f:
        json.dump({"version": "1.0.0", "tracks": tracks}, f, ensure_ascii=False, indent=2)

    print(f"Built data/tracks/: {len(tracks)} modular N5-N1 skill tracks.")


if __name__ == "__main__":
    main()
