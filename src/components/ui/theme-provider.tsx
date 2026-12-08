"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { ThemeStudioModal } from "@/components/ui/theme-studio-modal";
import {
  DEFAULT_DARK_PRESET,
  DEFAULT_FONT_ID,
  DEFAULT_LIGHT_PRESET,
  FONT_SCALE_VALUES,
  getFontPresetById,
  getPresetById,
  type FontScale,
  type ThemeMode,
  type ThemeTokens,
} from "@/lib/themes/presets";

const LEGACY_STORAGE_KEY = "grindit_up_theme";
const USER_MODE_STORAGE_KEY = "grindit_up_user_theme_mode";
const STUDIO_STORAGE_KEY = "grindit_up_theme_studio_v2";
const CURRENT_LOGO_VERSION = 2;

export type BrandLogoPresetId =
  | "grinditup-circle-arrow"
  | "grinditup-inline-g"
  | "grinditup-arrow"
  | "coral-g-chevron"
  | "dark-g-chevron"
  | "custom";

export interface StoredThemeConfig {
  mode: ThemeMode;
  lightPresetId: string;
  darkPresetId: string;
  fontId: string;
  fontScale: FontScale;
  logoPreset?: BrandLogoPresetId;
  customLogoUrl?: string;
  logoVersion?: number;
  lightOverrides?: Partial<ThemeTokens>;
  darkOverrides?: Partial<ThemeTokens>;
}

interface ThemeContextValue {
  theme: ThemeMode;
  mode: ThemeMode;
  toggleTheme: () => void;
  setMode: (mode: ThemeMode) => void;
  lightPresetId: string;
  darkPresetId: string;
  activePresetId: string;
  fontId: string;
  fontScale: FontScale;
  setFontId: (fontId: string) => void;
  setFontScale: (scale: FontScale) => void;
  lightTokens: ThemeTokens;
  darkTokens: ThemeTokens;
  activeTokens: ThemeTokens;
  isCustomized: (targetMode: ThemeMode) => boolean;
  selectPreset: (presetId: string) => void;
  updateModeTokens: (targetMode: ThemeMode, patch: Partial<ThemeTokens>) => void;
  resetModeTheme: (targetMode: ThemeMode) => void;
  logoPreset: BrandLogoPresetId;
  customLogoUrl: string;
  setLogoConfig: (presetId: BrandLogoPresetId, customUrl?: string) => void;
  saveAppearanceToServer: (
    override?: Partial<StoredThemeConfig>
  ) => Promise<{ ok: boolean; error?: string }>;
  savingAppearance: boolean;
  studioOpen: boolean;
  setStudioOpen: (open: boolean) => void;
}

const DEFAULT_CONFIG: StoredThemeConfig = {
  mode: "light",
  lightPresetId: DEFAULT_LIGHT_PRESET.id,
  darkPresetId: DEFAULT_DARK_PRESET.id,
  fontId: DEFAULT_FONT_ID,
  fontScale: "default",
  logoPreset: "grinditup-circle-arrow",
  customLogoUrl: "",
  logoVersion: CURRENT_LOGO_VERSION,
};

function sanitizeLogoPreset(val: unknown): BrandLogoPresetId {
  if (
    val === "grinditup-circle-arrow" ||
    val === "grinditup-inline-g" ||
    val === "grinditup-arrow" ||
    val === "coral-g-chevron" ||
    val === "dark-g-chevron" ||
    val === "custom"
  ) {
    return val;
  }
  return "grinditup-circle-arrow";
}

function sanitizeConfig(raw: Partial<StoredThemeConfig> | null | undefined): StoredThemeConfig {
  if (!raw) return { ...DEFAULT_CONFIG };
  const parsedPreset = sanitizeLogoPreset(raw.logoPreset);
  const upgradedPreset =
    (raw.logoVersion ?? 0) < CURRENT_LOGO_VERSION && parsedPreset !== "custom"
      ? "grinditup-circle-arrow"
      : parsedPreset;
  return {
    mode: raw.mode === "dark" ? "dark" : "light",
    lightPresetId:
      raw.lightPresetId && getPresetById(raw.lightPresetId)
        ? raw.lightPresetId
        : DEFAULT_LIGHT_PRESET.id,
    darkPresetId:
      raw.darkPresetId && getPresetById(raw.darkPresetId)
        ? raw.darkPresetId
        : DEFAULT_DARK_PRESET.id,
    fontId: raw.fontId ? getFontPresetById(raw.fontId).id : DEFAULT_FONT_ID,
    fontScale:
      raw.fontScale === "compact" ||
      raw.fontScale === "comfortable" ||
      raw.fontScale === "default"
        ? raw.fontScale
        : "default",
    logoPreset: upgradedPreset,
    customLogoUrl: typeof raw.customLogoUrl === "string" ? raw.customLogoUrl : "",
    logoVersion: CURRENT_LOGO_VERSION,
    lightOverrides: raw.lightOverrides,
    darkOverrides: raw.darkOverrides,
  };
}

function resolveTokens(
  presetId: string,
  fallbackTokens: ThemeTokens,
  overrides?: Partial<ThemeTokens>
): ThemeTokens {
  const preset = getPresetById(presetId);
  return {
    ...(preset?.tokens || fallbackTokens),
    ...(overrides || {}),
  };
}

function applyThemeToDocument(
  mode: ThemeMode,
  tokens: ThemeTokens,
  fontId: string,
  fontScale: FontScale
) {
  if (typeof document === "undefined") return;
  const root = document.documentElement;
  root.classList.toggle("dark", mode === "dark");

  root.style.setProperty("--background", tokens.background);
  root.style.setProperty("--foreground", tokens.foreground);
  root.style.setProperty("--card", tokens.card);
  root.style.setProperty("--card-foreground", tokens.cardForeground);
  root.style.setProperty("--muted", tokens.muted);
  root.style.setProperty("--muted-foreground", tokens.mutedForeground);
  root.style.setProperty("--border", tokens.border);
  root.style.setProperty("--primary", tokens.primary);
  root.style.setProperty("--primary-foreground", tokens.primaryForeground);
  root.style.setProperty("--accent", tokens.accent);
  root.style.setProperty("--gradient-from", tokens.gradientFrom);
  root.style.setProperty("--gradient-via", tokens.gradientVia);
  root.style.setProperty("--gradient-to", tokens.gradientTo);

  const fontPreset = getFontPresetById(fontId);
  root.style.setProperty("--font-app", fontPreset.cssFamily);
  root.style.setProperty("--font-scale", FONT_SCALE_VALUES[fontScale] || "16px");

  const bgUrl = tokens.backdropImage?.trim()
    ? `url("${tokens.backdropImage.replace(/"/g, '\\"')}")`
    : "none";
  root.style.setProperty("--theme-bg-image", bgUrl);
  root.style.setProperty(
    "--theme-bg-opacity",
    String(tokens.backdropOpacity ?? 0.35)
  );
}

const ThemeContext = createContext<ThemeContextValue>({
  theme: "light",
  mode: "light",
  toggleTheme: () => {},
  setMode: () => {},
  lightPresetId: DEFAULT_LIGHT_PRESET.id,
  darkPresetId: DEFAULT_DARK_PRESET.id,
  activePresetId: DEFAULT_LIGHT_PRESET.id,
  fontId: DEFAULT_FONT_ID,
  fontScale: "default",
  setFontId: () => {},
  setFontScale: () => {},
  lightTokens: DEFAULT_LIGHT_PRESET.tokens,
  darkTokens: DEFAULT_DARK_PRESET.tokens,
  activeTokens: DEFAULT_LIGHT_PRESET.tokens,
  isCustomized: () => false,
  selectPreset: () => {},
  updateModeTokens: () => {},
  resetModeTheme: () => {},
  logoPreset: "grinditup-circle-arrow",
  customLogoUrl: "",
  setLogoConfig: () => {},
  saveAppearanceToServer: async () => ({ ok: false }),
  savingAppearance: false,
  studioOpen: false,
  setStudioOpen: () => {},
});

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [config, setConfig] = useState<StoredThemeConfig>(DEFAULT_CONFIG);
  const [hydrated, setHydrated] = useState(false);
  const [studioOpen, setStudioOpen] = useState(false);
  const [savingAppearance, setSavingAppearance] = useState(false);

  useEffect(() => {
    let initial: StoredThemeConfig = { ...DEFAULT_CONFIG, mode: "light" };
    let explicitUserMode: ThemeMode | null = null;
    try {
      const savedMode = window.localStorage.getItem(USER_MODE_STORAGE_KEY);
      if (savedMode === "dark" || savedMode === "light") {
        explicitUserMode = savedMode;
      }

      const raw = window.localStorage.getItem(STUDIO_STORAGE_KEY);
      if (raw) {
        const parsed = sanitizeConfig(JSON.parse(raw) as Partial<StoredThemeConfig>);
        initial = {
          ...parsed,
          // Default home page and public pages to light theme unless visitor explicitly chose dark
          mode: explicitUserMode ?? "light",
        };
      } else {
        initial.mode = explicitUserMode ?? "light";
      }
    } catch {
      // Fallback to default light config
    }

    setConfig(initial);
    setHydrated(true);

    // Sync Admin-published palettes, font & branding from database while keeping light as default
    fetch("/api/theme", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data?.config && typeof data.config === "object") {
          const remote = sanitizeConfig(data.config as Partial<StoredThemeConfig>);
          setConfig((prev) => ({
            ...remote,
            mode: explicitUserMode ?? prev.mode,
          }));
        }
      })
      .catch(() => {
        // Keep local cache when offline
      });
  }, []);

  const lightTokens = useMemo(
    () =>
      resolveTokens(
        config.lightPresetId,
        DEFAULT_LIGHT_PRESET.tokens,
        config.lightOverrides
      ),
    [config.lightPresetId, config.lightOverrides]
  );

  const darkTokens = useMemo(
    () =>
      resolveTokens(
        config.darkPresetId,
        DEFAULT_DARK_PRESET.tokens,
        config.darkOverrides
      ),
    [config.darkPresetId, config.darkOverrides]
  );

  const activeTokens = config.mode === "dark" ? darkTokens : lightTokens;
  const activePresetId =
    config.mode === "dark" ? config.darkPresetId : config.lightPresetId;

  useEffect(() => {
    if (!hydrated) return;
    applyThemeToDocument(config.mode, activeTokens, config.fontId, config.fontScale);
    try {
      window.localStorage.setItem(STUDIO_STORAGE_KEY, JSON.stringify(config));
      window.localStorage.setItem(LEGACY_STORAGE_KEY, config.mode);
    } catch {
      // Ignore storage quota errors
    }
  }, [config, activeTokens, hydrated]);

  const persistRemote = useCallback(async (nextConfig: StoredThemeConfig) => {
    setSavingAppearance(true);
    try {
      const res = await fetch("/api/theme", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          config: { ...nextConfig, mode: "light" as ThemeMode },
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        return { ok: false, error: json.error || "Failed to save theme" };
      }
      return { ok: true };
    } catch (err) {
      return {
        ok: false,
        error: err instanceof Error ? err.message : "Network error",
      };
    } finally {
      setSavingAppearance(false);
    }
  }, []);

  const setMode = useCallback((nextMode: ThemeMode) => {
    try {
      window.localStorage.setItem(USER_MODE_STORAGE_KEY, nextMode);
    } catch {
      // Ignore storage errors
    }
    setConfig((prev) => ({ ...prev, mode: nextMode }));
  }, []);

  const toggleTheme = useCallback(() => {
    setConfig((prev) => {
      const nextMode: ThemeMode = prev.mode === "light" ? "dark" : "light";
      try {
        window.localStorage.setItem(USER_MODE_STORAGE_KEY, nextMode);
      } catch {
        // Ignore storage errors
      }
      return {
        ...prev,
        mode: nextMode,
      };
    });
  }, []);

  const setFontId = useCallback((fontId: string) => {
    setConfig((prev) => ({ ...prev, fontId: getFontPresetById(fontId).id }));
  }, []);

  const setFontScale = useCallback((fontScale: FontScale) => {
    setConfig((prev) => ({ ...prev, fontScale }));
  }, []);

  const selectPreset = useCallback((presetId: string) => {
    const preset = getPresetById(presetId);
    if (!preset) return;
    setConfig((prev) =>
      preset.mode === "light"
        ? {
            ...prev,
            mode: "light",
            lightPresetId: preset.id,
            lightOverrides: undefined,
          }
        : {
            ...prev,
            mode: "dark",
            darkPresetId: preset.id,
            darkOverrides: undefined,
          }
    );
  }, []);

  const updateModeTokens = useCallback(
    (targetMode: ThemeMode, patch: Partial<ThemeTokens>) => {
      setConfig((prev) =>
        targetMode === "light"
          ? {
              ...prev,
              mode: "light",
              lightOverrides: { ...(prev.lightOverrides || {}), ...patch },
            }
          : {
              ...prev,
              mode: "dark",
              darkOverrides: { ...(prev.darkOverrides || {}), ...patch },
            }
      );
    },
    []
  );

  const resetModeTheme = useCallback((targetMode: ThemeMode) => {
    setConfig((prev) =>
      targetMode === "light"
        ? { ...prev, lightOverrides: undefined }
        : { ...prev, darkOverrides: undefined }
    );
  }, []);

  const isCustomized = useCallback(
    (targetMode: ThemeMode) => {
      const ov =
        targetMode === "light" ? config.lightOverrides : config.darkOverrides;
      return Boolean(ov && Object.keys(ov).length > 0);
    },
    [config.lightOverrides, config.darkOverrides]
  );

  const setLogoConfig = useCallback(
    (logoPreset: BrandLogoPresetId, customUrl?: string) => {
      setConfig((prev) => ({
        ...prev,
        logoPreset,
        logoVersion: CURRENT_LOGO_VERSION,
        customLogoUrl:
          customUrl !== undefined ? customUrl : prev.customLogoUrl || "",
      }));
    },
    []
  );

  const saveAppearanceToServer = useCallback(
    async (override?: Partial<StoredThemeConfig>) => {
      const merged = override
        ? sanitizeConfig({ ...config, ...override, logoVersion: CURRENT_LOGO_VERSION })
        : { ...config, logoVersion: CURRENT_LOGO_VERSION };
      if (override) {
        setConfig(merged);
      }
      return persistRemote(merged);
    },
    [persistRemote, config]
  );

  return (
    <ThemeContext.Provider
      value={{
        theme: config.mode,
        mode: config.mode,
        toggleTheme,
        setMode,
        lightPresetId: config.lightPresetId,
        darkPresetId: config.darkPresetId,
        activePresetId,
        fontId: config.fontId,
        fontScale: config.fontScale,
        setFontId,
        setFontScale,
        lightTokens,
        darkTokens,
        activeTokens,
        isCustomized,
        selectPreset,
        updateModeTokens,
        resetModeTheme,
        logoPreset: config.logoPreset || "grinditup-circle-arrow",
        customLogoUrl: config.customLogoUrl || "",
        setLogoConfig,
        saveAppearanceToServer,
        savingAppearance,
        studioOpen,
        setStudioOpen,
      }}
    >
      {children}
      <ThemeStudioModal />
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  return useContext(ThemeContext);
}
