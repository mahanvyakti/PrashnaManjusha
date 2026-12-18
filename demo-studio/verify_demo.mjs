import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const finalMp4 = path.join(__dirname, 'output', 'final_demo.mp4');
const verifyDir = path.join(__dirname, 'verify');
fs.mkdirSync(verifyDir, { recursive: true });

if (!fs.existsSync(finalMp4)) {
  throw new Error(`Missing final video: ${finalMp4}`);
}
const sizeBytes = fs.statSync(finalMp4).size;
if (sizeBytes < 100_000) {
  throw new Error(`final_demo.mp4 is suspiciously small (${sizeBytes} bytes)`);
}

// 1. Inspect streams & codecs via ffprobe
const probeRaw = execFileSync(
  'ffprobe',
  ['-v', 'quiet', '-print_format', 'json', '-show_format', '-show_streams', finalMp4],
  { encoding: 'utf8' }
);
const probe = JSON.parse(probeRaw);
const vStream = probe.streams.find((s) => s.codec_type === 'video');
const aStream = probe.streams.find((s) => s.codec_type === 'audio');
const totalDur = parseFloat(probe.format.duration);
const vDur = parseFloat(vStream?.duration || probe.format.duration);
const aDur = parseFloat(aStream?.duration || probe.format.duration);

console.log('=== FFPROBE VERIFICATION ===');
console.log(`File:   ${finalMp4}`);
console.log(`Size:   ${(sizeBytes / (1024 * 1024)).toFixed(2)} MB`);
console.log(`Format: ${probe.format.format_name} | Total Duration: ${totalDur.toFixed(2)}s`);
console.log(
  `Video:  ${vStream.codec_name} | ${vStream.pix_fmt} | ${vStream.width}x${vStream.height} | fps=${vStream.r_frame_rate} | dur=${vDur.toFixed(2)}s`
);
console.log(
  `Audio:  ${aStream.codec_name} | ${aStream.sample_rate}Hz | ch=${aStream.channels} | dur=${aDur.toFixed(2)}s`
);

if (vStream.codec_name !== 'h264' || vStream.pix_fmt !== 'yuv420p') {
  throw new Error(`Unexpected video codec/pix_fmt: ${vStream.codec_name}/${vStream.pix_fmt}`);
}
if (vStream.width !== 1920 || vStream.height !== 1080) {
  throw new Error(`Unexpected resolution: ${vStream.width}x${vStream.height}`);
}
if (aStream.codec_name !== 'aac') {
  throw new Error(`Unexpected audio codec: ${aStream.codec_name}`);
}
if (Math.abs(vDur - aDur) > 2.0) {
  throw new Error(`Video/audio duration mismatch: video=${vDur}s vs audio=${aDur}s`);
}

// 2. Check audio levels via ffmpeg volumedetect (no clipping)
console.log('\n=== AUDIO LEVEL CHECK ===');
let volOut = '';
try {
  execFileSync('ffmpeg', ['-i', finalMp4, '-af', 'volumedetect', '-f', 'null', '-'], {
    stdio: ['ignore', 'pipe', 'pipe'],
  });
} catch (e) {
  volOut = String(e.stderr || '');
}
// ffmpeg prints volumedetect to stderr even on exit 0; capture via spawnSync/execFileSync wrapper
const { spawnSync } = await import('node:child_process');
const volRes = spawnSync('ffmpeg', ['-i', finalMp4, '-af', 'volumedetect', '-f', 'null', '-'], {
  encoding: 'utf8',
});
volOut = volRes.stderr || '';
for (const line of volOut.split(/\r?\n/)) {
  if (line.includes('mean_volume') || line.includes('max_volume')) {
    console.log(line.trim());
  }
}

// 3. Extract 6 evenly spaced keyframes for visual inspection
for (const f of fs.readdirSync(verifyDir)) {
  if (f.endsWith('.png')) fs.rmSync(path.join(verifyDir, f), { force: true });
}
const frameCount = 6;
const fpsExpr = `${frameCount}/${Math.max(1, totalDur).toFixed(2)}`;
execFileSync(
  'ffmpeg',
  [
    '-y',
    '-i',
    finalMp4,
    '-vf',
    `fps=${fpsExpr}`,
    '-frames:v',
    String(frameCount),
    path.join(verifyDir, 'keyframe_%02d.png'),
  ],
  { stdio: 'pipe' }
);

const frames = fs
  .readdirSync(verifyDir)
  .filter((f) => f.endsWith('.png'))
  .sort();
console.log(`\n=== EXTRACTED ${frames.length} KEYFRAMES ===`);
frames.forEach((f) => console.log(`  - ${path.join(verifyDir, f)}`));
