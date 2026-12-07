"""Renders a list of {out, text, voice, speed} jobs with Kokoro (American English, 24 kHz mono WAV).
Called by scripts/voice.mjs inside video/.venv. Runs fully offline once the model is cached."""
import json
import sys

import numpy as np
import soundfile as sf
from kokoro import KPipeline

jobs = json.load(open(sys.argv[1], encoding="utf-8"))
pipeline = KPipeline(lang_code="a", repo_id="hexgrad/Kokoro-82M")
for job in jobs:
    chunks = [np.asarray(audio) for _, _, audio in pipeline(job["text"], voice=job["voice"], speed=job["speed"], split_pattern=r"\n+")]
    sf.write(job["out"], np.concatenate(chunks), 24000, subtype="PCM_16")
    print(f'  rendered {job["out"]}', flush=True)
