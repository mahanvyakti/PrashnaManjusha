import JSZip from 'jszip';
import type { LanguageCode, LocalizedText } from '@quiz/contracts';
import { formatNumerals, formatScoreHalfPoints } from '@quiz/ui-kit';
import type {
  TeamWrappedBundle,
  WrappedAwardBadge,
  WrappedArchetypeCastItem,
  WrappedBarItem,
  WrappedCardData,
  WrappedDonutViz,
  WrappedHistogramViz,
  WrappedPersonaId,
  WrappedPersonaInfo,
  WrappedPodiumItem,
  WrappedRadarViz,
  WrappedSparklineViz,
  WrappedStreakOrb,
} from './WrappedAnalyticsEngine';

export type WrappedAspectRatio = 'STORY_9_16' | 'SQUARE_1_1' | 'SLIDE_16_9';
export type WrappedThemeId =
  | 'OBSIDIAN_BRASS'
  | 'KBC_MIDNIGHT'
  | 'ROYAL_MARATHA'
  | 'NEON_SPOTIFY'
  | 'SAFFRON_HERITAGE'
  | 'EMERALD_SCHOLAR'
  | 'ARCHIVAL_IVORY';

export interface WrappedThemePalette {
  id: WrappedThemeId;
  name: string;
  bgStart: string;
  bgMid: string;
  bgEnd: string;
  glow1: string;
  glow2: string;
  surface: string;
  surfaceElevated: string;
  hairline: string;
  accent: string;
  accentBright: string;
  accent2: string;
  accent3: string;
  ink: string;
  muted: string;
  pillBg: string;
  isLight?: boolean;
}

export const WRAPPED_THEMES: Record<WrappedThemeId, WrappedThemePalette> = {
  OBSIDIAN_BRASS: {
    id: 'OBSIDIAN_BRASS',
    name: 'Obsidian & Brass',
    bgStart: '#161B26',
    bgMid: '#0D1017',
    bgEnd: '#07090D',
    glow1: 'rgba(226, 185, 120, 0.24)',
    glow2: 'rgba(96, 145, 224, 0.16)',
    surface: 'rgba(255, 255, 255, 0.045)',
    surfaceElevated: 'rgba(255, 255, 255, 0.085)',
    hairline: 'rgba(226, 185, 120, 0.28)',
    accent: '#D8AC6E',
    accentBright: '#F4D59E',
    accent2: '#7FA4DF',
    accent3: '#6EE7B7',
    ink: '#F8FAFC',
    muted: '#9AA5B8',
    pillBg: 'rgba(216, 172, 110, 0.15)',
  },
  KBC_MIDNIGHT: {
    id: 'KBC_MIDNIGHT',
    name: 'KBC Midnight Gold',
    bgStart: '#231054',
    bgMid: '#120731',
    bgEnd: '#070314',
    glow1: 'rgba(167, 139, 250, 0.30)',
    glow2: 'rgba(245, 197, 66, 0.22)',
    surface: 'rgba(255, 255, 255, 0.05)',
    surfaceElevated: 'rgba(255, 255, 255, 0.095)',
    hairline: 'rgba(245, 197, 66, 0.34)',
    accent: '#F5C542',
    accentBright: '#FDE68A',
    accent2: '#38BDF8',
    accent3: '#C084FC',
    ink: '#F8FAFC',
    muted: '#C4B5FD',
    pillBg: 'rgba(245, 197, 66, 0.16)',
  },
  ROYAL_MARATHA: {
    id: 'ROYAL_MARATHA',
    name: 'Royal Maratha',
    bgStart: '#2D1030',
    bgMid: '#19081F',
    bgEnd: '#0C0410',
    glow1: 'rgba(251, 146, 60, 0.28)',
    glow2: 'rgba(250, 204, 21, 0.20)',
    surface: 'rgba(255, 255, 255, 0.048)',
    surfaceElevated: 'rgba(255, 255, 255, 0.09)',
    hairline: 'rgba(251, 146, 60, 0.32)',
    accent: '#FB923C',
    accentBright: '#FDE047',
    accent2: '#FACC15',
    accent3: '#F472B6',
    ink: '#FFF7ED',
    muted: '#E8C5A5',
    pillBg: 'rgba(251, 146, 60, 0.16)',
  },
  NEON_SPOTIFY: {
    id: 'NEON_SPOTIFY',
    name: 'Neon Wrapped',
    bgStart: '#141229',
    bgMid: '#0B0C17',
    bgEnd: '#05060B',
    glow1: 'rgba(29, 233, 182, 0.28)',
    glow2: 'rgba(244, 63, 94, 0.24)',
    surface: 'rgba(255, 255, 255, 0.048)',
    surfaceElevated: 'rgba(255, 255, 255, 0.09)',
    hairline: 'rgba(29, 233, 182, 0.30)',
    accent: '#1DE9B6',
    accentBright: '#A7F3D0',
    accent2: '#FB7185',
    accent3: '#A78BFA',
    ink: '#FFFFFF',
    muted: '#A5B4FC',
    pillBg: 'rgba(29, 233, 182, 0.16)',
  },
  SAFFRON_HERITAGE: {
    id: 'SAFFRON_HERITAGE',
    name: 'Saffron Heritage',
    bgStart: '#42141C',
    bgMid: '#260A10',
    bgEnd: '#120407',
    glow1: 'rgba(251, 191, 36, 0.26)',
    glow2: 'rgba(249, 115, 22, 0.20)',
    surface: 'rgba(255, 255, 255, 0.05)',
    surfaceElevated: 'rgba(255, 255, 255, 0.095)',
    hairline: 'rgba(251, 191, 36, 0.32)',
    accent: '#FBBF24',
    accentBright: '#FEF08A',
    accent2: '#FB923C',
    accent3: '#FDE047',
    ink: '#FFFBEB',
    muted: '#EBD3A7',
    pillBg: 'rgba(251, 191, 36, 0.16)',
  },
  EMERALD_SCHOLAR: {
    id: 'EMERALD_SCHOLAR',
    name: 'Emerald Scholar',
    bgStart: '#0D2C24',
    bgMid: '#071B16',
    bgEnd: '#030E0B',
    glow1: 'rgba(52, 211, 153, 0.24)',
    glow2: 'rgba(251, 191, 36, 0.18)',
    surface: 'rgba(255, 255, 255, 0.048)',
    surfaceElevated: 'rgba(255, 255, 255, 0.09)',
    hairline: 'rgba(110, 231, 183, 0.28)',
    accent: '#6EE7B7',
    accentBright: '#D1FAE5',
    accent2: '#FBBF24',
    accent3: '#38BDF8',
    ink: '#ECFDF5',
    muted: '#9ECDBB',
    pillBg: 'rgba(110, 231, 183, 0.15)',
  },
  ARCHIVAL_IVORY: {
    id: 'ARCHIVAL_IVORY',
    name: 'Archival Ivory (Print)',
    bgStart: '#FCF9F2',
    bgMid: '#F4EFE4',
    bgEnd: '#EAE3D4',
    glow1: 'rgba(154, 107, 47, 0.12)',
    glow2: 'rgba(47, 82, 143, 0.08)',
    surface: 'rgba(21, 23, 27, 0.038)',
    surfaceElevated: 'rgba(255, 255, 255, 0.84)',
    hairline: 'rgba(154, 107, 47, 0.28)',
    accent: '#8E5F24',
    accentBright: '#B8843B',
    accent2: '#2F528F',
    accent3: '#1F7A5A',
    ink: '#15171B',
    muted: '#5D6472',
    pillBg: 'rgba(154, 107, 47, 0.11)',
    isLight: true,
  },
};

export const WRAPPED_DIMENSIONS: Record<WrappedAspectRatio, { width: number; height: number; label: string }> = {
  STORY_9_16: { width: 1080, height: 1920, label: 'Story (9:16 · 1080×1920)' },
  SQUARE_1_1: { width: 1080, height: 1080, label: 'Square (1:1 · 1080×1080)' },
  SLIDE_16_9: { width: 1920, height: 1080, label: 'Slide (16:9 · 1920×1080)' },
};

export interface WrappedExportConfig {
  aspect: WrappedAspectRatio;
  themeId: WrappedThemeId;
  language: LanguageCode;
  useDevanagariNumerals: boolean;
  showSchoolLogo: boolean;
  showPresidentTribute: boolean;
  showMemberNames: boolean;
  showSchoolName: boolean;
  showRankAndPoints: boolean;
  showPersonaBadge: boolean;
  showFooterStamp: boolean;
  customFooterTagline?: string;
}

export interface LoadedWrappedBrandingImages {
  schoolLogo?: HTMLImageElement | null;
  presidentPortrait?: HTMLImageElement | null;
}

export async function preloadBrandingImages(
  schoolLogoUrl?: string,
  presidentPortraitUrl?: string
): Promise<LoadedWrappedBrandingImages> {
  const loadOne = (url?: string): Promise<HTMLImageElement | null> =>
    new Promise((resolve) => {
      if (!url) return resolve(null);
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => resolve(img);
      img.onerror = () => resolve(null);
      img.src = url;
    });
  const [schoolLogo, presidentPortrait] = await Promise.all([
    loadOne(schoolLogoUrl),
    loadOne(presidentPortraitUrl),
  ]);
  return { schoolLogo, presidentPortrait };
}

function pickLoc(lt: LocalizedText | undefined, lang: LanguageCode): string {
  if (!lt) return '';
  return (lt[lang] && lt[lang]!.trim()) || lt.mr || lt.en || lt.hi || '';
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
}

function wrapCanvasText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines = 3
): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  if (words.length === 0) return [];
  const lines: string[] = [];
  let current = words[0];
  for (let i = 1; i < words.length; i++) {
    const candidate = `${current} ${words[i]}`;
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
    } else {
      lines.push(current);
      current = words[i];
      if (lines.length === maxLines - 1) {
        const rest = [current, ...words.slice(i + 1)].join(' ');
        let trimmed = rest;
        while (trimmed.length > 4 && ctx.measureText(`${trimmed}…`).width > maxWidth) {
          trimmed = trimmed.slice(0, -1);
        }
        lines.push(trimmed === rest ? rest : `${trimmed}…`);
        return lines;
      }
    }
  }
  lines.push(current);
  return lines;
}

function drawCircularImage(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  cx: number,
  cy: number,
  radius: number,
  borderColor: string
) {
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.closePath();
  ctx.clip();
  const ratio = Math.max((radius * 2) / img.width, (radius * 2) / img.height);
  const w = img.width * ratio;
  const h = img.height * ratio;
  ctx.drawImage(img, cx - w / 2, cy - h / 2, w, h);
  ctx.restore();

  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.strokeStyle = borderColor;
  ctx.lineWidth = 2.5;
  ctx.stroke();
  ctx.restore();
}

/**
 * Bespoke Geometric Vector Glyphs (Replaces OS Emojis inside poster artwork)
 */
function drawVectorPersonaGlyph(
  ctx: CanvasRenderingContext2D,
  id: WrappedPersonaId | 'CROWN',
  cx: number,
  cy: number,
  size: number,
  colorPrimary: string,
  colorBright: string
) {
  ctx.save();
  ctx.translate(cx, cy);
  const grad = ctx.createLinearGradient(-size, -size, size, size);
  grad.addColorStop(0, colorBright);
  grad.addColorStop(1, colorPrimary);
  ctx.fillStyle = grad;
  ctx.strokeStyle = colorBright;
  ctx.lineWidth = Math.max(3, size * 0.07);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  const s = size;
  if (id === 'LIGHTNING_STRIKER') {
    ctx.beginPath();
    ctx.moveTo(s * 0.14, -s * 0.95);
    ctx.lineTo(-s * 0.56, s * 0.08);
    ctx.lineTo(-s * 0.04, s * 0.08);
    ctx.lineTo(-s * 0.22, s * 0.95);
    ctx.lineTo(s * 0.58, -s * 0.12);
    ctx.lineTo(s * 0.06, -s * 0.12);
    ctx.closePath();
    ctx.fill();
  } else if (id === 'PRECISION_SNIPER') {
    [0.86, 0.54, 0.22].forEach((r, idx) => {
      ctx.beginPath();
      ctx.arc(0, 0, s * r, 0, Math.PI * 2);
      if (idx === 2) ctx.fill();
      else ctx.stroke();
    });
    const arms = [[-1, 0], [1, 0], [0, -1], [0, 1]];
    for (const [dx, dy] of arms) {
      ctx.beginPath();
      ctx.moveTo(dx * s * 0.36, dy * s * 0.36);
      ctx.lineTo(dx * s * 1.04, dy * s * 1.04);
      ctx.stroke();
    }
  } else if (id === 'BOUNCE_PREDATOR') {
    // Stylized twin-wing falcon chevron
    ctx.beginPath();
    ctx.moveTo(0, -s * 0.72);
    ctx.lineTo(s * 0.92, -s * 0.18);
    ctx.lineTo(s * 0.56, s * 0.22);
    ctx.lineTo(0, -s * 0.14);
    ctx.lineTo(-s * 0.56, s * 0.22);
    ctx.lineTo(-s * 0.92, -s * 0.18);
    ctx.closePath();
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(0, s * 0.12);
    ctx.lineTo(s * 0.54, s * 0.52);
    ctx.lineTo(0, s * 0.88);
    ctx.lineTo(-s * 0.54, s * 0.52);
    ctx.closePath();
    ctx.fill();
  } else if (id === 'STREAK_MACHINE') {
    // Sculpted geometric flame
    ctx.beginPath();
    ctx.moveTo(0, -s * 0.96);
    ctx.quadraticCurveTo(s * 0.78, -s * 0.18, s * 0.58, s * 0.45);
    ctx.quadraticCurveTo(s * 0.36, s * 0.92, 0, s * 0.92);
    ctx.quadraticCurveTo(-s * 0.36, s * 0.92, -s * 0.58, s * 0.45);
    ctx.quadraticCurveTo(-s * 0.78, -s * 0.18, 0, -s * 0.96);
    ctx.closePath();
    ctx.fill();
  } else if (id === 'POLYMATH') {
    // 8-point geometric compass star
    ctx.beginPath();
    for (let i = 0; i < 16; i++) {
      const a = (i * Math.PI) / 8 - Math.PI / 2;
      const r = i % 2 === 0 ? s * 0.94 : s * 0.4;
      const px = Math.cos(a) * r;
      const py = Math.sin(a) * r;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
  } else if (id === 'COMEBACK_WARRIOR') {
    // Heraldic architectural shield
    ctx.beginPath();
    ctx.moveTo(0, -s * 0.9);
    ctx.lineTo(s * 0.78, -s * 0.56);
    ctx.lineTo(s * 0.72, s * 0.18);
    ctx.quadraticCurveTo(s * 0.42, s * 0.74, 0, s * 0.94);
    ctx.quadraticCurveTo(-s * 0.42, s * 0.74, -s * 0.72, s * 0.18);
    ctx.lineTo(-s * 0.78, -s * 0.56);
    ctx.closePath();
    ctx.fill();
  } else if (id === 'CROWN') {
    ctx.beginPath();
    ctx.moveTo(-s * 0.85, s * 0.55);
    ctx.lineTo(-s * 0.95, -s * 0.4);
    ctx.lineTo(-s * 0.35, s * 0.05);
    ctx.lineTo(0, -s * 0.72);
    ctx.lineTo(s * 0.35, s * 0.05);
    ctx.lineTo(s * 0.95, -s * 0.4);
    ctx.lineTo(s * 0.85, s * 0.55);
    ctx.closePath();
    ctx.fill();
  } else {
    // RISING_CHALLENGER: Sharp 4-point editorial north star
    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4 - Math.PI / 2;
      const r = i % 2 === 0 ? s * 0.96 : s * 0.28;
      const px = Math.cos(a) * r;
      const py = Math.sin(a) * r;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

/**
 * Swiss-Editorial Poster Backdrop:
 * Clean atmospheric gradient, subtle sweeping diagonal graphic band, oversized watermark numeral,
 * hairline perimeter frame well clear of content & footer.
 */
function drawEditorialBackdrop(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  palette: WrappedThemePalette,
  card: WrappedCardData,
  displayFont: string
) {
  // 1. Deep 3-stop atmospheric canvas
  const bg = ctx.createLinearGradient(0, 0, W * 0.6, H);
  bg.addColorStop(0, palette.bgStart);
  bg.addColorStop(0.55, palette.bgMid);
  bg.addColorStop(1, palette.bgEnd);
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  // 2. Soft asymmetric aurora glows
  const shift = ((card.order % 4) - 1.5) * 0.07;
  const g1 = ctx.createRadialGradient(W * (0.82 + shift), H * 0.14, 10, W * (0.82 + shift), H * 0.14, W * 0.72);
  g1.addColorStop(0, palette.glow1);
  g1.addColorStop(1, 'transparent');
  ctx.fillStyle = g1;
  ctx.fillRect(0, 0, W, H);

  const g2 = ctx.createRadialGradient(W * (0.16 - shift), H * 0.82, 10, W * (0.16 - shift), H * 0.82, W * 0.68);
  g2.addColorStop(0, palette.glow2);
  g2.addColorStop(1, 'transparent');
  ctx.fillStyle = g2;
  ctx.fillRect(0, 0, W, H);

  // 3. Sweeping translucent diagonal editorial ribbon (gives true poster depth)
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(-W * 0.1, H * 0.56);
  ctx.lineTo(W * 1.15, H * 0.24);
  ctx.lineTo(W * 1.15, H * 0.40);
  ctx.lineTo(-W * 0.1, H * 0.72);
  ctx.closePath();
  ctx.fillStyle = palette.isLight ? 'rgba(154, 107, 47, 0.045)' : 'rgba(255, 255, 255, 0.022)';
  ctx.fill();
  ctx.restore();

  // 4. Oversized faded editorial watermark (year or card number) in upper-right negative space
  ctx.save();
  ctx.textAlign = 'right';
  ctx.textBaseline = 'top';
  ctx.font = `900 ${Math.round(W * 0.24)}px ${displayFont}`;
  ctx.fillStyle = palette.isLight ? 'rgba(154, 107, 47, 0.055)' : 'rgba(255, 255, 255, 0.032)';
  const wm = card.kind === 'EVENT_COVER' ? String(card.year) : String(card.order).padStart(2, '0');
  ctx.fillText(wm, W - 46, 130);
  ctx.restore();

  // 5. Refined outer hairline perimeter (strictly outside content safe-zone — zero collision!)
  const m = 32;
  ctx.save();
  drawRoundedRect(ctx, m, m, W - m * 2, H - m * 2, 26);
  ctx.strokeStyle = palette.hairline;
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.restore();
}

/**
 * 1. Editorial Metallic Podium Sculpture (No boxy borders — sleek gradient monoliths + Vector Crown)
 */
function drawPodiumSculpture(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  podium: WrappedPodiumItem[],
  palette: WrappedThemePalette,
  useDevanagari: boolean,
  displayFont: string,
  bodyFont: string,
  monoFont: string
) {
  const top3 = [podium[1], podium[0], podium[2]];
  const medals = [
    { color: '#CBD5E1', bright: '#F1F5F9', label: '#2', hRatio: 0.56 },
    { color: '#E5B44A', bright: '#FDE68A', label: '#1', hRatio: 0.78 },
    { color: '#D97706', bright: '#FDBA74', label: '#3', hRatio: 0.44 },
  ];

  const colGap = 22;
  const colW = (w - colGap * 2) / 3;
  const stageH = podium.length > 3 ? h * 0.68 : h * 0.94;
  const baseBottom = y + stageH;

  top3.forEach((item, idx) => {
    if (!item) return;
    const m = medals[idx];
    const colX = x + idx * (colW + colGap);
    const barH = Math.max(130, stageH * m.hRatio - 68);
    const barY = baseBottom - barH;
    const mcx = colX + colW / 2;

    if (idx === 1) {
      // Custom Vector Gold Crown floating above Champion!
      drawVectorPersonaGlyph(ctx, 'CROWN', mcx, barY - 62, 34, m.color, m.bright);
    }

    // Translucent glass monolith pedestal (top metallic cap, zero side clutter)
    drawRoundedRect(ctx, colX, barY, colW, barH, 20);
    const pg = ctx.createLinearGradient(colX, barY, colX, baseBottom);
    pg.addColorStop(0, idx === 1 ? `${m.color}28` : palette.surfaceElevated);
    pg.addColorStop(1, palette.surface);
    ctx.fillStyle = pg;
    ctx.fill();

    // Top metallic strip
    drawRoundedRect(ctx, colX, barY, colW, 8, 4);
    ctx.fillStyle = m.color;
    ctx.fill();

    // Rank Badge
    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.fillStyle = m.color;
    ctx.font = `900 ${idx === 1 ? 34 : 26}px ${monoFont}`;
    ctx.fillText(formatNumerals(m.label, useDevanagari), mcx, barY + 22);

    // Team Name
    ctx.fillStyle = palette.ink;
    ctx.font = `800 ${idx === 1 ? 30 : 25}px ${displayFont}`;
    const nameLines = wrapCanvasText(ctx, item.teamName, colW - 26, 2);
    nameLines.forEach((ln, li) => ctx.fillText(ln, mcx, barY + 68 + li * 34));

    // Score anchored cleanly at bottom of monolith
    ctx.fillStyle = m.bright;
    ctx.font = `900 ${idx === 1 ? 40 : 30}px ${monoFont}`;
    ctx.fillText(`${formatScoreHalfPoints(item.scoreHalfPoints, useDevanagari)}`, mcx, baseBottom - 66);
    ctx.fillStyle = palette.muted;
    ctx.font = `700 18px ${bodyFont}`;
    ctx.fillText('PTS', mcx, baseBottom - 26);
    ctx.restore();
  });

  // Clean hairline rows for #4 and #5
  if (podium.length > 3) {
    const rest = podium.slice(3, 5);
    const rowYStart = baseBottom + 22;
    const rowH = Math.min(62, (h - stageH - 28) / rest.length);
    rest.forEach((item, idx) => {
      const ry = rowYStart + idx * (rowH + 10);
      drawRoundedRect(ctx, x, ry, w, rowH, 14);
      ctx.fillStyle = palette.surface;
      ctx.fill();

      ctx.textBaseline = 'middle';
      ctx.fillStyle = palette.accent;
      ctx.font = `800 24px ${monoFont}`;
      ctx.fillText(`#${formatNumerals(String(item.rank), useDevanagari)}`, x + 22, ry + rowH / 2);

      ctx.fillStyle = palette.ink;
      ctx.font = `700 24px ${bodyFont}`;
      ctx.fillText(item.teamName.slice(0, 32), x + 88, ry + rowH / 2);

      ctx.save();
      ctx.textAlign = 'right';
      ctx.fillStyle = palette.muted;
      ctx.font = `800 24px ${monoFont}`;
      ctx.fillText(`${formatScoreHalfPoints(item.scoreHalfPoints, useDevanagari)} pts`, x + w - 22, ry + rowH / 2);
      ctx.restore();
    });
    ctx.textBaseline = 'top';
  }
}

/**
 * 2. Borderless Glass Donut Gauge
 */
function drawDonutGauge(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  donut: WrappedDonutViz,
  palette: WrappedThemePalette,
  lang: LanguageCode,
  useDevanagari: boolean,
  displayFont: string,
  bodyFont: string,
  monoFont: string
) {
  drawRoundedRect(ctx, x, y, w, h, 24);
  ctx.fillStyle = palette.surface;
  ctx.fill();

  const isHorizontal = w > h * 1.3;
  const r = Math.min(isHorizontal ? h * 0.36 : Math.min(w * 0.28, h * 0.31), 165);
  const cx = isHorizontal ? x + w * 0.30 : x + w / 2;
  const cy = isHorizontal ? y + h / 2 : y + r + 40;
  const thickness = Math.max(24, r * 0.22);

  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.strokeStyle = palette.isLight ? 'rgba(0,0,0,0.07)' : 'rgba(255,255,255,0.08)';
  ctx.lineWidth = thickness;
  ctx.stroke();

  const totalVal = donut.segments.reduce((s, seg) => s + seg.value, 0);
  let startAngle = -Math.PI / 2;
  if (totalVal > 0) {
    for (const seg of donut.segments) {
      if (seg.value <= 0) continue;
      const sweep = (seg.value / totalVal) * Math.PI * 2;
      ctx.beginPath();
      ctx.arc(cx, cy, r, startAngle, startAngle + sweep - 0.05);
      ctx.strokeStyle = seg.color;
      ctx.lineWidth = thickness;
      ctx.lineCap = 'round';
      ctx.stroke();
      startAngle += sweep;
    }
  } else {
    ctx.beginPath();
    ctx.arc(cx, cy, r, -Math.PI / 2, -Math.PI / 2 + Math.PI * 1.4);
    ctx.strokeStyle = palette.accent;
    ctx.lineWidth = thickness;
    ctx.lineCap = 'round';
    ctx.stroke();
  }

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = palette.ink;
  ctx.font = `900 ${Math.round(r * 0.45)}px ${monoFont}`;
  ctx.fillText(donut.centerValue, cx, cy - 12);
  ctx.fillStyle = palette.muted;
  ctx.font = `700 ${Math.round(r * 0.17)}px ${displayFont}`;
  ctx.fillText(pickLoc(donut.centerLabel, lang).toUpperCase(), cx, cy + r * 0.30);
  ctx.restore();

  const legX = isHorizontal ? x + w * 0.56 : x + 36;
  const legY = isHorizontal ? y + h / 2 - (donut.segments.length * 54) / 2 : cy + r + 40;
  const legW = isHorizontal ? w * 0.39 : w - 72;

  donut.segments.forEach((seg, idx) => {
    const sy = isHorizontal ? legY + idx * 58 : legY + idx * 48;
    if (sy + 40 > y + h) return;
    drawRoundedRect(ctx, legX, sy, legW, 42, 12);
    ctx.fillStyle = palette.surfaceElevated;
    ctx.fill();

    ctx.beginPath();
    ctx.arc(legX + 22, sy + 21, 7, 0, Math.PI * 2);
    ctx.fillStyle = seg.color;
    ctx.fill();

    ctx.textBaseline = 'middle';
    ctx.fillStyle = palette.ink;
    ctx.font = `600 22px ${bodyFont}`;
    ctx.fillText(pickLoc(seg.label, lang), legX + 42, sy + 21);

    ctx.save();
    ctx.textAlign = 'right';
    ctx.fillStyle = seg.color;
    ctx.font = `800 24px ${monoFont}`;
    ctx.fillText(formatNumerals(String(seg.value), useDevanagari), legX + legW - 20, sy + 21);
    ctx.restore();
  });
  ctx.textBaseline = 'top';
}

/**
 * 3. Clean Editorial 5/6-Axis Radar Chart
 */
function drawRadarChart(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  radar: WrappedRadarViz,
  palette: WrappedThemePalette,
  lang: LanguageCode,
  bodyFont: string,
  monoFont: string
) {
  drawRoundedRect(ctx, x, y, w, h, 24);
  ctx.fillStyle = palette.surface;
  ctx.fill();

  const axes = radar.axes;
  const n = axes.length;
  if (n < 3) return;

  const cx = x + w / 2;
  const cy = y + h * 0.47;
  const maxR = Math.min(w * 0.30, h * 0.34);

  const pt = (axisIdx: number, pct: number) => {
    const angle = -Math.PI / 2 + (axisIdx / n) * Math.PI * 2;
    const rad = (Math.max(8, Math.min(100, pct)) / 100) * maxR;
    return { px: cx + Math.cos(angle) * rad, py: cy + Math.sin(angle) * rad };
  };

  ctx.save();
  [25, 50, 75, 100].forEach((ring) => {
    ctx.beginPath();
    for (let i = 0; i < n; i++) {
      const p = pt(i, ring);
      if (i === 0) ctx.moveTo(p.px, p.py);
      else ctx.lineTo(p.px, p.py);
    }
    ctx.closePath();
    ctx.strokeStyle = palette.isLight ? 'rgba(0,0,0,0.10)' : 'rgba(255,255,255,0.10)';
    ctx.lineWidth = ring === 100 ? 1.6 : 1;
    ctx.stroke();
  });

  for (let i = 0; i < n; i++) {
    const outer = pt(i, 100);
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(outer.px, outer.py);
    ctx.strokeStyle = palette.isLight ? 'rgba(0,0,0,0.08)' : 'rgba(255,255,255,0.08)';
    ctx.lineWidth = 1;
    ctx.stroke();

    const lbl = pt(i, 124);
    ctx.fillStyle = palette.ink;
    ctx.font = `700 22px ${bodyFont}`;
    ctx.textAlign = Math.abs(lbl.px - cx) < 20 ? 'center' : lbl.px > cx ? 'left' : 'right';
    ctx.textBaseline = 'middle';
    ctx.fillText(axes[i].label, lbl.px, lbl.py);
  }

  if (axes.some((a) => typeof a.avgPct === 'number')) {
    ctx.beginPath();
    axes.forEach((a, i) => {
      const p = pt(i, a.avgPct ?? 50);
      if (i === 0) ctx.moveTo(p.px, p.py);
      else ctx.lineTo(p.px, p.py);
    });
    ctx.closePath();
    ctx.setLineDash([7, 6]);
    ctx.strokeStyle = palette.accent2;
    ctx.lineWidth = 2.5;
    ctx.stroke();
    ctx.setLineDash([]);
  }

  ctx.beginPath();
  axes.forEach((a, i) => {
    const p = pt(i, a.teamPct);
    if (i === 0) ctx.moveTo(p.px, p.py);
    else ctx.lineTo(p.px, p.py);
  });
  ctx.closePath();
  ctx.fillStyle = palette.pillBg;
  ctx.fill();
  ctx.strokeStyle = palette.accent;
  ctx.lineWidth = 3.5;
  ctx.stroke();

  axes.forEach((a, i) => {
    const p = pt(i, a.teamPct);
    ctx.beginPath();
    ctx.arc(p.px, p.py, 7, 0, Math.PI * 2);
    ctx.fillStyle = palette.accentBright;
    ctx.fill();
  });

  if (radar.legendPrimary) {
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'center';
    ctx.font = `700 20px ${monoFont}`;
    ctx.fillStyle = palette.muted;
    const legText = radar.legendSecondary
      ? `● ${pickLoc(radar.legendPrimary, lang)}     ┄ ${pickLoc(radar.legendSecondary, lang)}`
      : `● ${pickLoc(radar.legendPrimary, lang)}`;
    ctx.fillText(legText, cx, y + h - 28);
  }
  ctx.restore();
}

/**
 * 4. Smooth Area Sparkline Wave
 */
function drawSparklineAreaChart(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  spark: WrappedSparklineViz,
  palette: WrappedThemePalette,
  monoFont: string
) {
  drawRoundedRect(ctx, x, y, w, h, 24);
  ctx.fillStyle = palette.surface;
  ctx.fill();

  const pts = spark.points;
  if (pts.length === 0) return;

  const padX = 52;
  const padTop = 56;
  const padBot = 54;
  const plotW = w - padX * 2;
  const plotH = h - padTop - padBot;
  const maxVal = Math.max(10, ...pts.map((p) => p.value));

  ctx.save();
  ctx.strokeStyle = palette.isLight ? 'rgba(0,0,0,0.07)' : 'rgba(255,255,255,0.07)';
  ctx.lineWidth = 1;
  [0, 0.5, 1].forEach((f) => {
    const gy = y + padTop + plotH * (1 - f);
    ctx.beginPath();
    ctx.moveTo(x + padX, gy);
    ctx.lineTo(x + padX + plotW, gy);
    ctx.stroke();
  });

  const coords = pts.map((p, idx) => ({
    cx: x + padX + (pts.length === 1 ? plotW / 2 : (idx / (pts.length - 1)) * plotW),
    cy: y + padTop + plotH * (1 - p.value / maxVal),
    label: p.label,
  }));

  if (coords.length >= 2) {
    ctx.beginPath();
    ctx.moveTo(coords[0].cx, y + padTop + plotH);
    ctx.lineTo(coords[0].cx, coords[0].cy);
    for (let i = 1; i < coords.length; i++) {
      const prev = coords[i - 1];
      const cur = coords[i];
      const midX = (prev.cx + cur.cx) / 2;
      ctx.bezierCurveTo(midX, prev.cy, midX, cur.cy, cur.cx, cur.cy);
    }
    ctx.lineTo(coords[coords.length - 1].cx, y + padTop + plotH);
    ctx.closePath();
    const ag = ctx.createLinearGradient(0, y + padTop, 0, y + padTop + plotH);
    ag.addColorStop(0, palette.glow1);
    ag.addColorStop(1, 'transparent');
    ctx.fillStyle = ag;
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(coords[0].cx, coords[0].cy);
    for (let i = 1; i < coords.length; i++) {
      const prev = coords[i - 1];
      const cur = coords[i];
      const midX = (prev.cx + cur.cx) / 2;
      ctx.bezierCurveTo(midX, prev.cy, midX, cur.cy, cur.cx, cur.cy);
    }
    ctx.strokeStyle = palette.accent;
    ctx.lineWidth = 4.5;
    ctx.stroke();
  }

  coords.forEach((c, idx) => {
    ctx.beginPath();
    ctx.arc(c.cx, c.cy, 7, 0, Math.PI * 2);
    ctx.fillStyle = palette.accentBright;
    ctx.fill();

    if (coords.length <= 8 || idx % 2 === 0 || idx === coords.length - 1) {
      ctx.fillStyle = palette.muted;
      ctx.font = `700 19px ${monoFont}`;
      ctx.textAlign = 'center';
      ctx.fillText(c.label, c.cx, y + padTop + plotH + 18);
    }
  });

  if (spark.peakLabel) {
    ctx.textAlign = 'right';
    ctx.fillStyle = palette.accent;
    ctx.font = `800 22px ${monoFont}`;
    ctx.fillText(`▲ ${spark.peakLabel}`, x + w - 28, y + 20);
  }
  ctx.restore();
}

/**
 * 5. Vertical Histogram / Mastery Towers
 */
function drawHistogramBars(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  hist: WrappedHistogramViz,
  palette: WrappedThemePalette,
  monoFont: string
) {
  drawRoundedRect(ctx, x, y, w, h, 24);
  ctx.fillStyle = palette.surface;
  ctx.fill();

  const bars = hist.bars;
  if (bars.length === 0) return;

  const padX = 48;
  const padTop = 64;
  const padBot = 62;
  const plotW = w - padX * 2;
  const plotH = h - padTop - padBot;
  const maxVal = Math.max(1, ...bars.map((b) => b.value));
  const gap = 28;
  const barW = (plotW - gap * (bars.length - 1)) / bars.length;

  ctx.save();
  bars.forEach((b, idx) => {
    const bx = x + padX + idx * (barW + gap);
    const bh = Math.max(24, (b.value / maxVal) * plotH);
    const by = y + padTop + plotH - bh;

    drawRoundedRect(ctx, bx, y + padTop, barW, plotH, 16);
    ctx.fillStyle = palette.isLight ? 'rgba(0,0,0,0.04)' : 'rgba(255,255,255,0.04)';
    ctx.fill();

    drawRoundedRect(ctx, bx, by, barW, bh, 16);
    const bg = ctx.createLinearGradient(bx, by, bx, y + padTop + plotH);
    bg.addColorStop(0, b.accent ? palette.accentBright : palette.accent2);
    bg.addColorStop(1, b.accent ? `${palette.accent}55` : `${palette.accent2}33`);
    ctx.fillStyle = bg;
    ctx.fill();

    ctx.textAlign = 'center';
    ctx.fillStyle = palette.ink;
    ctx.font = `900 28px ${monoFont}`;
    ctx.fillText(b.displayValue, bx + barW / 2, Math.max(y + 20, by - 38));

    ctx.fillStyle = palette.muted;
    ctx.font = `700 22px ${monoFont}`;
    ctx.fillText(b.label, bx + barW / 2, y + padTop + plotH + 20);
  });
  ctx.restore();
}

/**
 * 6. Glowing Streak Orb Timeline
 */
function drawStreakOrbs(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  orbs: WrappedStreakOrb[],
  palette: WrappedThemePalette,
  monoFont: string
) {
  drawRoundedRect(ctx, x, y, w, h, 20);
  ctx.fillStyle = palette.surface;
  ctx.fill();

  if (orbs.length === 0) return;
  const cy = y + h * 0.44;
  const padX = 52;
  const span = w - padX * 2;
  const step = orbs.length === 1 ? 0 : span / (orbs.length - 1);
  const r = Math.min(20, Math.max(12, step * 0.32));

  ctx.save();
  ctx.beginPath();
  ctx.moveTo(x + padX, cy);
  ctx.lineTo(x + w - padX, cy);
  ctx.strokeStyle = palette.hairline;
  ctx.lineWidth = 2.5;
  ctx.stroke();

  orbs.forEach((orb, idx) => {
    const ox = orbs.length === 1 ? x + w / 2 : x + padX + idx * step;
    if (orb.isPeakStreak) {
      const g = ctx.createRadialGradient(ox, cy, 2, ox, cy, r * 2.2);
      g.addColorStop(0, palette.glow1);
      g.addColorStop(1, 'transparent');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(ox, cy, r * 2.2, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.beginPath();
    ctx.arc(ox, cy, r, 0, Math.PI * 2);
    ctx.fillStyle = orb.hit ? (orb.isPeakStreak ? palette.accent : '#10B981') : '#475569';
    ctx.fill();

    ctx.fillStyle = palette.muted;
    ctx.font = `700 17px ${monoFont}`;
    ctx.textAlign = 'center';
    ctx.fillText(orb.label, ox, cy + r + 14);
  });
  ctx.restore();
}

/**
 * 7. Editorial Persona Crest Showcase (Borderless, zero empty void, bespoke vector glyph + quote + generous pills!)
 */
function drawPersonaShowcase(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  persona: WrappedPersonaInfo,
  palette: WrappedThemePalette,
  lang: LanguageCode,
  displayFont: string,
  bodyFont: string,
  compact = false
) {
  const cx = x + w / 2;
  const crestY = compact ? y + h * 0.44 : y + h * 0.36;
  const crestR = Math.min(w * 0.22, h * (compact ? 0.30 : 0.23), 156);

  ctx.save();
  // Dramatic sunburst radial rays behind crest
  const rays = 24;
  ctx.strokeStyle = persona.accentHex;
  ctx.globalAlpha = 0.14;
  ctx.lineWidth = 2;
  for (let i = 0; i < rays; i++) {
    const a = (i / rays) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * crestR * 1.15, crestY + Math.sin(a) * crestR * 1.15);
    ctx.lineTo(cx + Math.cos(a) * crestR * 1.95, crestY + Math.sin(a) * crestR * 1.95);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;

  // Layered radial aura
  const aura = ctx.createRadialGradient(cx, crestY, 12, cx, crestY, crestR * 2.1);
  aura.addColorStop(0, `${persona.accentHex}38`);
  aura.addColorStop(0.55, `${persona.accentHex}12`);
  aura.addColorStop(1, 'transparent');
  ctx.fillStyle = aura;
  ctx.beginPath();
  ctx.arc(cx, crestY, crestR * 2.1, 0, Math.PI * 2);
  ctx.fill();

  // Concentric architectural rings
  ctx.beginPath();
  ctx.arc(cx, crestY, crestR * 1.24, 0, Math.PI * 2);
  ctx.strokeStyle = `${persona.accentHex}66`;
  ctx.lineWidth = 1.8;
  ctx.stroke();

  ctx.beginPath();
  ctx.setLineDash([6, 10]);
  ctx.arc(cx, crestY, crestR * 1.44, 0, Math.PI * 2);
  ctx.strokeStyle = `${persona.accentHex}44`;
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.setLineDash([]);

  // Sculpted Medallion Disc
  ctx.beginPath();
  ctx.arc(cx, crestY, crestR, 0, Math.PI * 2);
  const discGrad = ctx.createLinearGradient(cx - crestR, crestY - crestR, cx + crestR, crestY + crestR);
  discGrad.addColorStop(0, palette.surfaceElevated);
  discGrad.addColorStop(1, palette.bgEnd);
  ctx.fillStyle = discGrad;
  ctx.fill();
  ctx.strokeStyle = persona.accentHex;
  ctx.lineWidth = 3.5;
  ctx.stroke();

  // Crisp Bespoke Vector Illustration (NO OS Emoji!)
  drawVectorPersonaGlyph(ctx, persona.id, cx, crestY, crestR * 0.54, persona.accentHex, palette.accentBright);

  // Editorial Tagline Quote directly below crest (fills vertical rhythm naturally!)
  if (!compact) {
    const quoteY = crestY + crestR * 1.58;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.fillStyle = palette.ink;
    ctx.font = `italic 600 30px ${bodyFont}`;
    const qLines = wrapCanvasText(ctx, `“${pickLoc(persona.tagline, lang)}”`, w - 80, 2);
    qLines.forEach((ql, li) => ctx.fillText(ql, cx, quoteY + li * 40));
  }

  // 3 Generous, Readable Signature Trait Pills (24px font, 54px height!)
  const traits = persona.traits || [];
  const pillH = compact ? 46 : 56;
  const pillY = y + h - pillH - 12;
  const pillGap = 14;
  const pillW = (w - pillGap * Math.max(0, traits.length - 1)) / Math.max(1, traits.length);

  traits.forEach((tr, idx) => {
    const px = x + idx * (pillW + pillGap);
    drawRoundedRect(ctx, px, pillY, pillW, pillH, pillH / 2);
    ctx.fillStyle = `${persona.accentHex}20`;
    ctx.fill();
    ctx.strokeStyle = `${persona.accentHex}66`;
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = palette.ink;
    ctx.font = `700 ${compact ? 20 : 23}px ${displayFont}`;
    ctx.fillText(pickLoc(tr, lang), px + pillW / 2, pillY + pillH / 2 + 1);
  });
  ctx.restore();
}

/**
 * 8. Official 6-Medallion Stage Honors Grid
 */
function drawAwardsGrid(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  awards: WrappedAwardBadge[],
  palette: WrappedThemePalette,
  lang: LanguageCode,
  displayFont: string,
  bodyFont: string,
  monoFont: string
) {
  const cols = 2;
  const rows = Math.ceil(awards.length / cols);
  const gap = 18;
  const cellW = (w - gap * (cols - 1)) / cols;
  const cellH = (h - gap * (rows - 1)) / rows;

  awards.slice(0, 6).forEach((aw, idx) => {
    const col = idx % cols;
    const row = Math.floor(idx / cols);
    const cx = x + col * (cellW + gap);
    const cy = y + row * (cellH + gap);

    drawRoundedRect(ctx, cx, cy, cellW, cellH, 20);
    ctx.fillStyle = palette.surfaceElevated;
    ctx.fill();

    // Left vertical gold bar
    drawRoundedRect(ctx, cx, cy + 20, 5, cellH - 40, 3);
    ctx.fillStyle = palette.accent;
    ctx.fill();

    ctx.fillStyle = palette.accent;
    ctx.font = `800 20px ${displayFont}`;
    ctx.fillText(pickLoc(aw.title, lang).toUpperCase(), cx + 24, cy + 22);

    ctx.fillStyle = palette.ink;
    ctx.font = `800 28px ${bodyFont}`;
    const wLines = wrapCanvasText(ctx, aw.winner, cellW - 44, 2);
    wLines.forEach((wl, li) => ctx.fillText(wl, cx + 24, cy + 56 + li * 34));

    ctx.fillStyle = palette.accent2;
    ctx.font = `800 24px ${monoFont}`;
    ctx.fillText(aw.metric, cx + 24, cy + cellH - 42);
  });
}

/**
 * 9. Cast of Team Personalities Collector Grid
 */
function drawArchetypeCastGrid(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  cast: WrappedArchetypeCastItem[],
  palette: WrappedThemePalette,
  lang: LanguageCode,
  displayFont: string,
  bodyFont: string,
  monoFont: string
) {
  const cols = 2;
  const rows = Math.max(1, Math.ceil(cast.length / cols));
  const gap = 18;
  const cellW = (w - gap * (cols - 1)) / cols;
  const cellH = Math.min(210, (h - gap * (rows - 1)) / rows);

  cast.slice(0, 6).forEach((item, idx) => {
    const col = idx % cols;
    const row = Math.floor(idx / cols);
    const cx = x + col * (cellW + gap);
    const cy = y + row * (cellH + gap);

    drawRoundedRect(ctx, cx, cy, cellW, cellH, 20);
    ctx.fillStyle = palette.surfaceElevated;
    ctx.fill();

    drawRoundedRect(ctx, cx, cy + 18, 5, cellH - 36, 3);
    ctx.fillStyle = item.accentHex;
    ctx.fill();

    ctx.fillStyle = item.accentHex;
    ctx.font = `800 20px ${displayFont}`;
    ctx.fillText(pickLoc(item.personaTitle, lang).slice(0, 26), cx + 24, cy + 22);

    ctx.fillStyle = palette.ink;
    ctx.font = `800 26px ${bodyFont}`;
    const tLines = wrapCanvasText(ctx, item.teamName, cellW - 44, 2);
    tLines.forEach((tl, li) => ctx.fillText(tl, cx + 24, cy + 56 + li * 32));

    ctx.fillStyle = palette.muted;
    ctx.font = `700 21px ${monoFont}`;
    ctx.fillText(item.stat, cx + 24, cy + cellH - 40);
  });
}

/**
 * 10. Clean Ranked Gradient Bars
 */
function drawRankedBars(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  bars: WrappedBarItem[],
  palette: WrappedThemePalette,
  bodyFont: string,
  monoFont: string
) {
  drawRoundedRect(ctx, x, y, w, h, 24);
  ctx.fillStyle = palette.surface;
  ctx.fill();

  const items = bars.slice(0, 5);
  if (items.length === 0) return;
  const pad = 30;
  const rowH = (h - pad * 2) / items.length;

  items.forEach((b, idx) => {
    const ry = y + pad + idx * rowH;
    ctx.fillStyle = palette.ink;
    ctx.font = `700 24px ${bodyFont}`;
    ctx.fillText(b.label.slice(0, 30), x + pad, ry + 2);

    ctx.save();
    ctx.textAlign = 'right';
    ctx.fillStyle = idx === 0 ? palette.accentBright : palette.accent2;
    ctx.font = `800 24px ${monoFont}`;
    ctx.fillText(b.valueText + (b.subText ? ` · ${b.subText}` : ''), x + w - pad, ry + 2);
    ctx.restore();

    const trackY = ry + 38;
    const trackW = w - pad * 2;
    const trackH = 18;
    drawRoundedRect(ctx, x + pad, trackY, trackW, trackH, 9);
    ctx.fillStyle = palette.isLight ? 'rgba(0,0,0,0.07)' : 'rgba(255,255,255,0.08)';
    ctx.fill();

    const fillW = Math.max(18, (Math.min(100, Math.max(4, b.valuePct)) / 100) * trackW);
    drawRoundedRect(ctx, x + pad, trackY, fillW, trackH, 9);
    const bg = ctx.createLinearGradient(x + pad, trackY, x + pad + fillW, trackY);
    bg.addColorStop(0, idx === 0 ? palette.accent : palette.accent2);
    bg.addColorStop(1, idx === 0 ? palette.accentBright : palette.accent3);
    ctx.fillStyle = bg;
    ctx.fill();
  });
}

/**
 * 11. Round & Match Chronicle Timeline
 */
function drawJourneyTimeline(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  rows: Array<{ label: string; detail: string; badge: string }>,
  palette: WrappedThemePalette,
  bodyFont: string,
  monoFont: string
) {
  const items = rows.slice(0, 5);
  if (items.length === 0) return;
  const gap = 18;
  const rowH = Math.min(120, (h - gap * (items.length - 1)) / items.length);

  ctx.save();
  ctx.beginPath();
  ctx.moveTo(x + 28, y + rowH / 2);
  ctx.lineTo(x + 28, y + (items.length - 1) * (rowH + gap) + rowH / 2);
  ctx.strokeStyle = palette.hairline;
  ctx.lineWidth = 3;
  ctx.stroke();

  items.forEach((r, idx) => {
    const ry = y + idx * (rowH + gap);
    ctx.beginPath();
    ctx.arc(x + 28, ry + rowH / 2, 10, 0, Math.PI * 2);
    ctx.fillStyle = palette.accent;
    ctx.fill();

    const cx = x + 64;
    const cw = w - 64;
    drawRoundedRect(ctx, cx, ry, cw, rowH, 18);
    ctx.fillStyle = palette.surfaceElevated;
    ctx.fill();

    ctx.fillStyle = palette.ink;
    ctx.font = `800 26px ${bodyFont}`;
    ctx.fillText(r.label.slice(0, 32), cx + 26, ry + 20);

    ctx.fillStyle = palette.muted;
    ctx.font = `600 21px ${bodyFont}`;
    ctx.fillText(r.detail, cx + 26, ry + 58);

    ctx.save();
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = palette.accentBright;
    ctx.font = `900 28px ${monoFont}`;
    ctx.fillText(r.badge, cx + cw - 26, ry + rowH / 2);
    ctx.restore();
  });
  ctx.restore();
}

/**
 * Metallic Gradient Giant Hero Stat Showcase (Borderless sunburst — zero clunky box!)
 */
function drawHeroSpotlight(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  metric: string,
  label: string,
  palette: WrappedThemePalette,
  displayFont: string,
  monoFont: string
) {
  const cx = x + w / 2;
  const cy = y + h / 2;
  const ringR = Math.min(w * 0.36, h * 0.42);

  ctx.save();
  // Soft inner radial spotlight
  const sg = ctx.createRadialGradient(cx, cy, 10, cx, cy, ringR * 1.45);
  sg.addColorStop(0, palette.glow1);
  sg.addColorStop(1, 'transparent');
  ctx.fillStyle = sg;
  ctx.beginPath();
  ctx.arc(cx, cy, ringR * 1.45, 0, Math.PI * 2);
  ctx.fill();

  // Thin editorial orbital rings
  ctx.strokeStyle = palette.hairline;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(cx, cy, ringR, 0, Math.PI * 2);
  ctx.stroke();

  ctx.setLineDash([6, 12]);
  ctx.beginPath();
  ctx.arc(cx, cy, ringR * 1.18, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);

  // Metallic Gradient Giant Numeral
  const metricSize = Math.min(184, Math.max(88, Math.round(h * 0.38)));
  const mg = ctx.createLinearGradient(cx, cy - metricSize * 0.6, cx, cy + metricSize * 0.5);
  mg.addColorStop(0, palette.accentBright);
  mg.addColorStop(1, palette.accent);

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = mg;
  ctx.font = `900 ${metricSize}px ${monoFont}`;
  ctx.fillText(metric.replace(/🔥/g, ''), cx, cy - 18);

  if (label) {
    ctx.fillStyle = palette.ink;
    ctx.font = `700 ${Math.min(32, Math.max(22, Math.round(h * 0.08)))}px ${displayFont}`;
    ctx.fillText(label, cx, cy + metricSize * 0.58);
  }
  ctx.restore();
}

/**
 * Draws a complete Swiss-editorial PrashnaManjusha Wrapped poster onto any HTMLCanvasElement.
 */
export function drawWrappedCardToCanvas(
  canvas: HTMLCanvasElement,
  card: WrappedCardData,
  config: WrappedExportConfig,
  images: LoadedWrappedBrandingImages = {}
): void {
  const { width: W, height: H } = WRAPPED_DIMENSIONS[config.aspect];
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const palette = WRAPPED_THEMES[config.themeId] || WRAPPED_THEMES.OBSIDIAN_BRASS;
  const lang = config.language;
  const isStory = config.aspect === 'STORY_9_16';
  const isWide = config.aspect === 'SLIDE_16_9';
  const displayFont = `'Plus Jakarta Sans', 'Anek Devanagari', 'Inter', sans-serif`;
  const bodyFont = `'Inter', 'Anek Devanagari', sans-serif`;
  const monoFont = `'JetBrains Mono', 'Anek Devanagari', monospace`;

  ctx.textBaseline = 'top';

  // 1. Editorial Backdrop
  drawEditorialBackdrop(ctx, W, H, palette, card, displayFont);

  const pad = isWide ? 86 : 78;
  const contentX = pad;
  const contentW = W - pad * 2;
  const footerReserve = config.showFooterStamp ? 104 : 60;
  let cursorY = pad - 6;

  // 2. Top Branding Header (School Emblem + Organization + Dr. Pandurang Navandar Tribute)
  const headerH = isStory ? 98 : 78;
  const logoR = isStory ? 38 : 30;
  let leftTextX = contentX;

  if (config.showSchoolLogo && images.schoolLogo) {
    drawCircularImage(ctx, images.schoolLogo, contentX + logoR, cursorY + logoR, logoR, palette.accent);
    leftTextX = contentX + logoR * 2 + 18;
  }

  // Clean Eyebrow Tag (No heavy border box — crisp typographic overline with accent dot!)
  ctx.fillStyle = palette.accent;
  ctx.font = `800 ${isStory ? 23 : 19}px ${displayFont}`;
  ctx.fillText(`●  ${pickLoc(card.eyebrow, lang).toUpperCase()}`, leftTextX, cursorY + 8);

  if (config.showSchoolName) {
    ctx.fillStyle = palette.muted;
    ctx.font = `600 ${isStory ? 22 : 19}px ${bodyFont}`;
    ctx.fillText((card.schoolName || card.organizationName).slice(0, 44), leftTextX, cursorY + 42);
  }

  if (config.showPresidentTribute && images.presidentPortrait) {
    const px = contentX + contentW - logoR;
    const py = cursorY + logoR;
    drawCircularImage(ctx, images.presidentPortrait, px, py, logoR, palette.accent);
    const tributeName =
      lang === 'mr'
        ? 'कै. डॉ. पांडुरंग नावंदर'
        : lang === 'hi'
          ? 'स्व. डॉ. पांडुरंग नावंदर'
          : 'Late Dr. Pandurang Navandar';
    ctx.save();
    ctx.textAlign = 'right';
    ctx.fillStyle = palette.muted;
    ctx.font = `600 ${isStory ? 19 : 17}px ${bodyFont}`;
    ctx.fillText(tributeName, px - logoR - 14, py - 10);
    ctx.restore();
  }

  cursorY += headerH + 14;

  // Thin editorial hairline under header
  ctx.strokeStyle = palette.hairline;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(contentX, cursorY);
  ctx.lineTo(contentX + contentW, cursorY);
  ctx.stroke();
  cursorY += isStory ? 28 : 18;

  // 3. Student Spotlight Ribbon (if selected)
  if (card.spotlightStudentName) {
    drawRoundedRect(ctx, contentX, cursorY, contentW, 58, 29);
    ctx.fillStyle = palette.pillBg;
    ctx.fill();
    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = palette.accentBright;
    ctx.font = `800 26px ${displayFont}`;
    ctx.fillText(`${card.spotlightStudentName}  ·  ${card.teamName || ''}`, contentX + contentW / 2, cursorY + 30);
    ctx.restore();
    cursorY += 74;
  }

  // 4. Bold Editorial Display Headline & Subheadline
  const headlineSize = isStory ? 68 : isWide ? 52 : 48;
  ctx.fillStyle = palette.ink;
  ctx.font = `900 ${headlineSize}px ${displayFont}`;
  const cleanHead = pickLoc(card.headline, lang).replace(/[🏆⚡🦅🔥]/g, '').trim();
  const headLines = wrapCanvasText(ctx, cleanHead, contentW, 2);
  headLines.forEach((ln) => {
    ctx.fillText(ln, contentX, cursorY);
    cursorY += headlineSize * 1.14;
  });

  const subText = pickLoc(card.subheadline, lang);
  if (subText) {
    ctx.fillStyle = palette.muted;
    ctx.font = `500 ${isStory ? 28 : 22}px ${bodyFont}`;
    const subLines = wrapCanvasText(ctx, subText, contentW, 2);
    subLines.forEach((ln) => {
      ctx.fillText(ln, contentX, cursorY + 4);
      cursorY += isStory ? 38 : 30;
    });
  }

  cursorY += isStory ? 24 : 16;

  // Compute exact remaining height for Primary Visualization Zone
  const hasStats = config.showRankAndPoints && card.stats && card.stats.length > 0;
  const hasMembers = config.showMemberNames && card.memberNames && card.memberNames.length > 0;
  const hasQuote = !!card.editorialQuote && card.kind === 'EVENT_COVER';

  const statsBlockH = hasStats
    ? (card.stats!.length > 2 && !isWide ? (isStory ? 276 : 196) : (isStory ? 138 : 112))
    : 0;
  const memberBlockH = hasMembers ? 64 : 0;
  const quoteBlockH = hasQuote ? 92 : 0;

  const bottomReserved =
    footerReserve +
    statsBlockH +
    memberBlockH +
    quoteBlockH +
    (hasStats ? 24 : 0) +
    (hasMembers ? 16 : 0) +
    (hasQuote ? 18 : 0);
  const vizAvailH = Math.max(220, H - cursorY - bottomReserved);

  // 5. PRIMARY VISUALIZATION ZONE
  if (card.kind === 'CHAMPIONS_PODIUM' && card.podium && card.podium.length > 0) {
    drawPodiumSculpture(ctx, contentX, cursorY, contentW, vizAvailH, card.podium, palette, config.useDevanagariNumerals, displayFont, bodyFont, monoFont);
  } else if (card.kind === 'ACCURACY_AND_HEAT' && card.donut && card.sparkline) {
    if (isWide) {
      const halfW = (contentW - 24) / 2;
      drawDonutGauge(ctx, contentX, cursorY, halfW, vizAvailH, card.donut, palette, lang, config.useDevanagariNumerals, displayFont, bodyFont, monoFont);
      drawSparklineAreaChart(ctx, contentX + halfW + 24, cursorY, halfW, vizAvailH, card.sparkline, palette, monoFont);
    } else {
      const topH = vizAvailH * 0.56;
      drawDonutGauge(ctx, contentX, cursorY, contentW, topH, card.donut, palette, lang, config.useDevanagariNumerals, displayFont, bodyFont, monoFont);
      drawSparklineAreaChart(ctx, contentX, cursorY + topH + 20, contentW, vizAvailH - topH - 20, card.sparkline, palette, monoFont);
    }
  } else if (card.kind === 'TEAM_RADAR_SKILLS' && card.radar) {
    drawRadarChart(ctx, contentX, cursorY, contentW, vizAvailH, card.radar, palette, lang, bodyFont, monoFont);
  } else if (card.kind === 'SUBJECT_BATTLEFIELD' && card.radar && card.bars && card.bars.length > 0) {
    if (isWide) {
      const halfW = (contentW - 24) / 2;
      drawRadarChart(ctx, contentX, cursorY, halfW, vizAvailH, card.radar, palette, lang, bodyFont, monoFont);
      drawRankedBars(ctx, contentX + halfW + 24, cursorY, halfW, vizAvailH, card.bars, palette, bodyFont, monoFont);
    } else {
      const topH = vizAvailH * 0.52;
      drawRadarChart(ctx, contentX, cursorY, contentW, topH, card.radar, palette, lang, bodyFont, monoFont);
      drawRankedBars(ctx, contentX, cursorY + topH + 20, contentW, vizAvailH - topH - 20, card.bars, palette, bodyFont, monoFont);
    }
  } else if ((card.kind === 'SPEED_DEMONS' || card.kind === 'DIFFICULTY_CONQUEST') && card.histogram) {
    if (card.heroMetric && isStory) {
      const heroH = 260;
      drawHeroSpotlight(ctx, contentX, cursorY, contentW, heroH, card.heroMetric, pickLoc(card.heroMetricLabel, lang), palette, displayFont, monoFont);
      drawHistogramBars(ctx, contentX, cursorY + heroH + 20, contentW, vizAvailH - heroH - 20, card.histogram, palette, monoFont);
    } else {
      drawHistogramBars(ctx, contentX, cursorY, contentW, vizAvailH, card.histogram, palette, monoFont);
    }
  } else if (card.kind === 'STEAL_MASTERS' && card.donut) {
    if (card.bars && card.bars.length > 0 && !isWide) {
      const topH = vizAvailH * 0.54;
      drawDonutGauge(ctx, contentX, cursorY, contentW, topH, card.donut, palette, lang, config.useDevanagariNumerals, displayFont, bodyFont, monoFont);
      drawRankedBars(ctx, contentX, cursorY + topH + 20, contentW, vizAvailH - topH - 20, card.bars, palette, bodyFont, monoFont);
    } else if (card.bars && card.bars.length > 0 && isWide) {
      const halfW = (contentW - 24) / 2;
      drawDonutGauge(ctx, contentX, cursorY, halfW, vizAvailH, card.donut, palette, lang, config.useDevanagariNumerals, displayFont, bodyFont, monoFont);
      drawRankedBars(ctx, contentX + halfW + 24, cursorY, halfW, vizAvailH, card.bars, palette, bodyFont, monoFont);
    } else {
      drawDonutGauge(ctx, contentX, cursorY, contentW, vizAvailH, card.donut, palette, lang, config.useDevanagariNumerals, displayFont, bodyFont, monoFont);
    }
  } else if (card.kind === 'STREAKS_AND_CLUTCH') {
    const heroH = card.streakOrbs && card.streakOrbs.length > 0 ? vizAvailH * 0.66 : vizAvailH;
    drawHeroSpotlight(ctx, contentX, cursorY, contentW, heroH, card.heroMetric || '0', pickLoc(card.heroMetricLabel, lang), palette, displayFont, monoFont);
    if (card.streakOrbs && card.streakOrbs.length > 0) {
      drawStreakOrbs(ctx, contentX, cursorY + heroH + 20, contentW, vizAvailH - heroH - 20, card.streakOrbs, palette, monoFont);
    }
  } else if (card.kind === 'TEAM_MOMENTUM' && card.sparkline) {
    const hasOrbs = card.streakOrbs && card.streakOrbs.length > 0;
    const sparkH = hasOrbs ? vizAvailH * 0.68 : vizAvailH;
    drawSparklineAreaChart(ctx, contentX, cursorY, contentW, sparkH, card.sparkline, palette, monoFont);
    if (hasOrbs) {
      drawStreakOrbs(ctx, contentX, cursorY + sparkH + 18, contentW, vizAvailH - sparkH - 18, card.streakOrbs!, palette, monoFont);
    }
  } else if (card.kind === 'TEAM_PERSONA' && card.persona && config.showPersonaBadge) {
    drawPersonaShowcase(ctx, contentX, cursorY, contentW, vizAvailH, card.persona, palette, lang, displayFont, bodyFont, false);
  } else if (card.kind === 'SUPERLATIVE_AWARDS' && card.awards) {
    drawAwardsGrid(ctx, contentX, cursorY, contentW, vizAvailH, card.awards, palette, lang, displayFont, bodyFont, monoFont);
  } else if (card.kind === 'TEAM_ARCHETYPES_GALLERY' && card.archetypeCast) {
    drawArchetypeCastGrid(ctx, contentX, cursorY, contentW, vizAvailH, card.archetypeCast, palette, lang, displayFont, bodyFont, monoFont);
  } else if (card.kind === 'TEAM_JOURNEY' && card.journeyRows) {
    drawJourneyTimeline(ctx, contentX, cursorY, contentW, vizAvailH, card.journeyRows, palette, bodyFont, monoFont);
  } else if (card.kind === 'EVENT_HERO_POSTER' && card.podium && card.donut) {
    if (isWide) {
      const leftW = contentW * 0.58;
      drawPodiumSculpture(ctx, contentX, cursorY, leftW, vizAvailH, card.podium, palette, config.useDevanagariNumerals, displayFont, bodyFont, monoFont);
      drawDonutGauge(ctx, contentX + leftW + 24, cursorY, contentW - leftW - 24, vizAvailH, card.donut, palette, lang, config.useDevanagariNumerals, displayFont, bodyFont, monoFont);
    } else {
      const topH = vizAvailH * 0.52;
      drawPodiumSculpture(ctx, contentX, cursorY, contentW, topH, card.podium, palette, config.useDevanagariNumerals, displayFont, bodyFont, monoFont);
      drawDonutGauge(ctx, contentX, cursorY + topH + 18, contentW, vizAvailH - topH - 18, card.donut, palette, lang, config.useDevanagariNumerals, displayFont, bodyFont, monoFont);
    }
  } else if (card.kind === 'TEAM_HERO_CARD' && card.persona) {
    if (isWide && card.radar) {
      const halfW = (contentW - 24) / 2;
      drawPersonaShowcase(ctx, contentX, cursorY, halfW, vizAvailH, card.persona, palette, lang, displayFont, bodyFont, true);
      drawRadarChart(ctx, contentX + halfW + 24, cursorY, halfW, vizAvailH, card.radar, palette, lang, bodyFont, monoFont);
    } else if (isStory && card.radar) {
      const topH = vizAvailH * 0.48;
      drawPersonaShowcase(ctx, contentX, cursorY, contentW, topH, card.persona, palette, lang, displayFont, bodyFont, true);
      drawRadarChart(ctx, contentX, cursorY + topH + 18, contentW, vizAvailH - topH - 18, card.radar, palette, lang, bodyFont, monoFont);
    } else {
      drawPersonaShowcase(ctx, contentX, cursorY, contentW, vizAvailH, card.persona, palette, lang, displayFont, bodyFont, true);
    }
  } else if (card.kind === 'TEAM_TELEMETRY' && card.donut) {
    drawDonutGauge(ctx, contentX, cursorY, contentW, vizAvailH, card.donut, palette, lang, config.useDevanagariNumerals, displayFont, bodyFont, monoFont);
  } else if (card.kind === 'TEAM_STANDING' && card.heroMetric) {
    const heroH = card.bars && card.bars.length > 0 ? vizAvailH * 0.58 : vizAvailH;
    drawHeroSpotlight(ctx, contentX, cursorY, contentW, heroH, card.heroMetric, pickLoc(card.heroMetricLabel, lang), palette, displayFont, monoFont);
    if (card.bars && card.bars.length > 0) {
      drawRankedBars(ctx, contentX, cursorY + heroH + 20, contentW, vizAvailH - heroH - 20, card.bars, palette, bodyFont, monoFont);
    }
  } else if (card.bars && card.bars.length > 0) {
    drawRankedBars(ctx, contentX, cursorY, contentW, vizAvailH, card.bars, palette, bodyFont, monoFont);
  } else if (card.heroMetric) {
    drawHeroSpotlight(ctx, contentX, cursorY, contentW, vizAvailH, card.heroMetric, pickLoc(card.heroMetricLabel, lang), palette, displayFont, monoFont);
  }

  cursorY += vizAvailH + 20;

  // 6. Editorial Pull-Quote Banner (Event Cover)
  if (hasQuote && card.editorialQuote) {
    drawRoundedRect(ctx, contentX, cursorY, contentW, quoteBlockH, 16);
    ctx.fillStyle = palette.surface;
    ctx.fill();
    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = palette.ink;
    ctx.font = `italic 600 ${isStory ? 26 : 21}px ${bodyFont}`;
    const qLines = wrapCanvasText(ctx, `“${pickLoc(card.editorialQuote, lang)}”`, contentW - 48, 2);
    qLines.forEach((ql, qi) =>
      ctx.fillText(ql, contentX + contentW / 2, cursorY + quoteBlockH / 2 + (qi - (qLines.length - 1) / 2) * 32)
    );
    ctx.restore();
    cursorY += quoteBlockH + 18;
  }

  // 7. Team Member Roster Strip (Borderless glass ribbon)
  if (hasMembers && card.memberNames) {
    drawRoundedRect(ctx, contentX, cursorY, contentW, memberBlockH, 14);
    ctx.fillStyle = palette.surface;
    ctx.fill();
    ctx.save();
    ctx.textBaseline = 'middle';
    ctx.fillStyle = palette.accent;
    ctx.font = `800 19px ${displayFont}`;
    ctx.fillText('TEAM ROSTER', contentX + 22, cursorY + memberBlockH / 2);
    ctx.fillStyle = palette.ink;
    ctx.font = `600 22px ${bodyFont}`;
    ctx.fillText(card.memberNames.join('  ·  ').slice(0, 52), contentX + 178, cursorY + memberBlockH / 2);
    ctx.restore();
    cursorY += memberBlockH + 16;
  }

  // 8. Bottom KPI Stats Ribbon (Clean borderless glass cells with left accent tick)
  if (hasStats && card.stats) {
    const cols = isWide ? card.stats.length : Math.min(2, card.stats.length);
    const rows = Math.ceil(card.stats.length / cols);
    const gap = 16;
    const cellW = (contentW - gap * (cols - 1)) / cols;
    const cellH = (statsBlockH - gap * (rows - 1)) / rows;

    card.stats.forEach((st, idx) => {
      const col = idx % cols;
      const row = Math.floor(idx / cols);
      const sx = contentX + col * (cellW + gap);
      const sy = cursorY + row * (cellH + gap);

      drawRoundedRect(ctx, sx, sy, cellW, cellH, 16);
      ctx.fillStyle = palette.surfaceElevated;
      ctx.fill();

      ctx.fillStyle = palette.muted;
      ctx.font = `700 ${isStory ? 21 : 18}px ${bodyFont}`;
      ctx.fillText(pickLoc(st.label, lang).toUpperCase(), sx + 24, sy + (isStory ? 22 : 16));

      ctx.fillStyle = idx === 0 ? palette.accentBright : palette.ink;
      const cleanVal = st.value.replace(/🔥/g, '');
      ctx.font = `900 ${cleanVal.length > 14 ? (isStory ? 28 : 22) : (isStory ? 46 : 36)}px ${monoFont}`;
      const valLines = wrapCanvasText(ctx, cleanVal, cellW - 48, 2);
      valLines.forEach((vl, vi) => ctx.fillText(vl, sx + 24, sy + (isStory ? 58 : 46) + vi * 32));
    });
  }

  // 9. Safe-Margin Editorial Footer Stamp (Strictly inside frame — ZERO corner collision!)
  if (config.showFooterStamp) {
    const fy = H - pad - 12;
    ctx.strokeStyle = palette.hairline;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(contentX, fy - 22);
    ctx.lineTo(contentX + contentW, fy - 22);
    ctx.stroke();

    ctx.fillStyle = palette.muted;
    ctx.font = `600 ${isWide ? 20 : 21}px ${bodyFont}`;
    const leftStamp = config.customFooterTagline?.trim() || `${card.quizTitle} · ${card.year}`;
    ctx.fillText(leftStamp.slice(0, 52), contentX, fy);

    ctx.save();
    ctx.textAlign = 'right';
    ctx.fillStyle = palette.accent;
    ctx.font = `800 ${isWide ? 20 : 21}px ${monoFont}`;
    ctx.fillText('PRASHNAMANJUSHA WRAPPED', contentX + contentW, fy);
    ctx.restore();
  }
}

export async function renderWrappedCardToPngBytes(
  card: WrappedCardData,
  config: WrappedExportConfig,
  images: LoadedWrappedBrandingImages = {}
): Promise<Uint8Array> {
  if (typeof document !== 'undefined' && (document as any).fonts?.ready) {
    await (document as any).fonts.ready;
  }
  const canvas = document.createElement('canvas');
  drawWrappedCardToCanvas(canvas, card, config, images);
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png', 1.0));
  if (!blob) throw new Error('Failed to encode PNG from canvas.');
  return new Uint8Array(await blob.arrayBuffer());
}

function slug(s: string): string {
  return s.replace(/[^a-zA-Z0-9\u0900-\u097F]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 40) || 'Card';
}

export async function exportWrappedCardsZip(params: {
  cards: WrappedCardData[];
  config: WrappedExportConfig;
  images: LoadedWrappedBrandingImages;
  folderName?: string;
  onProgress?: (done: number, total: number) => void;
}): Promise<Uint8Array> {
  const zip = new JSZip();
  const folder = params.folderName ? zip.folder(params.folderName) || zip : zip;
  const total = params.cards.length;
  for (let i = 0; i < total; i++) {
    const card = params.cards[i];
    const png = await renderWrappedCardToPngBytes(card, params.config, params.images);
    const fname = `${String(card.order).padStart(2, '0')}_${slug(card.kind)}.png`;
    folder.file(fname, png);
    params.onProgress?.(i + 1, total);
  }
  return zip.generateAsync({ type: 'uint8array', compression: 'DEFLATE' });
}

export type BulkTeamWrappedMode = 'HERO_PER_TEAM' | 'FULL_PACK_PER_TEAM' | 'STUDENT_SOUVENIR_CARDS';

export async function exportAllTeamsWrappedZip(params: {
  teamBundles: TeamWrappedBundle[];
  mode: BulkTeamWrappedMode;
  config: WrappedExportConfig;
  images: LoadedWrappedBrandingImages;
  onProgress?: (done: number, total: number) => void;
}): Promise<Uint8Array> {
  const zip = new JSZip();
  const tasks: Array<{ path: string; card: WrappedCardData }> = [];

  for (const bundle of params.teamBundles) {
    const tSlug = slug(bundle.team.teamName);
    const heroCard = bundle.cards[bundle.cards.length - 1];
    if (params.mode === 'HERO_PER_TEAM' && heroCard) {
      tasks.push({ path: `All_Teams_Wrapped/${String(bundle.rank).padStart(2, '0')}_${tSlug}_Wrapped.png`, card: heroCard });
    } else if (params.mode === 'FULL_PACK_PER_TEAM') {
      for (const c of bundle.cards) {
        tasks.push({
          path: `All_Teams_Full_Packs/${String(bundle.rank).padStart(2, '0')}_${tSlug}/${String(c.order).padStart(2, '0')}_${slug(c.kind)}.png`,
          card: c,
        });
      }
    } else if (params.mode === 'STUDENT_SOUVENIR_CARDS' && heroCard) {
      const members = bundle.team.members || [];
      if (members.length === 0) {
        tasks.push({ path: `Student_Souvenir_Cards/${tSlug}_Team_Card.png`, card: heroCard });
      } else {
        members.forEach((m, mIdx) => {
          tasks.push({
            path: `Student_Souvenir_Cards/${String(bundle.rank).padStart(2, '0')}_${tSlug}/${String(mIdx + 1).padStart(2, '0')}_${slug(m.fullName)}_${tSlug}.png`,
            card: { ...heroCard, spotlightStudentName: m.fullName },
          });
        });
      }
    }
  }

  for (let i = 0; i < tasks.length; i++) {
    const t = tasks[i];
    const png = await renderWrappedCardToPngBytes(t.card, params.config, params.images);
    zip.file(t.path, png);
    params.onProgress?.(i + 1, tasks.length);
  }
  return zip.generateAsync({ type: 'uint8array', compression: 'DEFLATE' });
}
