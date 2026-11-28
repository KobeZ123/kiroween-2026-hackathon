// ─────────────────────────────────────────────────────────────
// Appearance settings — stored in localStorage, applied as CSS
// variables / data attributes on <html>.
// ─────────────────────────────────────────────────────────────

export type ThemeId = "green" | "amber" | "white";
export type FontFamilyId = "mono" | "sans";
export type ReadingWidthId = "narrow" | "normal" | "wide";

export interface AppearanceSettings {
  theme: ThemeId;
  /** Root font size in px. Tailwind text sizes are rem-based, so this scales the whole UI. */
  fontSize: number;
  /** Unitless line-height multiplier */
  lineHeight: number;
  fontFamily: FontFamilyId;
  readingWidth: ReadingWidthId;
  scanlines: boolean;
  glow: boolean;
}

export const DEFAULT_APPEARANCE: AppearanceSettings = {
  theme: "green",
  fontSize: 14,
  lineHeight: 1.6,
  fontFamily: "mono",
  readingWidth: "normal",
  scanlines: true,
  glow: true,
};

export const FONT_SIZE_RANGE = { min: 12, max: 22, step: 1 };
export const LINE_HEIGHT_RANGE = { min: 1.3, max: 2.0, step: 0.1 };

interface ThemeDef {
  label: string;
  bg: string;
  primary: string;
  dim: string;
  border: string;
  selected: string;
  hover: string;
  /** "r, g, b" used for glow colors */
  glowRgb: string;
}

export const THEMES: Record<ThemeId, ThemeDef> = {
  green: {
    label: "GREEN",
    bg: "#0d1a0d",
    primary: "#39ff14",
    dim: "#2a6b2a",
    border: "#1e4a1e",
    selected: "#0f2e0f",
    hover: "#0a200a",
    glowRgb: "57, 255, 20",
  },
  amber: {
    label: "AMBER",
    bg: "#1a1208",
    primary: "#ffb000",
    dim: "#8f6a1a",
    border: "#4a3410",
    selected: "#2e2010",
    hover: "#221808",
    glowRgb: "255, 176, 0",
  },
  white: {
    label: "MONO",
    bg: "#101010",
    primary: "#e8e8e8",
    dim: "#8a8a8a",
    border: "#3a3a3a",
    selected: "#1c1c1c",
    hover: "#151515",
    glowRgb: "255, 255, 255",
  },
};

export const READING_WIDTHS: Record<ReadingWidthId, { label: string; value: string }> = {
  narrow: { label: "NARROW", value: "60ch" },
  normal: { label: "NORMAL", value: "72ch" },
  wide:   { label: "WIDE",   value: "96ch" },
};

export const FONT_FAMILIES: Record<FontFamilyId, { label: string; value: string }> = {
  mono: {
    label: "MONO",
    value: "var(--font-ibm-plex-mono), 'IBM Plex Mono', 'Courier New', monospace",
  },
  sans: {
    label: "SANS",
    value: "system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif",
  },
};

const STORAGE_KEY = "reader.appearance";

function clamp(n: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, n));
}

/** Load saved settings, falling back to defaults for anything missing or invalid. */
export function loadAppearance(): AppearanceSettings {
  if (typeof window === "undefined") return { ...DEFAULT_APPEARANCE };
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...DEFAULT_APPEARANCE };
    const parsed = JSON.parse(raw) as Partial<AppearanceSettings>;
    return {
      theme: parsed.theme && parsed.theme in THEMES ? parsed.theme : DEFAULT_APPEARANCE.theme,
      fontSize: clamp(
        Number(parsed.fontSize ?? DEFAULT_APPEARANCE.fontSize),
        FONT_SIZE_RANGE.min,
        FONT_SIZE_RANGE.max
      ),
      lineHeight: clamp(
        Number(parsed.lineHeight ?? DEFAULT_APPEARANCE.lineHeight),
        LINE_HEIGHT_RANGE.min,
        LINE_HEIGHT_RANGE.max
      ),
      fontFamily:
        parsed.fontFamily && parsed.fontFamily in FONT_FAMILIES
          ? parsed.fontFamily
          : DEFAULT_APPEARANCE.fontFamily,
      readingWidth:
        parsed.readingWidth && parsed.readingWidth in READING_WIDTHS
          ? parsed.readingWidth
          : DEFAULT_APPEARANCE.readingWidth,
      scanlines: parsed.scanlines ?? DEFAULT_APPEARANCE.scanlines,
      glow: parsed.glow ?? DEFAULT_APPEARANCE.glow,
    };
  } catch {
    return { ...DEFAULT_APPEARANCE };
  }
}

export function saveAppearance(settings: AppearanceSettings): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
  } catch {
    // Storage may be unavailable (private mode, quota). The setting still applies for this session.
  }
}

/** Push settings onto the document root as CSS variables / data attributes. */
export function applyAppearance(settings: AppearanceSettings): void {
  if (typeof document === "undefined") return;
  const root = document.documentElement;
  const theme = THEMES[settings.theme];

  root.style.setProperty("--color-bg", theme.bg);
  root.style.setProperty("--color-primary", theme.primary);
  root.style.setProperty("--color-cursor", theme.primary);
  root.style.setProperty("--color-dim", theme.dim);
  root.style.setProperty("--color-border", theme.border);
  root.style.setProperty("--color-bg-selected", theme.selected);
  root.style.setProperty("--color-bg-hover", theme.hover);

  root.style.setProperty(
    "--glow-spread",
    settings.glow ? `0 0 8px rgba(${theme.glowRgb}, 0.4)` : "none"
  );
  root.style.setProperty(
    "--glow-text",
    settings.glow ? `0 0 4px rgba(${theme.glowRgb}, 0.6)` : "none"
  );

  root.style.setProperty("--font-size-base", `${settings.fontSize}px`);
  root.style.setProperty("--line-height-base", String(settings.lineHeight));
  root.style.setProperty("--font-mono", FONT_FAMILIES[settings.fontFamily].value);
  root.style.setProperty("--reading-width", READING_WIDTHS[settings.readingWidth].value);

  root.dataset.scanlines = settings.scanlines ? "on" : "off";
}
