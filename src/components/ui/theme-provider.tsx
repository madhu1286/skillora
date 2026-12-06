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
  DEFAULT_LIGHT_PRESET,
  getPresetById,
  type ThemeMode,
  type ThemeTokens,
} from "@/lib/themes/presets";

const LEGACY_STORAGE_KEY = "skillora_theme";
const STUDIO_STORAGE_KEY = "skillora_theme_studio_v1";

interface StoredThemeConfig {
  mode: ThemeMode;
  lightPresetId: string;
  darkPresetId: string;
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
  lightTokens: ThemeTokens;
  darkTokens: ThemeTokens;
  activeTokens: ThemeTokens;
  isCustomized: (targetMode: ThemeMode) => boolean;
  selectPreset: (presetId: string) => void;
  updateModeTokens: (targetMode: ThemeMode, patch: Partial<ThemeTokens>) => void;
  resetModeTheme: (targetMode: ThemeMode) => void;
  studioOpen: boolean;
  setStudioOpen: (open: boolean) => void;
}

const DEFAULT_CONFIG: StoredThemeConfig = {
  mode: "light",
  lightPresetId: DEFAULT_LIGHT_PRESET.id,
  darkPresetId: DEFAULT_DARK_PRESET.id,
};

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

function applyThemeToDocument(mode: ThemeMode, tokens: ThemeTokens) {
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
  lightTokens: DEFAULT_LIGHT_PRESET.tokens,
  darkTokens: DEFAULT_DARK_PRESET.tokens,
  activeTokens: DEFAULT_LIGHT_PRESET.tokens,
  isCustomized: () => false,
  selectPreset: () => {},
  updateModeTokens: () => {},
  resetModeTheme: () => {},
  studioOpen: false,
  setStudioOpen: () => {},
});

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [config, setConfig] = useState<StoredThemeConfig>(DEFAULT_CONFIG);
  const [hydrated, setHydrated] = useState(false);
  const [studioOpen, setStudioOpen] = useState(false);

  useEffect(() => {
    let initial: StoredThemeConfig = { ...DEFAULT_CONFIG };
    try {
      const raw = window.localStorage.getItem(STUDIO_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<StoredThemeConfig>;
        initial = {
          mode: parsed.mode === "dark" ? "dark" : "light",
          lightPresetId:
            parsed.lightPresetId && getPresetById(parsed.lightPresetId)
              ? parsed.lightPresetId
              : DEFAULT_LIGHT_PRESET.id,
          darkPresetId:
            parsed.darkPresetId && getPresetById(parsed.darkPresetId)
              ? parsed.darkPresetId
              : DEFAULT_DARK_PRESET.id,
          lightOverrides: parsed.lightOverrides,
          darkOverrides: parsed.darkOverrides,
        };
      } else {
        const savedLegacy = window.localStorage.getItem(
          LEGACY_STORAGE_KEY
        ) as ThemeMode | null;
        const preferred: ThemeMode =
          savedLegacy === "dark" || savedLegacy === "light"
            ? savedLegacy
            : window.matchMedia("(prefers-color-scheme: dark)").matches
            ? "dark"
            : "light";
        initial.mode = preferred;
      }
    } catch {
      // Fallback to default config
    }

    setConfig(initial);
    setHydrated(true);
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
    applyThemeToDocument(config.mode, activeTokens);
    try {
      window.localStorage.setItem(STUDIO_STORAGE_KEY, JSON.stringify(config));
      window.localStorage.setItem(LEGACY_STORAGE_KEY, config.mode);
    } catch {
      // Ignore storage quota errors
    }
  }, [config, activeTokens, hydrated]);

  const setMode = useCallback((nextMode: ThemeMode) => {
    setConfig((prev) => ({ ...prev, mode: nextMode }));
  }, []);

  const toggleTheme = useCallback(() => {
    setConfig((prev) => ({
      ...prev,
      mode: prev.mode === "light" ? "dark" : "light",
    }));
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
        lightTokens,
        darkTokens,
        activeTokens,
        isCustomized,
        selectPreset,
        updateModeTokens,
        resetModeTheme,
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
