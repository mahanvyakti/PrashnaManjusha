import fs from 'node:fs';
import path from 'node:path';
import { execFileSync, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

function getArg(name) {
  const idx = process.argv.indexOf(`--${name}`);
  return idx >= 0 ? process.argv[idx + 1] : null;
}

const variantName = getArg('dir');
const outFileName = getArg('out');
const frameCount = Number(getArg('frames') || 6);
if (!variantName || !outFileName) {
  throw new Error('Usage: node ffmpeg_verify.mjs --dir <exhaustive|highlights> --out <filename.mp4>');
}

const finalMp4 = path.join(__dirname, 'output', outFileName);
const verifyDir = path.join(__dirname, variantName, 'verify');
fs.mkdirSync(verifyDir, { recursive: true });

if (!fs.existsSync(finalMp4)) throw new Error(`Missing ${finalMp4}`);
const sizeBytes = fs.statSync(finalMp4).size;
const probe = JSON.parse(
  execFileSync('ffprobe', ['-v', 'quiet', '-print_format', 'json', '-show_format', '-show_streams', finalMp4], {
    encoding: 'utf8',
  })
);
const vStream = probe.streams.find((s) => s.codec_type === 'video');
const aStream = probe.streams.find((s) => s.codec_type === 'audio');
const totalDur = parseFloat(probe.format.duration);
const vDur = parseFloat(vStream.duration || probe.format.duration);
const aDur = parseFloat(aStream.duration || probe.format.duration);

console.log(`=== VERIFY: ${outFileName} ===`);
console.log(`Size:   ${(sizeBytes / (1024 * 1024)).toFixed(2)} MB | Duration: ${totalDur.toFixed(2)}s`);
console.log(`Video:  ${vStream.codec_name} | ${vStream.pix_fmt} | ${vStream.width}x${vStream.height} | ${vStream.r_frame_rate} | ${vDur.toFixed(2)}s`);
console.log(`Audio:  ${aStream.codec_name} | ${aStream.sample_rate}Hz | ch=${aStream.channels} | ${aDur.toFixed(2)}s`);

if (vStream.codec_name !== 'h264' || vStream.pix_fmt !== 'yuv420p') throw new Error('Invalid video stream');
if (vStream.width !== 1920 || vStream.height !== 1080) throw new Error('Invalid resolution');
if (aStream.codec_name !== 'aac') throw new Error('Invalid audio codec');
if (Math.abs(vDur - aDur) > 2.0) throw new Error(`A/V mismatch: ${vDur}s vs ${aDur}s`);

const volRes = spawnSync('ffmpeg', ['-i', finalMp4, '-af', 'volumedetect', '-f', 'null', '-'], { encoding: 'utf8' });
for (const line of (volRes.stderr || '').split(/\r?\n/)) {
  if (line.includes('mean_volume') || line.includes('max_volume')) console.log(line.trim());
}

for (const f of fs.readdirSync(verifyDir)) {
  if (f.endsWith('.png')) fs.rmSync(path.join(verifyDir, f), { force: true });
}
const fpsExpr = `${frameCount}/${Math.max(1, totalDur).toFixed(2)}`;
execFileSync(
  'ffmpeg',
  ['-y', '-i', finalMp4, '-vf', `fps=${fpsExpr}`, '-frames:v', String(frameCount), path.join(verifyDir, 'keyframe_%02d.png')],
  { stdio: 'pipe' }
);
// Also extract closing frame 3s before end to verify Final Podium!
execFileSync(
  'ffmpeg',
  ['-y', '-ss', String(Math.max(1, totalDur - 3).toFixed(2)), '-i', finalMp4, '-frames:v', '1', '-update', '1', path.join(verifyDir, 'closing_podium.png')],
  { stdio: 'pipe' }
);

const frames = fs.readdirSync(verifyDir).filter((f) => f.endsWith('.png')).sort();
console.log(`Extracted ${frames.length} verification PNGs in ${verifyDir}`);
