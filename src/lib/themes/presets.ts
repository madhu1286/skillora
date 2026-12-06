export type ThemeMode = "light" | "dark";
export type FontScale = "compact" | "default" | "comfortable";

export interface FontPreset {
  id: string;
  name: string;
  category: string;
  cssFamily: string;
  sampleText: string;
}

export const FONT_PRESETS: FontPreset[] = [
  {
    id: "inter",
    name: "Inter",
    category: "Clean Modern Sans",
    cssFamily: '"Inter", system-ui, -apple-system, sans-serif',
    sampleText: "Learn Skills. Build Careers.",
  },
  {
    id: "plus-jakarta",
    name: "Plus Jakarta Sans",
    category: "Executive SaaS",
    cssFamily: '"Plus Jakarta Sans", system-ui, -apple-system, sans-serif',
    sampleText: "Industry-Ready Engineering Cohorts",
  },
  {
    id: "poppins",
    name: "Poppins",
    category: "Geometric EdTech",
    cssFamily: '"Poppins", system-ui, -apple-system, sans-serif',
    sampleText: "Interactive Workshops & Labs",
  },
  {
    id: "outfit",
    name: "Outfit",
    category: "Bold Contemporary",
    cssFamily: '"Outfit", system-ui, -apple-system, sans-serif',
    sampleText: "Shape Your Tech Future",
  },
  {
    id: "dm-sans",
    name: "DM Sans",
    category: "Crisp Compact",
    cssFamily: '"DM Sans", system-ui, -apple-system, sans-serif',
    sampleText: "75% Mastery & Verified Credentials",
  },
  {
    id: "nunito",
    name: "Nunito",
    category: "Friendly Humanist",
    cssFamily: '"Nunito", system-ui, -apple-system, sans-serif',
    sampleText: "1:1 Mentorship & Guidance",
  },
  {
    id: "merriweather",
    name: "Merriweather",
    category: "Classic Academic Serif",
    cssFamily: '"Merriweather", Georgia, serif',
    sampleText: "Academic Excellence & Rigor",
  },
  {
    id: "space-grotesk",
    name: "Space Grotesk",
    category: "Technical / Developer",
    cssFamily: '"Space Grotesk", system-ui, -apple-system, sans-serif',
    sampleText: "Full-Stack & Applied AI Systems",
  },
];

export const DEFAULT_FONT_ID = "inter";

export function getFontPresetById(id: string): FontPreset {
  return FONT_PRESETS.find((f) => f.id === id) || FONT_PRESETS[0];
}

export const FONT_SCALE_VALUES: Record<FontScale, string> = {
  compact: "15px",
  default: "16px",
  comfortable: "17px",
};

export interface ThemeTokens {
  background: string;
  foreground: string;
  card: string;
  cardForeground: string;
  muted: string;
  mutedForeground: string;
  border: string;
  primary: string;
  primaryForeground: string;
  accent: string;
  gradientFrom: string;
  gradientVia: string;
  gradientTo: string;
  backdropImage?: string;
  backdropOpacity?: number;
}

export interface ThemePreset {
  id: string;
  name: string;
  subtitle: string;
  mode: ThemeMode;
  previewImage: string;
  backdropImage: string;
  tokens: ThemeTokens;
}

export const LIGHT_THEME_PRESETS: ThemePreset[] = [
  {
    id: "light-royal",
    name: "Royal Daylight",
    subtitle: "Crisp slate with royal violet & cyan highlights",
    mode: "light",
    previewImage: "/themes/light-royal.svg",
    backdropImage: "/themes/bg-light-royal.svg",
    tokens: {
      background: "#f8fafc",
      foreground: "#0f172a",
      card: "#ffffff",
      cardForeground: "#0f172a",
      muted: "#f1f5f9",
      mutedForeground: "#64748b",
      border: "#e2e8f0",
      primary: "#6d28d9",
      primaryForeground: "#ffffff",
      accent: "#06b6d4",
      gradientFrom: "#0f172a",
      gradientVia: "#311068",
      gradientTo: "#0e7490",
      backdropImage: "/themes/bg-light-royal.svg",
      backdropOpacity: 0.35,
    },
  },
  {
    id: "light-ocean",
    name: "Ocean Breeze",
    subtitle: "Cool sky surfaces with deep cobalt & teal",
    mode: "light",
    previewImage: "/themes/light-ocean.svg",
    backdropImage: "/themes/bg-light-ocean.svg",
    tokens: {
      background: "#f0f9ff",
      foreground: "#0c2340",
      card: "#ffffff",
      cardForeground: "#0c2340",
      muted: "#e0f2fe",
      mutedForeground: "#475569",
      border: "#bae6fd",
      primary: "#0284c7",
      primaryForeground: "#ffffff",
      accent: "#0d9488",
      gradientFrom: "#082f49",
      gradientVia: "#0369a1",
      gradientTo: "#0f766e",
      backdropImage: "/themes/bg-light-ocean.svg",
      backdropOpacity: 0.4,
    },
  },
  {
    id: "light-warm",
    name: "Warm Ivory",
    subtitle: "Soft parchment canvas with amber & coral warmth",
    mode: "light",
    previewImage: "/themes/light-warm.svg",
    backdropImage: "/themes/bg-light-warm.svg",
    tokens: {
      background: "#fffbeb",
      foreground: "#292524",
      card: "#ffffff",
      cardForeground: "#1c1917",
      muted: "#fef3c7",
      mutedForeground: "#78716c",
      border: "#fde68a",
      primary: "#d97706",
      primaryForeground: "#ffffff",
      accent: "#e11d48",
      gradientFrom: "#292524",
      gradientVia: "#9a3412",
      gradientTo: "#be123c",
      backdropImage: "/themes/bg-light-warm.svg",
      backdropOpacity: 0.4,
    },
  },
  {
    id: "light-emerald",
    name: "Sage Campus",
    subtitle: "Fresh mint clarity with emerald & indigo focus",
    mode: "light",
    previewImage: "/themes/light-emerald.svg",
    backdropImage: "/themes/bg-light-emerald.svg",
    tokens: {
      background: "#f0fdf4",
      foreground: "#064e3b",
      card: "#ffffff",
      cardForeground: "#064e3b",
      muted: "#dcfce7",
      mutedForeground: "#4b5563",
      border: "#bbf7d0",
      primary: "#059669",
      primaryForeground: "#ffffff",
      accent: "#4f46e5",
      gradientFrom: "#022c22",
      gradientVia: "#047857",
      gradientTo: "#3730a3",
      backdropImage: "/themes/bg-light-emerald.svg",
      backdropOpacity: 0.35,
    },
  },
];

export const DARK_THEME_PRESETS: ThemePreset[] = [
  {
    id: "dark-nebula",
    name: "Nebula Midnight",
    subtitle: "Deep space navy with electric violet & cyan",
    mode: "dark",
    previewImage: "/themes/dark-nebula.svg",
    backdropImage: "/themes/bg-dark-nebula.svg",
    tokens: {
      background: "#070b19",
      foreground: "#f1f5f9",
      card: "#0f172a",
      cardForeground: "#f8fafc",
      muted: "#1e293b",
      mutedForeground: "#94a3b8",
      border: "#1e293b",
      primary: "#7c3aed",
      primaryForeground: "#ffffff",
      accent: "#22d3ee",
      gradientFrom: "#090d1e",
      gradientVia: "#3b0764",
      gradientTo: "#0e7490",
      backdropImage: "/themes/bg-dark-nebula.svg",
      backdropOpacity: 0.45,
    },
  },
  {
    id: "dark-obsidian",
    name: "Obsidian Gold",
    subtitle: "Matte graphite dark with warm amber gold",
    mode: "dark",
    previewImage: "/themes/dark-obsidian.svg",
    backdropImage: "/themes/bg-dark-obsidian.svg",
    tokens: {
      background: "#09090b",
      foreground: "#fafafa",
      card: "#18181b",
      cardForeground: "#fafafa",
      muted: "#27272a",
      mutedForeground: "#a1a1aa",
      border: "#27272a",
      primary: "#d97706",
      primaryForeground: "#ffffff",
      accent: "#fbbf24",
      gradientFrom: "#09090b",
      gradientVia: "#451a03",
      gradientTo: "#b45309",
      backdropImage: "/themes/bg-dark-obsidian.svg",
      backdropOpacity: 0.45,
    },
  },
  {
    id: "dark-aurora",
    name: "Aurora Cyber",
    subtitle: "Deep ocean abyss with neon emerald & sky glow",
    mode: "dark",
    previewImage: "/themes/dark-aurora.svg",
    backdropImage: "/themes/bg-dark-aurora.svg",
    tokens: {
      background: "#031118",
      foreground: "#ecfeff",
      card: "#08202c",
      cardForeground: "#f0fdfa",
      muted: "#0f2e3d",
      mutedForeground: "#99cbd8",
      border: "#164257",
      primary: "#10b981",
      primaryForeground: "#022c22",
      accent: "#38bdf8",
      gradientFrom: "#02131d",
      gradientVia: "#064e3b",
      gradientTo: "#0284c7",
      backdropImage: "/themes/bg-dark-aurora.svg",
      backdropOpacity: 0.5,
    },
  },
  {
    id: "dark-crimson",
    name: "Velvet Eclipse",
    subtitle: "Midnight plum canvas with magenta & orchid",
    mode: "dark",
    previewImage: "/themes/dark-crimson.svg",
    backdropImage: "/themes/bg-dark-crimson.svg",
    tokens: {
      background: "#12081c",
      foreground: "#fdf4ff",
      card: "#1e102d",
      cardForeground: "#fae8ff",
      muted: "#2e1a42",
      mutedForeground: "#c4b5fd",
      border: "#3b2354",
      primary: "#db2777",
      primaryForeground: "#ffffff",
      accent: "#c084fc",
      gradientFrom: "#160722",
      gradientVia: "#701a75",
      gradientTo: "#9d174d",
      backdropImage: "/themes/bg-dark-crimson.svg",
      backdropOpacity: 0.48,
    },
  },
];

export const ALL_THEME_PRESETS: ThemePreset[] = [
  ...LIGHT_THEME_PRESETS,
  ...DARK_THEME_PRESETS,
];

export const DEFAULT_LIGHT_PRESET = LIGHT_THEME_PRESETS[0];
export const DEFAULT_DARK_PRESET = DARK_THEME_PRESETS[0];

export function getPresetById(id: string): ThemePreset | undefined {
  return ALL_THEME_PRESETS.find((p) => p.id === id);
}
