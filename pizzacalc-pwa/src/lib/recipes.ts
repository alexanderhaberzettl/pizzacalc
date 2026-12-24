import type { Settings } from '../context/SettingsContext';
import { asFields, bool, CalcState, NerdState, num, oneOf, parseCalcState, parseNerdState } from './state';

/** The part of the settings that belongs to one dough */
export type DoughSettings = Pick<Settings,
  'ballWeight' | 'saltRatio' | 'includeOliveOil' | 'oliveOilRatio' | 'includeSugar' | 'sugarRatio' | 'yeastType'>;

export type Recipe =
  | { mode: 'calculator'; calc: CalcState; dough: DoughSettings }
  | { mode: 'nerd'; nerd: NerdState };

export interface SavedRecipe {
  id: string;
  name: string;
  savedAt: number;
  notes: string;
  recipe: Recipe;
}

export const MAX_NAME = 60;
export const MAX_NOTES = 5000;

const text = (v: unknown, max: number) => typeof v === 'string' ? v.slice(0, max) : '';

/** Snapshot of the calculator, including the yeast amount actually used. */
export function calculatorRecipe(calc: CalcState, settings: Settings, pizzas: number, yeastPct: number): Recipe {
  const { ballWeight, saltRatio, includeOliveOil, oliveOilRatio, includeSugar, sugarRatio, yeastType } = settings;
  return {
    mode: 'calculator',
    calc: { ...calc, pizzas, amountMode: 'pizzas', yeastOverride: { label: calc.fermentation, pct: yeastPct } },
    dough: { ballWeight, saltRatio, includeOliveOil, oliveOilRatio, includeSugar, sugarRatio, yeastType },
  };
}

export function nerdRecipe(nerd: NerdState, pizzas: number): Recipe {
  return { mode: 'nerd', nerd: { ...nerd, pizzas, amountMode: 'pizzas' } };
}

/** Recipes also arrive through links, so nothing in them is trusted. */
export function parseRecipe(v: unknown): Recipe | null {
  const r = asFields(v);
  if (r.mode === 'nerd') return { mode: 'nerd', nerd: parseNerdState(r.nerd) };
  if (r.mode !== 'calculator') return null;
  const d = asFields(r.dough);
  return {
    mode: 'calculator',
    calc: parseCalcState(r.calc),
    dough: {
      ballWeight: num(d.ballWeight, 150, 750, 280),
      saltRatio: num(d.saltRatio, 1, 3.5, 2.5),
      includeOliveOil: bool(d.includeOliveOil, false),
      oliveOilRatio: num(d.oliveOilRatio, 0.5, 6, 2),
      includeSugar: bool(d.includeSugar, false),
      sugarRatio: num(d.sugarRatio, 0.5, 5, 1.5),
      yeastType: oneOf(d.yeastType, ['instant', 'fresh'], 'instant'),
    },
  };
}

export function parseSavedRecipes(v: unknown): SavedRecipe[] {
  if (!Array.isArray(v)) return [];
  return v.flatMap(item => {
    const s = asFields(item);
    const recipe = parseRecipe(s.recipe);
    if (!recipe || typeof s.id !== 'string') return [];
    return [{
      id: s.id,
      name: text(s.name, MAX_NAME) || 'Untitled',
      savedAt: num(s.savedAt, 0, 8.64e15, 0),
      notes: text(s.notes, MAX_NOTES),
      recipe,
    }];
  });
}

export function describeRecipe(r: Recipe): string {
  const parts = r.mode === 'calculator'
    ? [
      `${r.calc.pizzas} × ${r.dough.ballWeight} g`,
      `${Math.round(r.calc.hydration * 100)}% hydration`,
      r.calc.fermentation,
      ...(r.calc.method === 'no-knead' ? ['no-knead'] : []),
    ]
    : [
      `${r.nerd.pizzas} × ${r.nerd.ballWeight} g`,
      `${Math.round(r.nerd.hydration * 100)}% hydration`,
      r.nerd.isSourdough ? 'sourdough' : `${r.nerd.roomHours}h room${r.nerd.fridgeHours > 0 ? ` + ${r.nerd.fridgeHours}h fridge` : ''}`,
      ...(r.nerd.preFermentType !== 'none' ? [r.nerd.preFermentType] : []),
      'Nerd Mode',
    ];
  return parts.join(' · ');
}

// ─── Links ────────────────────────────────────────────────────────────────────

const HASH_PREFIX = '#r=';
const MAX_LINK = 8000;

/**
 * The recipe travels in the part after '#', which browsers never send to the
 * server. Notes are private and stay out of the link.
 */
export function recipeLink(name: string, recipe: Recipe): string {
  const bytes = new TextEncoder().encode(JSON.stringify({ v: 1, name: name.slice(0, MAX_NAME), recipe }));
  const code = btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  return window.location.origin + import.meta.env.BASE_URL + HASH_PREFIX + code;
}

export type IncomingRecipe = { name: string; recipe: Recipe } | 'invalid';

/** Reads a recipe from a URL hash; null when the hash is not a recipe link. */
export function readRecipeHash(hash: string): IncomingRecipe | null {
  if (!hash.startsWith(HASH_PREFIX)) return null;
  if (hash.length > MAX_LINK) return 'invalid';
  try {
    const binary = atob(hash.slice(HASH_PREFIX.length).replace(/-/g, '+').replace(/_/g, '/'));
    const data = asFields(JSON.parse(new TextDecoder().decode(Uint8Array.from(binary, c => c.charCodeAt(0)))));
    const recipe = data.v === 1 ? parseRecipe(data.recipe) : null;
    return recipe ? { name: text(data.name, MAX_NAME) || 'Shared recipe', recipe } : 'invalid';
  } catch {
    return 'invalid';
  }
}
