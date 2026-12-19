#!/usr/bin/env python3
"""Add structured dialogue lines and illustration references to data/exams/ JSON sets."""
import glob
import json
import os
import re

ROLE_MAP = {
    "男": "male",
    "女": "female",
    "アナウンサー": "narrator",
    "先生": "narrator",
    "店員": "female",
    "客": "male",
}

def parse_lines(script):
    if not script:
        return []
    lines = []
    # Split on speaker tags like 男： or 女:
    parts = re.split(r"(男|女|アナウンサー|先生|店員|客)[：:]\s*", script)
    if len(parts) < 3:
        return [{"role": "narrator", "speaker": "", "text": script.strip()}]
    for i in range(1, len(parts) - 1, 2):
        spk = parts[i]
        txt = parts[i + 1].strip()
        if txt:
            lines.append({"role": ROLE_MAP.get(spk, "narrator"), "speaker": spk, "text": txt})
    return lines

def infer_illustration(q):
    blob = (q.get("prompt", "") + " " + q.get("script", "") + " " + " ".join(q.get("options", [])))
    if any(k in blob for k in ("かさ", "傘", "黒", "赤", "青", "白")):
        return {"kind": "umbrella", "caption_en": "Umbrella comparison reference", "caption_bn": "ছাতার তুলনা রেফারেন্স"}
    if any(k in blob for k in ("へや", "部屋", "201", "２０１", "地図", "ちず", "えき", "駅")):
        return {"kind": "map", "caption_en": "Location / room layout reference", "caption_bn": "স্থান বা কক্ষের বিন্যাস রেফারেন্স"}
    if any(k in blob for k in ("じ", "時", "ぷん", "分", "しんかんせん", "新幹線", "きっぷ", "切符")):
        return {"kind": "schedule", "caption_en": "Schedule / ticket reference", "caption_bn": "সময়সূচি বা টিকিট রেফারেন্স"}
    if q.get("section") == "listening":
        return {"kind": "dialogue", "caption_en": "Two-speaker listening scene", "caption_bn": "দুই বক্তার শ্রবণ দৃশ্য"}
    return None

def main():
    updated = 0
    for path in sorted(glob.glob("data/exams/*/set-*.json")):
        doc = json.load(open(path, encoding="utf-8"))
        changed = False
        for q in doc.get("questions", []):
            lines = parse_lines(q.get("script", ""))
            if lines != q.get("lines"):
                q["lines"] = lines
                changed = True
            ill = infer_illustration(q)
            if ill and q.get("illustration") != ill:
                q["illustration"] = ill
                changed = True
        if changed:
            with open(path, "w", encoding="utf-8") as f:
                json.dump(doc, f, ensure_ascii=False, separators=(",", ":"))
            updated += 1
    print(f"Patched {updated} exam set JSON files with lines[] and illustration refs.")

if __name__ == "__main__":
    main()
