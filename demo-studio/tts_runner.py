import argparse
import asyncio
import json
import subprocess
from pathlib import Path
import edge_tts


def measure_duration_ms(audio_path: Path) -> int:
    cmd = [
        "ffprobe",
        "-v",
        "error",
        "-show_entries",
        "format=duration",
        "-of",
        "default=noprint_wrappers=1:nokey=1",
        str(audio_path),
    ]
    out = subprocess.check_output(cmd, text=True).strip()
    return int(round(float(out) * 1000))


async def synthesize_with_retry(text: str, voice: str, rate: str, pitch: str, out_path: Path, attempts: int = 5) -> None:
    last_err = None
    for attempt in range(1, attempts + 1):
        try:
            communicate = edge_tts.Communicate(
                text=text,
                voice=voice,
                rate=rate,
                pitch=pitch,
                receive_timeout=25,
            )
            await communicate.save(str(out_path))
            if out_path.exists() and out_path.stat().st_size > 2048:
                return
        except Exception as err:
            last_err = err
            print(f"[tts] Retry {attempt}/{attempts} for {out_path.name} after {type(err).__name__}: {err}", flush=True)
            await asyncio.sleep(1.5 * attempt)
    raise RuntimeError(f"Failed to synthesize {out_path.name}: {last_err}")


async def run(script_path: Path) -> None:
    base_dir = script_path.parent
    data = json.loads(script_path.read_text(encoding="utf-8"))
    voice = data.get("voice", "en-IN-PrabhatNeural")
    rate = data.get("rate", "+5%")
    pitch = data.get("pitch", "+0Hz")

    total_ms = 0
    for scene in data["scenes"]:
        out_path = base_dir / scene["audioFile"]
        out_path.parent.mkdir(parents=True, exist_ok=True)
        await synthesize_with_retry(
            text=scene["narration"],
            voice=voice,
            rate=rate,
            pitch=pitch,
            out_path=out_path,
        )
        dur_ms = measure_duration_ms(out_path)
        scene["durationMs"] = dur_ms
        buf_ms = scene.get("bufferAfterMs", data.get("defaultBufferMs", 600))
        total_ms += dur_ms + buf_ms
        print(
            f"[tts] {scene['id']} ({out_path.stat().st_size:,} B) -> {dur_ms} ms (+{buf_ms} ms) | {scene['title']}",
            flush=True,
        )

    data["totalAudioWithBuffersMs"] = total_ms
    script_path.write_text(json.dumps(data, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    print(f"[tts] DONE ({script_path.parent.name}): {len(data['scenes'])} clips, total = {total_ms / 1000:.2f}s", flush=True)


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--script", required=True)
    args = parser.parse_args()
    asyncio.run(run(Path(args.script).resolve()))
