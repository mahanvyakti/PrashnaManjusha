import asyncio
import json
import subprocess
from pathlib import Path
import edge_tts

STUDIO_DIR = Path(__file__).resolve().parent
SCRIPT_PATH = STUDIO_DIR / "voiceover_script.json"
AUDIO_DIR = STUDIO_DIR / "audio"
AUDIO_DIR.mkdir(parents=True, exist_ok=True)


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


async def synthesize_with_retry(text: str, voice: str, rate: str, pitch: str, out_path: Path, attempts: int = 4) -> None:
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
            print(f"[tts] Retry {attempt}/{attempts} for {out_path.name} after {type(err).__name__}: {err}")
            await asyncio.sleep(1.5 * attempt)
    raise RuntimeError(f"Failed to synthesize {out_path.name}: {last_err}")


async def generate_all() -> None:
    # Remove probe files if present
    for probe in AUDIO_DIR.glob("_probe_*.mp3"):
        probe.unlink(missing_ok=True)

    data = json.loads(SCRIPT_PATH.read_text(encoding="utf-8"))
    voice = data.get("voice", "en-IN-PrabhatNeural")
    rate = data.get("rate", "+4%")
    pitch = data.get("pitch", "+0Hz")

    total_ms = 0
    for scene in data["scenes"]:
        out_path = STUDIO_DIR / scene["audioFile"]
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
        buf_ms = scene.get("bufferAfterMs", data.get("defaultBufferMs", 650))
        total_ms += dur_ms + buf_ms
        print(
            f"[tts] {scene['id']} ({out_path.stat().st_size:,} B) -> {dur_ms} ms (+{buf_ms} ms buffer) | {scene['title']}",
            flush=True,
        )

    data["totalAudioWithBuffersMs"] = total_ms
    SCRIPT_PATH.write_text(json.dumps(data, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    print(f"[tts] All {len(data['scenes'])} clips generated. Total audio+buffers = {total_ms / 1000:.2f}s", flush=True)


if __name__ == "__main__":
    asyncio.run(generate_all())
