import {
  BakeStyle, DoughMethod, FERMENTATION_LABELS, FermentationLabel, MixingMethod,
  PRESETS, PreFermentType, YeastType,
} from './dough';
import { AmountMode } from './amount';

/**
 * Everything the views remember between visits. Stored data can come from an
 * older version, so each field is checked and falls back to its default.
 */

type Fields = Record<string, unknown>;

export const asFields = (v: unknown): Fields =>
  v !== null && typeof v === 'object' && !Array.isArray(v) ? v as Fields : {};

export function num(v: unknown, min: number, max: number, fallback: number): number {
  return typeof v === 'number' && Number.isFinite(v) ? Math.min(max, Math.max(min, v)) : fallback;
}

export function bool(v: unknown, fallback: boolean): boolean {
  return typeof v === 'boolean' ? v : fallback;
}

export function oneOf<T extends string>(v: unknown, options: readonly T[], fallback: T): T {
  return options.includes(v as T) ? v as T : fallback;
}

// ─── Calculator ───────────────────────────────────────────────────────────────

export interface CalcState {
  pizzas: number;
  amountMode: AmountMode;
  flourGrams: number;      // used when amountMode is 'flour'
  hydration: number;
  fermentation: FermentationLabel;
  presetName: string | null;
  method: DoughMethod;
  style: BakeStyle;
  /** Yeast amount that replaces the saved one while this fermentation is selected */
  yeastOverride: { label: FermentationLabel; pct: number } | null;
}

export const DEFAULT_CALC: CalcState = {
  pizzas: 1,
  amountMode: 'pizzas',
  flourGrams: 1000,
  hydration: 0.65,
  fermentation: 'Overnight',
  presetName: null,
  method: 'kneaded',
  style: 'round',
  yeastOverride: null,
};

export function parseCalcState(stored: unknown): CalcState {
  const s = asFields(stored);
  const d = DEFAULT_CALC;
  const override = asFields(s.yeastOverride);
  return {
    pizzas: Math.round(num(s.pizzas, 1, 50, d.pizzas)),
    amountMode: oneOf(s.amountMode, ['pizzas', 'flour'], d.amountMode),
    flourGrams: num(s.flourGrams, 0, 50000, d.flourGrams),
    hydration: num(s.hydration, 0.5, 1, d.hydration),
    fermentation: oneOf(s.fermentation, FERMENTATION_LABELS, d.fermentation),
    presetName: PRESETS.some(p => p.name === s.presetName) ? s.presetName as string : null,
    method: oneOf(s.method, ['kneaded', 'no-knead'], d.method),
    style: oneOf(s.style, ['round', 'pan'], d.style),
    yeastOverride: typeof override.pct === 'number'
      ? {
        label: oneOf(override.label, FERMENTATION_LABELS, d.fermentation),
        pct: num(override.pct, 0.005, 3, 0.1),
      }
      : null,
  };
}

// ─── Nerd Mode ────────────────────────────────────────────────────────────────

export interface NerdState {
  pizzas: number;
  amountMode: AmountMode;
  flourGrams: number;      // used when amountMode is 'flour'
  hydration: number;
  isSourdough: boolean;
  yeastType: YeastType;
  preFermentType: PreFermentType;
  preFermentFlourPct: number;
  starterPct: number;
  wholeGrainPct: number;
  ballWeight: number;
  saltRatio: number;
  includeOliveOil: boolean;
  oliveOilRatio: number;
  includeSugar: boolean;
  sugarRatio: number;
  roomHours: number;       // bulk + ball rest at room temp
  roomTempC: number;
  fridgeHours: number;
  fridgeTempC: number;
  yeastFactor: number;     // personal correction for your yeast / kitchen
  targetDoughC: number;
  kitchenTempC: number;
  flourTempC: number;
  mixing: MixingMethod;
}

export const DEFAULT_NERD: NerdState = {
  pizzas: 2,
  amountMode: 'pizzas',
  flourGrams: 1000,
  hydration: 0.65,
  isSourdough: false,
  yeastType: 'instant',
  preFermentType: 'none',
  preFermentFlourPct: 20,
  starterPct: 20,
  wholeGrainPct: 0,
  ballWeight: 280,
  saltRatio: 2.5,
  includeOliveOil: false,
  oliveOilRatio: 2.0,
  includeSugar: false,
  sugarRatio: 1.5,
  roomHours: 14,
  roomTempC: 19,
  fridgeHours: 0,
  fridgeTempC: 5,
  yeastFactor: 1.0,
  targetDoughC: 23,
  kitchenTempC: 21,
  flourTempC: 21,
  mixing: 'hand',
};

export function parseNerdState(stored: unknown): NerdState {
  const s = asFields(stored);
  const d = DEFAULT_NERD;
  return {
    pizzas: Math.round(num(s.pizzas, 1, 50, d.pizzas)),
    amountMode: oneOf(s.amountMode, ['pizzas', 'flour'], d.amountMode),
    flourGrams: num(s.flourGrams, 0, 50000, d.flourGrams),
    hydration: num(s.hydration, 0.5, 1, d.hydration),
    isSourdough: bool(s.isSourdough, d.isSourdough),
    yeastType: oneOf(s.yeastType, ['instant', 'fresh'], d.yeastType),
    preFermentType: oneOf(s.preFermentType, ['none', 'poolish', 'biga', 'tiga'], d.preFermentType),
    preFermentFlourPct: num(s.preFermentFlourPct, 15, 40, d.preFermentFlourPct),
    starterPct: num(s.starterPct, 10, 35, d.starterPct),
    wholeGrainPct: num(s.wholeGrainPct, 0, 100, d.wholeGrainPct),
    ballWeight: num(s.ballWeight, 150, 750, d.ballWeight),
    saltRatio: num(s.saltRatio, 1, 3.5, d.saltRatio),
    includeOliveOil: bool(s.includeOliveOil, d.includeOliveOil),
    oliveOilRatio: num(s.oliveOilRatio, 0.5, 6, d.oliveOilRatio),
    includeSugar: bool(s.includeSugar, d.includeSugar),
    sugarRatio: num(s.sugarRatio, 0.5, 5, d.sugarRatio),
    roomHours: num(s.roomHours, 1, 48, d.roomHours),
    roomTempC: num(s.roomTempC, 16, 30, d.roomTempC),
    fridgeHours: num(s.fridgeHours, 0, 96, d.fridgeHours),
    fridgeTempC: num(s.fridgeTempC, 2, 8, d.fridgeTempC),
    yeastFactor: num(s.yeastFactor, 0.5, 2, d.yeastFactor),
    targetDoughC: num(s.targetDoughC, 18, 28, d.targetDoughC),
    kitchenTempC: num(s.kitchenTempC, 14, 32, d.kitchenTempC),
    flourTempC: num(s.flourTempC, 4, 32, d.flourTempC),
    mixing: oneOf(s.mixing, ['hand', 'machine'], d.mixing),
  };
}
