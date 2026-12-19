#!/usr/bin/env python
"""Minimal Doubao Seed-TTS 2.0 client (Agent Plan WebSocket single-stream).

Reads one JSON object from stdin:
  {"text": "...", "speaker": "zh_male_liufei_uranus_bigtts", "speed": 1.0, "out": "x.mp3"}
Writes the synthesized MP3 bytes to `out`. API key comes from ARK_API_KEY.
"""
import asyncio
import io
import json
import os
import struct
import sys
import uuid

import websockets

URL = "wss://openspeech.bytedance.com/api/v3/plan/tts/unidirectional/stream"
RESOURCE_ID = "seed-tts-2.0"

FULL_CLIENT_REQUEST = 1
FULL_SERVER_RESPONSE = 9
AUDIO_ONLY_SERVER = 11
ERROR_MSG = 15

EVENT_SESSION_FINISHED = 152
EVENT_SESSION_FAILED = 153
EVENT_TTS_ENDED = 359


def build_request(payload: bytes) -> bytes:
    # version=1, header_size=1 (4 bytes), JSON serialization, no compression
    return bytes([0x11, 0x10, 0x10, 0x00]) + struct.pack(">I", len(payload)) + payload


def parse_message(data: bytes) -> dict:
    header_size = 4 * (data[0] & 0x0F)
    msg_type = data[1] >> 4
    flag = data[1] & 0x0F
    buf = io.BytesIO(data)
    buf.read(header_size)
    out = {"type": msg_type, "flag": flag, "event": 0, "error_code": 0, "payload": b""}
    if msg_type in (1, 2, 9, 11, 12) and flag in (1, 3):
        buf.read(4)  # sequence
    elif msg_type == ERROR_MSG:
        raw = buf.read(4)
        out["error_code"] = struct.unpack(">I", raw)[0] if raw else 0
    if flag == 4:  # WithEvent
        raw = buf.read(4)
        if raw:
            out["event"] = struct.unpack(">i", raw)[0]
        if out["event"] not in (1, 2, 50, 51, 52):
            size_bytes = buf.read(4)
            if size_bytes:
                size = struct.unpack(">I", size_bytes)[0]
                if size:
                    buf.read(size)  # session_id
        if out["event"] in (50, 51, 52):
            size_bytes = buf.read(4)
            if size_bytes:
                size = struct.unpack(">I", size_bytes)[0]
                if size:
                    buf.read(size)  # connect_id
    size_bytes = buf.read(4)
    if size_bytes:
        size = struct.unpack(">I", size_bytes)[0]
        if size:
            out["payload"] = buf.read(size)
    return out


async def synthesize(text, speaker, speech_rate, out_path):
    key = os.environ.get("ARK_API_KEY")
    if not key:
        raise RuntimeError("missing ARK_API_KEY")
    headers = {
        "X-Api-Key": key,
        "X-Api-Resource-Id": RESOURCE_ID,
        "X-Api-Connect-Id": str(uuid.uuid4()),
        "X-Control-Require-Usage-Tokens-Return": "*",
    }
    audio_params = {"format": "mp3", "sample_rate": 24000}
    if speech_rate:
        audio_params["speech_rate"] = int(speech_rate)
    body = {"req_params": {"speaker": speaker, "text": text, "audio_params": audio_params}}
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
    with open(out_path, "wb") as f:
        f.write(audio)


def main():
    req = json.loads(sys.stdin.buffer.read().decode("utf-8"))
    text = str(req.get("text", "")).strip()
    speaker = str(req.get("speaker", "")).strip()
    out_path = req.get("out")
    if not text or not speaker or not out_path:
        raise RuntimeError("missing text / speaker / out")
    speed = float(req.get("speed", 1.0) or 1.0)
    speech_rate = max(-50, min(100, round((speed - 1.0) * 100)))
    asyncio.run(synthesize(text, speaker, speech_rate, out_path))
    print(json.dumps({"ok": True, "bytes": os.path.getsize(out_path)}))


if __name__ == "__main__":
    try:
        main()
    except Exception as exc:  # noqa: BLE001
        print(json.dumps({"ok": False, "error": str(exc)}, ensure_ascii=False))
        sys.exit(1)
