import React, { createContext, useContext, useEffect, useState } from 'react';
import { readStorage, writeStorage } from '../hooks/usePersistentState';
import { FermentationLabel, YeastType } from '../lib/dough';
import { asFields, bool, num, oneOf } from '../lib/state';

export interface Settings {
  ballWeight: number;             // grams per dough ball
  saltRatio: number;              // % of flour
  includeOliveOil: boolean;
  oliveOilRatio: number;          // % of flour
  includeSugar: boolean;
  sugarRatio: number;             // % of flour
  yeastOvernight: number;         // % of flour
  yeast48h: number;               // % of flour
  yeast9h: number;                // % of flour
  yeast3h: number;                // % of flour
  yeastType: YeastType;           // which yeast results are shown in
}

export const defaultSettings: Settings = {
  ballWeight: 335,
  saltRatio: 2.5,
  includeOliveOil: false,
  oliveOilRatio: 2.0,
  includeSugar: false,
  sugarRatio: 1.5,
  // Overnight = ~12h at a cool 18–20°C room temperature (no fridge).
  yeastOvernight: 0.08,
  // 48 hours = mostly in the fridge, where yeast is much slower.
  yeast48h: 0.15,
  // 9 hours at 20–22°C; 0.3% tended to over-proof in a warm kitchen.
  yeast9h: 0.20,
  // Bumped from 0.7% so a 3h same-day dough actually proofs in 3 hours.
  yeast3h: 1.20,
  yeastType: 'instant',
};

interface SettingsContextType {
  settings: Settings;
  updateSettings: (s: Partial<Settings>) => void;
  resetToDefault: () => void;
}

const SettingsContext = createContext<SettingsContextType | undefined>(undefined);

const STORAGE_KEY = 'pizzacalc.settings.v4';
const LEGACY_STORAGE_KEY = 'pizzacalc.settings.v3';

/** Defaults that changed in v4. Stored values still equal to the old default
 * were never customized, so they move to the new default. */
const V3_DEFAULTS: Partial<Settings> = { saltRatio: 2.0, yeast48h: 0.03, yeast9h: 0.30 };

function migrateV3(parsed: Record<string, unknown>): Record<string, unknown> {
  const migrated = { ...parsed };
  (Object.keys(V3_DEFAULTS) as (keyof Settings)[]).forEach(key => {
    if (migrated[key] === V3_DEFAULTS[key]) delete migrated[key];
  });
  return migrated;
}

/** Checks every stored field; anything missing or invalid gets its default. */
export function parseSettings(stored: unknown): Settings {
  const s = asFields(stored);
  const d = defaultSettings;
  // Presets without oil or sugar used to store a ratio of 0
  const ratio = (v: unknown, max: number, fallback: number) => num(v === 0 ? undefined : v, 0.5, max, fallback);
  return {
    ballWeight: num(s.ballWeight, 150, 750, d.ballWeight),
    saltRatio: num(s.saltRatio, 1, 3.5, d.saltRatio),
    includeOliveOil: bool(s.includeOliveOil, d.includeOliveOil),
    oliveOilRatio: ratio(s.oliveOilRatio, 6, d.oliveOilRatio),
    includeSugar: bool(s.includeSugar, d.includeSugar),
    sugarRatio: ratio(s.sugarRatio, 5, d.sugarRatio),
    yeastOvernight: num(s.yeastOvernight, 0.03, 0.3, d.yeastOvernight),
    yeast48h: num(s.yeast48h, 0.05, 0.5, d.yeast48h),
    yeast9h: num(s.yeast9h, 0.1, 0.8, d.yeast9h),
    yeast3h: num(s.yeast3h, 0.5, 2.5, d.yeast3h),
    yeastType: oneOf(s.yeastType, ['instant', 'fresh'], d.yeastType),
  };
}

function loadSettings(): Settings {
  const stored = readStorage(STORAGE_KEY);
  return parseSettings(stored ?? migrateV3(asFields(readStorage(LEGACY_STORAGE_KEY))));
}

export function SettingsProvider({ children }: { children: React.ReactNode }) {
  const [settings, setSettings] = useState<Settings>(loadSettings);

  useEffect(() => { writeStorage(STORAGE_KEY, settings); }, [settings]);

  const updateSettings = (partial: Partial<Settings>) => {
    setSettings(prev => ({ ...prev, ...partial }));
  };

  const resetToDefault = () => setSettings(defaultSettings);

  return (
    <SettingsContext.Provider value={{ settings, updateSettings, resetToDefault }}>
      {children}
    </SettingsContext.Provider>
  );
}

export function useSettings() {
  const ctx = useContext(SettingsContext);
  if (!ctx) throw new Error('useSettings must be used within a SettingsProvider');
  return ctx;
}

/** Setting that holds the yeast amount of a fermentation profile */
export const YEAST_SETTING = {
  '48 hours': 'yeast48h',
  'Overnight': 'yeastOvernight',
  '9 hours': 'yeast9h',
  '3 hours': 'yeast3h',
} as const satisfies Record<FermentationLabel, keyof Settings>;

export function yeastPctFor(settings: Settings, label: FermentationLabel): number {
  return settings[YEAST_SETTING[label]];
}
