"""Renders a list of {out, text, voice, speed} jobs with Kokoro (American English, 24 kHz mono WAV)
and writes word timings next to each file as <out>.words.json.
Called by scripts/voice.mjs inside video/.venv. Runs fully offline once the model is cached."""
import json
import sys

import numpy as np
import soundfile as sf
from kokoro import KPipeline

jobs = json.load(open(sys.argv[1], encoding="utf-8"))
pipeline = KPipeline(lang_code="a", repo_id="hexgrad/Kokoro-82M")
for job in jobs:
    chunks, words, offset = [], [], 0.0
    for r in pipeline(job["text"], voice=job["voice"], speed=job["speed"], split_pattern=r"\n+"):
        audio = np.asarray(r.audio)
        chunks.append(audio)
        # word timings (seconds) so subtitle cues can follow the speech
        for t in r.tokens or []:
            if t.start_ts is not None and t.end_ts is not None:
                words.append([t.text, round(offset + t.start_ts, 3), round(offset + t.end_ts, 3)])
        offset += len(audio) / 24000
    sf.write(job["out"], np.concatenate(chunks), 24000, subtype="PCM_16")
    json.dump(words, open(job["out"] + ".words.json", "w", encoding="utf-8"), ensure_ascii=False)
    print(f'  rendered {job["out"]}', flush=True)
