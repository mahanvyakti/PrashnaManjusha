import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

function getArg(name) {
  const idx = process.argv.indexOf(`--${name}`);
  return idx >= 0 ? process.argv[idx + 1] : null;
}

const variantName = getArg('dir');
const outFileName = getArg('out');
if (!variantName || !outFileName) {
  throw new Error('Usage: node ffmpeg_assemble.mjs --dir <exhaustive|highlights> --out <filename.mp4>');
}
if (outFileName === 'final_demo.mp4') {
  throw new Error('Safety guard: refusing to overwrite existing final_demo.mp4!');
}

const variantDir = path.join(__dirname, variantName);
const timingsPath = path.join(variantDir, 'scene_timings.json');
const timings = JSON.parse(fs.readFileSync(timingsPath, 'utf8'));
const outputDir = path.join(__dirname, 'output');
fs.mkdirSync(outputDir, { recursive: true });

function ffprobeDurationSec(filePath) {
  return parseFloat(
    execFileSync(
      'ffprobe',
      ['-v', 'error', '-show_entries', 'format=duration', '-of', 'default=noprint_wrappers=1:nokey=1', filePath],
      { encoding: 'utf8' }
    ).trim()
  );
}

const rawVideoPath = timings.rawVideoPath;
const rawVideoDurSec = ffprobeDurationSec(rawVideoPath);
const trimStartMs = Math.max(0, Number(timings.trimStartMs || 0));
const trimStartSec = trimStartMs / 1000;
const trimmedVideoDurSec = Math.max(1, rawVideoDurSec - trimStartSec);

const scenes = timings.scenes || [];
const audioInputs = [];
const filterParts = [];
const mixLabels = [];

let prevEndMs = 0;
for (let i = 0; i < scenes.length; i++) {
  const sc = scenes[i];
  const clipPath = path.join(variantDir, sc.audioFile);
  const relStartMs = Math.max(0, Math.round(sc.start_ms - trimStartMs));
  const safeDelayMs = Math.max(relStartMs, prevEndMs + 150);
  prevEndMs = safeDelayMs + sc.audioDurationMs;

  audioInputs.push('-i', clipPath);
  filterParts.push(
    `[${i}:a]aresample=48000,aformat=channel_layouts=stereo,adelay=${safeDelayMs}|${safeDelayMs}[a${i}]`
  );
  mixLabels.push(`[a${i}]`);
  console.log(`  - ${sc.id}: delay=${safeDelayMs}ms, clip=${sc.audioDurationMs}ms, ends=${prevEndMs}ms`);
}

const masterAudioPath = path.join(variantDir, 'master_audio.wav');
const filterComplex =
  `${filterParts.join(';')};` +
  `${mixLabels.join('')}amix=inputs=${scenes.length}:duration=longest:dropout_transition=0:normalize=0,` +
  `apad=pad_dur=0.8,` +
  `loudnorm=I=-16:TP=-1.5:LRA=11[aout]`;

console.log(`[assemble:${variantName}] Rendering normalized master audio track...`);
execFileSync(
  'ffmpeg',
  ['-y', '-loglevel', 'warning', ...audioInputs, '-filter_complex', filterComplex, '-map', '[aout]', '-ar', '48000', '-ac', '2', '-c:a', 'pcm_s16le', masterAudioPath],
  { stdio: 'inherit' }
);

const masterAudioDurSec = ffprobeDurationSec(masterAudioPath);
const finalMp4Path = path.join(outputDir, outFileName);
const extraVideoPadSec =
  masterAudioDurSec > trimmedVideoDurSec
    ? Number((masterAudioDurSec - trimmedVideoDurSec + 0.5).toFixed(2))
    : 0;
const finalDurSec = Math.max(trimmedVideoDurSec, masterAudioDurSec);
const fadeOutStart = Math.max(0.5, Number((finalDurSec - 0.75).toFixed(2)));

const vfChain = [
  extraVideoPadSec > 0 ? `tpad=stop_mode=clone:stop_duration=${extraVideoPadSec}` : null,
  'fade=t=in:st=0:d=0.4',
  `fade=t=out:st=${fadeOutStart}:d=0.7`,
]
  .filter(Boolean)
  .join(',');

console.log(`[assemble:${variantName}] Muxing ${outFileName} (dur≈${finalDurSec.toFixed(2)}s)...`);
execFileSync(
  'ffmpeg',
  [
    '-y',
    '-loglevel',
    'warning',
    '-ss',
    trimStartSec.toFixed(3),
    '-i',
    rawVideoPath,
    '-i',
    masterAudioPath,
    '-map',
    '0:v:0',
    '-map',
    '1:a:0',
    '-vf',
    vfChain,
    '-c:v',
    'libx264',
    '-preset',
    'medium',
    '-crf',
    '18',
    '-pix_fmt',
    'yuv420p',
    '-r',
    '30',
    '-c:a',
    'aac',
    '-b:a',
    '192k',
    '-ar',
    '48000',
    '-ac',
    '2',
    '-movflags',
    '+faststart',
    '-shortest',
    finalMp4Path,
  ],
  { stdio: 'inherit' }
);

const stat = fs.statSync(finalMp4Path);
console.log(`[assemble:${variantName}] SUCCESS -> ${finalMp4Path} (${(stat.size / (1024 * 1024)).toFixed(2)} MB)`);
