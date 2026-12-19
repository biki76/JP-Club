#!/usr/bin/env python3
"""
Batch-generate studio-quality Japanese multi-speaker MP3s for JP-Club
using Qwen3-TTS (Apache-2.0) or HayaKoe (CPU ONNX), with optional
OpenAI Whisper (faster-whisper) pronunciation verification.

Usage (on Google Colab T4 or PC with GPU):
  pip install -U qwen-tts soundfile pydub faster-whisper
  python3 tools/generate_studio_audio.py --engine qwen3 --verify-whisper

Usage (lightweight CPU prototype):
  pip install -U hayakoe soundfile pydub
  python3 tools/generate_studio_audio.py --engine hayakoe
"""
import argparse
import glob
import json
import os
import re
import subprocess
from difflib import SequenceMatcher

# Distinct male/female voice assignments per role
QWEN3_VOICES = {
    "A": {"speaker": "Ono_Anna", "instruct": "Warm, clear, natural Japanese speaker at conversational pace."},
    "B": {"speaker": "Ryan", "instruct": "Calm, polite, natural male Japanese speaker with clear articulation."},
    "male": {"speaker": "Ryan", "instruct": "Natural adult male Japanese voice, clear studio diction."},
    "female": {"speaker": "Ono_Anna", "instruct": "Natural adult female Japanese voice, clear studio diction."},
    "narrator": {"speaker": "Vivian", "instruct": "Clear, neutral Japanese exam narrator voice."},
}

HAYAKOE_VOICES = {
    "A": "jvnv-F1-jp",
    "B": "jvnv-M1-jp",
    "female": "jvnv-F2-jp",
    "male": "jvnv-M2-jp",
    "narrator": "jvnv-F1-jp",
}


def normalize_jp(text):
    return re.sub(r"[\s。、！？「」『』（）(),.!?\-・]", "", text or "")


def wav_to_mp3(wav_path, mp3_path):
    cmd = ["ffmpeg", "-y", "-i", wav_path, "-codec:a", "libmp3lame", "-b:a", "64k", "-ar", "24000", mp3_path]
    subprocess.run(cmd, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, check=True)
    os.remove(wav_path)


class StudioEngine:
    def __init__(self, engine_name, verify_whisper=False):
        self.engine_name = engine_name
        self.whisper = None
        if engine_name == "qwen3":
            import torch
            from qwen_tts import Qwen3TTSModel
            device = "cuda:0" if torch.cuda.is_available() else "cpu"
            dtype = torch.bfloat16 if device.startswith("cuda") else torch.float32
            self.model = Qwen3TTSModel.from_pretrained(
                "Qwen/Qwen3-TTS-12Hz-1.7B-CustomVoice",
                device_map=device,
                dtype=dtype,
            )
        elif engine_name == "hayakoe":
            import hayakoe
            self.hayakoe = hayakoe
        else:
            raise ValueError(f"Unsupported engine: {engine_name}")

        if verify_whisper:
            from faster_whisper import WhisperModel
            self.whisper = WhisperModel("small", compute_type="int8")

    def synthesize(self, text, role, out_mp3):
        import soundfile as sf
        tmp_wav = out_mp3 + ".tmp.wav"
        attempts = 2 if self.whisper else 1

        for attempt in range(attempts):
            if self.engine_name == "qwen3":
                cfg = QWEN3_VOICES.get(role, QWEN3_VOICES["narrator"])
                wavs, sr = self.model.generate_custom_voice(
                    text=text,
                    language="Japanese",
                    speaker=cfg["speaker"],
                    instruct=cfg["instruct"],
                )
                sf.write(tmp_wav, wavs[0], sr)
            else:
                spk = HAYAKOE_VOICES.get(role, "jvnv-F1-jp")
                sr, audio = self.hayakoe.tts(text, model=spk)
                sf.write(tmp_wav, audio, sr)

            if self.whisper:
                segs, _ = self.whisper.transcribe(tmp_wav, language="ja")
                heard = "".join(s.text for s in segs)
                ratio = SequenceMatcher(None, normalize_jp(text), normalize_jp(heard)).ratio()
                if ratio >= 0.72 or attempt == attempts - 1:
                    if ratio < 0.72:
                        print(f"  [WARN low Whisper match {ratio:.2f}] expected={text} | heard={heard}")
                    break
            else:
                break

        wav_to_mp3(tmp_wav, out_mp3)


def process_shadowing(engine):
    for path in sorted(glob.glob("data/shadowing/*.json")):
        doc = json.load(open(path, encoding="utf-8"))
        changed = False
        for dlg in doc.get("dialogues", []):
            did = dlg["id"]
            for i, ln in enumerate(dlg.get("lines", []), 1):
                rel = f"assets/audio/shadowing/{did}-L{i:02d}.mp3"
                if not os.path.isfile(rel):
                    print("Generating", rel)
                    engine.synthesize(ln["ja"], ln.get("role", "A"), rel)
                if ln.get("audio") != rel:
                    ln["audio"] = rel
                    changed = True
        if changed:
            with open(path, "w", encoding="utf-8") as f:
                json.dump(doc, f, ensure_ascii=False, indent=2)
            print("Updated audio paths in", path)


def process_exams(engine, limit_sets=2):
    for lv in ("n5", "n4"):
        files = sorted(glob.glob(f"data/exams/{lv}/set-*.json"))[:limit_sets]
        for path in files:
            doc = json.load(open(path, encoding="utf-8"))
            sid = doc["id"]
            changed = False
            for q in doc.get("questions", []):
                if q.get("section") != "listening":
                    continue
                for i, ln in enumerate(q.get("lines", []), 1):
                    rel = f"assets/audio/exams/{sid}-q{q['num']}-L{i:02d}.mp3"
                    if not os.path.isfile(rel) and ln.get("text"):
                        print("Generating", rel)
                        engine.synthesize(ln["text"], ln.get("role", "narrator"), rel)
                    if ln.get("audio") != rel:
                        ln["audio"] = rel
                        changed = True
            if changed:
                with open(path, "w", encoding="utf-8") as f:
                    json.dump(doc, f, ensure_ascii=False, separators=(",", ":"))
                print("Updated exam audio paths in", path)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--engine", choices=["qwen3", "hayakoe"], default="qwen3")
    ap.add_argument("--verify-whisper", action="store_true")
    ap.add_argument("--exam-sets", type=int, default=2, help="Exam sets per level to render")
    args = ap.parse_args()

    eng = StudioEngine(args.engine, verify_whisper=args.verify_whisper)
    process_shadowing(eng)
    process_exams(eng, limit_sets=args.exam_sets)


if __name__ == "__main__":
    main()
