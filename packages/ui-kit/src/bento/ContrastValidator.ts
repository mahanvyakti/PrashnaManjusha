export interface RGBColor {
  r: number;
  g: number;
  b: number;
}

export interface ContrastCheckResult {
  ratio: number;
  passesAAA: boolean; // >= 7.0:1 required by FR-N-005 / EARS-N-006
  passesAA: boolean;  // >= 4.5:1
  foregroundHex: string;
  backgroundHex: string;
}

export interface BentoThemeTokens {
  id: 'HIGH_CONTRAST_DARK' | 'HIGH_CONTRAST_LIGHT';
  backgroundHex: string;
  cardSurfaceHex: string;
  cardBorderHex: string;
  primaryTextHex: string;
  secondaryTextHex: string;
  accentBrandHex: string;
  selectedTileBgHex: string;
  selectedTileTextHex: string;
  selectedTileBorderHex: string;
  correctTileBgHex: string;
  correctTileTextHex: string;
  correctTileBorderHex: string;
  wrongTileBgHex: string;
  wrongTileTextHex: string;
  wrongTileBorderHex: string;
}

export const HIGH_CONTRAST_DARK_THEME: BentoThemeTokens = {
  id: 'HIGH_CONTRAST_DARK',
  backgroundHex: '#0B0F19',
  cardSurfaceHex: '#131B2E',
  cardBorderHex: '#334155',
  primaryTextHex: '#F8FAFC',
  secondaryTextHex: '#CBD5E1',
  accentBrandHex: '#38BDF8',
  selectedTileBgHex: '#451A03',
  selectedTileTextHex: '#FEF3C7',
  selectedTileBorderHex: '#F59E0B',
  correctTileBgHex: '#064E3B',
  correctTileTextHex: '#ECFDF5',
  correctTileBorderHex: '#10B981',
  wrongTileBgHex: '#450A0A',
  wrongTileTextHex: '#FEF2F2',
  wrongTileBorderHex: '#EF4444',
};

export const HIGH_CONTRAST_LIGHT_THEME: BentoThemeTokens = {
  id: 'HIGH_CONTRAST_LIGHT',
  backgroundHex: '#F8FAFC',
  cardSurfaceHex: '#FFFFFF',
  cardBorderHex: '#475569',
  primaryTextHex: '#090D16',
  secondaryTextHex: '#1E293B',
  accentBrandHex: '#0369A1',
  selectedTileBgHex: '#FEF3C7',
  selectedTileTextHex: '#451A03',
  selectedTileBorderHex: '#D97706',
  correctTileBgHex: '#D1FAE5',
  correctTileTextHex: '#064E3B',
  correctTileBorderHex: '#059669',
  wrongTileBgHex: '#FEE2E2',
  wrongTileTextHex: '#450A0A',
  wrongTileBorderHex: '#DC2626',
};

export function parseHexColor(hex: string): RGBColor {
  const clean = hex.trim().replace(/^#/, '');
  if (clean.length === 3) {
    return {
      r: parseInt(clean[0] + clean[0], 16),
      g: parseInt(clean[1] + clean[1], 16),
      b: parseInt(clean[2] + clean[2], 16),
    };
  }
  if (clean.length === 6) {
    return {
      r: parseInt(clean.slice(0, 2), 16),
      g: parseInt(clean.slice(2, 4), 16),
      b: parseInt(clean.slice(4, 6), 16),
    };
  }
  throw new Error(`Invalid hex color: ${hex}`);
}

export function computeRelativeLuminance(color: RGBColor): number {
  const toLinear = (channel: number): number => {
    const sRGB = channel / 255;
    return sRGB <= 0.03928 ? sRGB / 12.92 : Math.pow((sRGB + 0.055) / 1.055, 2.4);
  };
  const R = toLinear(color.r);
  const G = toLinear(color.g);
  const B = toLinear(color.b);
  return 0.2126 * R + 0.7152 * G + 0.0722 * B;
}

/**
 * Computes WCAG 2.1 contrast ratio and validates AAA (>= 7.0:1) requirement
 * for hall projectors under ambient light (FR-N-005, EARS-N-006).
 */
export function validateContrastRatio(
  foregroundHex: string,
  backgroundHex: string
): ContrastCheckResult {
  const fg = parseHexColor(foregroundHex);
  const bg = parseHexColor(backgroundHex);
  const lum1 = computeRelativeLuminance(fg);
  const lum2 = computeRelativeLuminance(bg);
  const brightest = Math.max(lum1, lum2);
  const darkest = Math.min(lum1, lum2);
  const rawRatio = (brightest + 0.05) / (darkest + 0.05);
  const ratio = Math.round(rawRatio * 100) / 100;

  return {
    ratio,
    passesAAA: ratio >= 7.0,
    passesAA: ratio >= 4.5,
    foregroundHex,
    backgroundHex,
  };
}

/**
 * Returns the CSS filter string used by the Washed-Out Projector Simulator
 * to preview how a 2,500-lumen projector under fluorescent/sunlit hall lighting
 * affects legibility (FR-N-005).
 */
export function getWashedOutProjectorFilterCss(enabled: boolean): string {
  return enabled ? 'contrast(0.62) brightness(1.22) saturate(0.70)' : 'none';
}
