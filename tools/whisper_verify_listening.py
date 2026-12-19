#!/usr/bin/env python3
"""Optional offline Whisper check for listening audio files in JLPT_MASTER_QUESTION_BANK."""
import glob
import os
import shutil
import subprocess
import sys

def main():
    whisper_bin = shutil.which("whisper")
    if not whisper_bin:
        print("OpenAI Whisper CLI not installed in Termux (optional: pip install openai-whisper or use whisper.cpp).")
        print("Simulator still runs multi-voice Web Speech API playback from parsed lines[].")
        return 0
    wavs = sorted(glob.glob("JLPT_MASTER_QUESTION_BANK/**/Audio/*.*", recursive=True))
    if not wavs:
        print("No local listening audio files found under JLPT_MASTER_QUESTION_BANK/**/Audio/.")
        return 0
    out_dir = "_whisper_out"
    os.makedirs(out_dir, exist_ok=True)
    for f in wavs[:5]:
        subprocess.run([whisper_bin, f, "--language", "ja", "--model", "base", "--output_dir", out_dir], check=False)
    print("Whisper transcripts written to", out_dir)
    return 0

if __name__ == "__main__":
    sys.exit(main())
