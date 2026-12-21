#!/usr/bin/env python
"""Batch-audition Doubao Seed-TTS 2.0 voices into short preview MP3s.

Reads `voice-audition/voices.json` (voice metadata + sampleText), synthesizes
one clip per voice under `voice-audition/audio/`, and writes per-voice status
to `voice-audition/results.json`. Existing clips are skipped unless --force.

Usage: python scripts/audition-doubao-voices.py [--force] [--concurrency N] [--filter substring]
"""
import argparse
import asyncio
import json
import os
import sys
import uuid
from pathlib import Path

import websockets

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from doubao_tts import (  # noqa: E402
    AUDIO_ONLY_SERVER,
    ERROR_MSG,
    EVENT_SESSION_FAILED,
    EVENT_SESSION_FINISHED,
    EVENT_TTS_ENDED,
    FULL_SERVER_RESPONSE,
    RESOURCE_ID,
    URL,
    build_request,
    parse_message,
)

ROOT = Path(__file__).resolve().parent.parent
AUDITION_DIR = ROOT / "voice-audition"


def load_api_key():
    key = os.environ.get("ARK_API_KEY")
    if key:
        return key.strip()
    env_file = ROOT / ".env"
    if env_file.exists():
        for line in env_file.read_text(encoding="utf-8").splitlines():
            line = line.strip()
            if line.startswith("ARK_API_KEY="):
                return line.split("=", 1)[1].strip().strip('"').strip("'")
    raise RuntimeError("missing ARK_API_KEY (env or .env)")


async def synthesize(key, text, speaker):
    headers = {
        "X-Api-Key": key,
        "X-Api-Resource-Id": RESOURCE_ID,
        "X-Api-Connect-Id": str(uuid.uuid4()),
        "X-Control-Require-Usage-Tokens-Return": "*",
    }
    body = {
        "req_params": {
            "speaker": speaker,
            "text": text,
            "audio_params": {"format": "mp3", "sample_rate": 24000},
        }
    }
    payload = json.dumps(body, ensure_ascii=False).encode("utf-8")
    audio = bytearray()
    async with websockets.connect(
        URL, additional_headers=headers, max_size=32 * 1024 * 1024, open_timeout=20
    ) as ws:
        await ws.send(build_request(payload))
        while True:
            raw = await asyncio.wait_for(ws.recv(), timeout=90)
            if isinstance(raw, str):
                continue
            msg = parse_message(raw)
            if msg["type"] == AUDIO_ONLY_SERVER and msg["payload"]:
                audio.extend(msg["payload"])
            elif msg["type"] == ERROR_MSG:
                detail = msg["payload"].decode("utf-8", "ignore")
                raise RuntimeError(f"tts error {msg['error_code']}: {detail}")
            elif msg["type"] == FULL_SERVER_RESPONSE and msg["event"] == EVENT_SESSION_FAILED:
                detail = msg["payload"].decode("utf-8", "ignore")
                raise RuntimeError(f"session failed: {detail}")
            elif msg["type"] == FULL_SERVER_RESPONSE and msg["event"] in (
                EVENT_SESSION_FINISHED,
                EVENT_TTS_ENDED,
            ):
                if msg["event"] == EVENT_SESSION_FINISHED:
                    break
    if not audio:
        raise RuntimeError("empty audio response")
    return bytes(audio)


async def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--force", action="store_true", help="re-generate existing clips")
    parser.add_argument("--concurrency", type=int, default=3)
    parser.add_argument("--filter", default="", help="only voices whose voiceType/name contains this")
    args = parser.parse_args()

    key = load_api_key()
    meta = json.loads((AUDITION_DIR / "voices.json").read_text(encoding="utf-8"))
    text = meta["sampleText"]
    out_dir = AUDITION_DIR / "audio"
    out_dir.mkdir(parents=True, exist_ok=True)
    results_path = AUDITION_DIR / "results.json"
    results = {}
    if results_path.exists():
        results = json.loads(results_path.read_text(encoding="utf-8"))

    voices = [
        v
        for v in meta["voices"]
        if not args.filter or args.filter in v["voiceType"] or args.filter in v["name"]
    ]
    sem = asyncio.Semaphore(max(1, args.concurrency))
    done = 0
    total = len(voices)

    async def run_one(v):
        nonlocal done
        out_file = AUDITION_DIR / v["file"]
        if out_file.exists() and out_file.stat().st_size > 0 and not args.force:
            results[v["voiceType"]] = {**v, "status": "ok", "bytes": out_file.stat().st_size, "error": ""}
            done += 1
            return
        last_err = ""
        async with sem:
            for attempt in range(1, 4):
                try:
                    audio = await synthesize(key, text, v["voiceType"])
                    out_file.write_bytes(audio)
                    results[v["voiceType"]] = {**v, "status": "ok", "bytes": len(audio), "error": ""}
                    print(f"[{done + 1}/{total}] ok   {v['index']:02d} {v['name']} ({v['voiceType']}) {len(audio)}B", flush=True)
                    done += 1
                    return
                except Exception as exc:  # noqa: BLE001
                    last_err = str(exc)
                    await asyncio.sleep(1.5 * attempt)
            results[v["voiceType"]] = {**v, "status": "failed", "bytes": 0, "error": last_err}
            print(f"[{done + 1}/{total}] FAIL {v['index']:02d} {v['name']} ({v['voiceType']}): {last_err}", flush=True)
            done += 1

    await asyncio.gather(*(run_one(v) for v in voices))
    results_path.write_text(json.dumps(results, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    ok = sum(1 for v in results.values() if v["status"] == "ok")
    failed = [(v["voiceType"], v["error"]) for v in results.values() if v["status"] != "ok"]
    print(f"\n完成：成功 {ok} / {len(results)}，失败 {len(failed)}")
    for vid, err in failed:
        print(f"  FAIL {vid}: {err[:200]}")


if __name__ == "__main__":
    asyncio.run(main())
