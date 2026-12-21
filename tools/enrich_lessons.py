#!/usr/bin/env python3
"""Enrich data/lessons/minna-001..050 with honsatsu-audio.json and culture/roleplay/test JSONs."""
import json
import os

LESSONS_DIR = "data/lessons"


def load_json(path, default):
    if not os.path.isfile(path):
        return default
    try:
        with open(path, "r", encoding="utf-8") as f:
            return json.load(f)
    except Exception:
        return default


def main():
    audio_path = os.path.join(LESSONS_DIR, "honsatsu-audio.json")
    audio_map = load_json(audio_path, {})
    if not isinstance(audio_map, dict):
        audio_map = {}

    enriched = 0
    audio_added = 0

    for n in range(1, 51):
        lid = f"minna-{n:03d}"
        ldir = os.path.join(LESSONS_DIR, lid)
        if not os.path.isdir(ldir):
            continue

        if lid not in audio_map:
            audio_map[lid] = {
                "lesson": lid,
                "mode": "tts_fallback",
                "tracks": [],
            }
            audio_added += 1

        vocab = load_json(os.path.join(ldir, "vocabulary.json"), [])
        grammar = load_json(os.path.join(ldir, "grammar.json"), [])
        first_pat = grammar[0].get("pattern", "") if isinstance(grammar, list) and grammar else ""
        first_v = vocab[0] if isinstance(vocab, list) and vocab else {}
        v_jp = first_v.get("kanji") or first_v.get("furigana") or "日本語"
        v_bn = first_v.get("bengali_meaning") or "মৌলিক শব্দ"

        culture_path = os.path.join(ldir, "culture.json")
        if not os.path.isfile(culture_path):
            doc = {
                "id": f"{lid}-culture",
                "lesson": lid,
                "title_en": f"Cultural Note · Lesson {n}",
                "title_bn": f"সংস্কৃতি নোট · পাঠ {n}",
                "body_en": f"Original JP-Club note on polite framing and {first_pat or 'everyday expressions'} in Lesson {n}.",
                "body_bn": f"পাঠ {n}-এ ভদ্রতা ও {first_pat or 'দৈনন্দিন অভিব্যক্তি'} ব্যবহারের মৌলিক JP-Club নোট।",
            }
            with open(culture_path, "w", encoding="utf-8") as f:
                json.dump(doc, f, ensure_ascii=False, indent=2)
            enriched += 1

        roleplay_path = os.path.join(ldir, "roleplay.json")
        if not os.path.isfile(roleplay_path):
            doc = {
                "id": f"{lid}-roleplay",
                "lesson": lid,
                "title_en": f"Guided Role-Play · Lesson {n}",
                "title_bn": f"রোল-প্লে অনুশীলন · পাঠ {n}",
                "turns": [
                    {
                        "role": "A",
                        "ja": f"{v_jp}をつかって れんしゅうしましょう。",
                        "en": f"Let's practice using {v_jp}.",
                        "bn": f"{v_jp} ব্যবহার করে অনুশীলন করি।",
                    },
                    {
                        "role": "B",
                        "ja": "はい、わかりました。",
                        "en": "Yes, understood.",
                        "bn": "হ্যাঁ, বুঝতে পেরেছি।",
                    },
                ],
            }
            with open(roleplay_path, "w", encoding="utf-8") as f:
                json.dump(doc, f, ensure_ascii=False, indent=2)
            enriched += 1

        test_path = os.path.join(ldir, "test.json")
        if not os.path.isfile(test_path):
            distractors = [
                (g.get("pattern") or "〜です")
                for g in (grammar[1:4] if isinstance(grammar, list) else [])
                if g.get("pattern")
            ]
            correct = first_pat or f"{v_jp} ({v_bn})"
            opts = [correct]
            for d in distractors:
                if d not in opts and len(opts) < 4:
                    opts.append(d)
            while len(opts) < 4:
                opts.append(f"選択{len(opts)+1}")
            doc = {
                "id": f"{lid}-test",
                "lesson": lid,
                "title_en": f"Lesson {n} Quick Check",
                "title_bn": f"পাঠ {n} যাচাই কুইজ",
                "questions": [
                    {
                        "num": 1,
                        "prompt_en": f"Which pattern or term belongs to Lesson {n}?",
                        "prompt_bn": f"পাঠ {n}-এর সাথে কোন কাঠামো বা শব্দটি সম্পর্কিত?",
                        "options": opts,
                        "answer": 0,
                        "explanation_bn": f"সঠিক উত্তর: {correct}",
                    }
                ],
            }
            with open(test_path, "w", encoding="utf-8") as f:
                json.dump(doc, f, ensure_ascii=False, indent=2)
            enriched += 1

    with open(audio_path, "w", encoding="utf-8") as f:
        json.dump(audio_map, f, ensure_ascii=False, indent=2)

    print(f"Enriched {enriched} lesson files; added {audio_added} honsatsu-audio entries.")


if __name__ == "__main__":
    main()
