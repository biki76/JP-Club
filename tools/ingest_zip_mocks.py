#!/usr/bin/env python3
"""Ingest N5 (20 sets) and N4 (15 sets) zips into data/exams/ and 1 mock/level in data/tracks/."""
import glob
import json
import os
import re
import subprocess
import zipfile

ZIP_SEARCH_DIRS = [
    "/storage/emulated/0/Android/media/com.termux",
    "/storage/emulated/0/Android/media/com.termux.api",
    os.path.expanduser("~/storage/shared/Android/media/com.termux"),
    os.path.expanduser("~/storage/shared/Download"),
    os.path.expanduser("~/Downloads"),
    os.path.expanduser("~/JP-Club"),
    ".",
]
EXTRACT_ROOT = "_zip_src"
OUT_EXAMS = "data/exams"
OUT_TRACKS = "data/tracks"
MOD_DIR = os.path.join(OUT_TRACKS, "modules")

LEVEL_META = {
    "N5": {"minutes": 90, "passTotalPct": 45, "passSectionPct": 32},
    "N4": {"minutes": 115, "passTotalPct": 50, "passSectionPct": 32},
    "N3": {"minutes": 140, "passTotalPct": 53, "passSectionPct": 32},
    "N2": {"minutes": 155, "passTotalPct": 50, "passSectionPct": 32},
    "N1": {"minutes": 170, "passTotalPct": 56, "passSectionPct": 32},
}


def find_zips():
    found, seen = [], set()
    expanded = []
    for b in ZIP_SEARCH_DIRS:
        expanded.extend(glob.glob(b + "*") if "*" not in b else glob.glob(b))
    for base in expanded:
        if not os.path.isdir(base):
            continue
        for pat in ("JLPT_N5_COMPLETE*.zip", "JLPT_N4_CHUNK*.zip"):
            for p in glob.glob(os.path.join(base, pat)):
                rp = os.path.realpath(p)
                if rp not in seen:
                    seen.add(rp)
                    found.append(p)
    return sorted(found)


def extract_pdf_text(pdf_path):
    if not os.path.isfile(pdf_path):
        return ""
    for cmd in (["pdftotext", pdf_path, "-"],):
        try:
            out = subprocess.check_output(cmd, stderr=subprocess.DEVNULL)
            txt = out.decode("utf-8", errors="ignore").strip()
            if txt:
                return txt
        except Exception:
            pass
    try:
        from pypdf import PdfReader
        reader = PdfReader(pdf_path)
        return "\n".join((p.extract_text() or "") for p in reader.pages).strip()
    except Exception:
        return ""


def parse_listening_draft(draft_txt):
    """Parse Q1 [Mondai ...] blocks from LISTENING_DRAFT.txt into per-question items."""
    if not draft_txt:
        return []
    blocks = re.split(r"(?m)^Q(\d+)\s*\[([^\]]*)\]\s*$", draft_txt)
    items = []
    for i in range(1, len(blocks) - 1, 3):
        qnum = int(blocks[i])
        mondai = blocks[i + 1].strip()
        body = blocks[i + 2]

        pm = re.search(r"(?m)^Prompt:\s*(.+)$", body)
        prompt = pm.group(1).strip() if pm else f"Listening Q{qnum}"

        sm = re.search(r"(?ms)^Script:\s*(.*?)(?=^Options:\s*$|^Answer:|\Z)", body)
        script = re.sub(r"\s+", " ", sm.group(1)).strip() if sm else ""

        om = re.search(r"(?ms)^Options:\s*(.*?)(?=^Answer:|\Z)", body)
        opts = []
        if om:
            for line in om.group(1).splitlines():
                m = re.match(r"^\s*[1-4A-D][\.．\)]\s*(.+)$", line.strip())
                if m:
                    opts.append(m.group(1).strip())
        if len(opts) < 4:
            continue

        am = re.search(r"(?m)^Answer:\s*([1-4A-D])\b", body)
        ans_idx = 0
        if am:
            tok = am.group(1).upper()
            ans_idx = int(tok) - 1 if tok in "1234" else "ABCD".find(tok)

        em = re.search(r"(?m)^Explanation(?:\s*\([^)]*\))?:\s*(.+)$", body)
        exp = em.group(1).strip() if em else ""

        items.append({
            "num": qnum,
            "section": "listening",
            "prompt": f"[{mondai}] {prompt}" if mondai else prompt,
            "script": script,
            "options": opts[:4],
            "answer": max(0, min(3, ans_idx)),
            "explanation": exp,
        })
    return items


def parse_exam_sections(exam_txt, ans_txt):
    """Parse vocab/grammar/reading questions from Examination.pdf text."""
    if not exam_txt:
        return []
    ans_map = {}
    for m in re.finditer(r"(?:問題|Q)\s*(\d+)\s*[:：\-–]?\s*(?:正解)?\s*([A-Da-d1-4])", ans_txt or ""):
        tok = m.group(2).upper()
        idx = "ABCD".find(tok) if tok in "ABCD" else int(tok) - 1
        if 0 <= idx < 4:
            ans_map[int(m.group(1))] = idx

    section = "vocab"
    questions = []
    q_pat = re.compile(r"(?m)^(?:#+\s*)?(?:問題|問)\s*(\d+)\b")
    matches = list(q_pat.finditer(exam_txt))
    for i, m in enumerate(matches):
        qnum = int(m.group(1))
        prefix = exam_txt[max(0, m.start() - 160):m.start()]
        if "聴解" in prefix:
            continue
        if "読解" in prefix:
            section = "reading"
        elif "文法" in prefix:
            section = "grammar"
        elif "語彙" in prefix:
            section = "vocab"

        end = matches[i + 1].start() if i + 1 < len(matches) else len(exam_txt)
        body = exam_txt[m.end():end].strip()
        opts = [
            om.group(1).strip()
            for om in re.finditer(r"(?:^|[\s\n])[A-D1-4][\.．\)]\s*([^\n]+)", body)
        ]
        if len(opts) < 4:
            continue
        prompt = re.split(r"(?:^|[\s\n])[A-D1-4][\.．\)]\s*", body, maxsplit=1)[0].strip()
        questions.append({
            "num": qnum,
            "section": section,
            "prompt": prompt,
            "script": "",
            "options": opts[:4],
            "answer": ans_map.get(qnum, 0),
            "explanation": "",
        })
    return questions


def discover_unique_sets():
    """Deduplicate by (level, SET_XX), preferring non-'(1)' paths."""
    found = {"N5": {}, "N4": {}}
    for root, dirs, _ in os.walk(EXTRACT_ROOT):
        for d in sorted(dirs):
            m = re.match(r"^SET_(\d+)$", d, re.I)
            if not m:
                continue
            code = f"SET_{int(m.group(1)):02d}"
            full = os.path.join(root, d)
            upper = full.upper()
            level = "N5" if "N5" in upper else ("N4" if "N4" in upper else "")
            if not level:
                continue
            score = (1 if "(1)" not in full else 0, len(full))
            prev = found[level].get(code)
            if prev is None or score > prev[0]:
                found[level][code] = (score, full)
    return {
        lv: [found[lv][k][1] for k in sorted(found[lv].keys())]
        for lv in ("N5", "N4")
    }


def ingest_level(level, set_dirs):
    out_dir = os.path.join(OUT_EXAMS, level.lower())
    os.makedirs(out_dir, exist_ok=True)
    index_sets, docs = [], []

    for idx, sdir in enumerate(set_dirs, 1):
        set_code = f"SET_{idx:02d}"
        draft_path = os.path.join(sdir, "LISTENING_DRAFT.txt")
        draft_txt = open(draft_path, encoding="utf-8", errors="ignore").read() if os.path.isfile(draft_path) else ""
        listening_qs = parse_listening_draft(draft_txt)

        exam_txt = extract_pdf_text(os.path.join(sdir, "Examination.pdf"))
        ans_txt = extract_pdf_text(os.path.join(sdir, "Answer_Key.pdf"))
        written_qs = parse_exam_sections(exam_txt, ans_txt)

        questions = written_qs + listening_qs
        if not questions:
            continue

        fname = f"set-{idx:02d}.json"
        doc = {
            "id": f"{level.lower()}-set-{idx:02d}",
            "level": level,
            "set": set_code,
            "label_en": f"JLPT {level} Mock · {set_code.replace('_', ' ')}",
            "label_bn": f"JLPT {level} মক · সেট {idx:02d}",
            "minutes": LEVEL_META[level]["minutes"],
            "passTotalPct": LEVEL_META[level]["passTotalPct"],
            "passSectionPct": LEVEL_META[level]["passSectionPct"],
            "questions": questions,
        }
        with open(os.path.join(out_dir, fname), "w", encoding="utf-8") as f:
            json.dump(doc, f, ensure_ascii=False, separators=(",", ":"))
        docs.append(doc)
        index_sets.append({
            "id": doc["id"],
            "set": set_code,
            "label_en": doc["label_en"],
            "label_bn": doc["label_bn"],
            "minutes": doc["minutes"],
            "questionCount": len(questions),
            "file": f"{level.lower()}/{fname}",
        })

    idx_file = f"{level.lower()}-index.json"
    with open(os.path.join(OUT_EXAMS, idx_file), "w", encoding="utf-8") as f:
        json.dump({"level": level, "meta": LEVEL_META[level], "sets": index_sets}, f, ensure_ascii=False, indent=2)
    return index_sets, docs


def main():
    for zp in find_zips():
        target = os.path.join(EXTRACT_ROOT, os.path.splitext(os.path.basename(zp))[0])
        os.makedirs(target, exist_ok=True)
        with zipfile.ZipFile(zp, "r") as zf:
            zf.extractall(target)

    grouped = discover_unique_sets()
    print(f"Unique sets: N5={len(grouped['N5'])}, N4={len(grouped['N4'])}")

    manifest_path = os.path.join(OUT_EXAMS, "manifest.json")
    manifest = json.load(open(manifest_path, encoding="utf-8")) if os.path.isfile(manifest_path) else {"version": "1.0.0", "levels": {}}
    first_docs = {}

    for lv in ("N5", "N4"):
        sets, docs = ingest_level(lv, grouped[lv])
        manifest["levels"][lv] = {"indexFile": f"{lv.lower()}-index.json", "setCount": len(sets), "meta": LEVEL_META[lv]}
        if docs:
            first_docs[lv] = docs[0]
        print(f"{lv}: ingested {len(sets)} sets")

    with open(manifest_path, "w", encoding="utf-8") as f:
        json.dump(manifest, f, ensure_ascii=False, indent=2)

    # Populate 1 mock test per level in Skill Tracks
    tracks_idx_path = os.path.join(OUT_TRACKS, "index.json")
    tracks_doc = json.load(open(tracks_idx_path, encoding="utf-8")) if os.path.isfile(tracks_idx_path) else {"version": "1.0.0", "tracks": []}
    tracks = [t for t in tracks_doc.get("tracks", []) if t.get("skill") != "mock"]

    for lv in ("N5", "N4", "N3", "N2", "N1"):
        mod_name = f"{lv.lower()}-mock.json"
        mod_path = os.path.join(MOD_DIR, mod_name)
        ex_path = os.path.join(OUT_EXAMS, lv.lower(), "set-01.json")
        src = first_docs.get(lv) or (json.load(open(ex_path, encoding="utf-8")) if os.path.isfile(ex_path) else None)
        qs = src.get("questions", []) if src else []
        mock_doc = {
            "id": f"track-{lv.lower()}-mock",
            "level": lv,
            "skill": "mock",
            "title_en": f"{lv} Full Mock Test (Set 01)",
            "title_bn": f"{lv} সম্পূর্ণ মক টেস্ট (সেট ০১)",
            "minutes": LEVEL_META[lv]["minutes"],
            "passTotalPct": LEVEL_META[lv]["passTotalPct"],
            "passSectionPct": LEVEL_META[lv]["passSectionPct"],
            "questions": qs,
        }
        with open(mod_path, "w", encoding="utf-8") as f:
            json.dump(mock_doc, f, ensure_ascii=False, separators=(",", ":"))
        tracks.append({
            "id": mock_doc["id"],
            "level": lv,
            "skill": "mock",
            "skill_en": "Mock Test",
            "skill_bn": "মক টেস্ট",
            "title_en": mock_doc["title_en"],
            "title_bn": mock_doc["title_bn"],
            "questionCount": len(qs),
            "file": f"modules/{mod_name}",
        })

    tracks_doc["tracks"] = tracks
    with open(tracks_idx_path, "w", encoding="utf-8") as f:
        json.dump(tracks_doc, f, ensure_ascii=False, indent=2)


if __name__ == "__main__":
    main()
