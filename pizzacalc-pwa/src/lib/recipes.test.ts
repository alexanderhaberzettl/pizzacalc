import { describe, expect, it } from 'vitest';
import { defaultSettings } from '../context/SettingsContext';
import { pizzasFromFlour } from './amount';
import { calculatorRecipe, nerdRecipe, parseSavedRecipes, readRecipeHash, recipeLink } from './recipes';
import { DEFAULT_CALC, DEFAULT_NERD } from './state';

const hashOf = (link: string) => new URL(link).hash;
const encode = (v: unknown) => '#r=' + btoa(JSON.stringify(v));

describe('recipe links', () => {
  it('survive the round trip, including umlauts and emoji', () => {
    const recipe = calculatorRecipe({ ...DEFAULT_CALC, method: 'no-knead' }, defaultSettings, 4, 0.12);
    const link = recipeLink('Käse-Pizza für Jürgen 🍕', recipe);
    expect(link).toMatch(/\/#r=[\w-]+$/);
    expect(readRecipeHash(hashOf(link))).toEqual({ name: 'Käse-Pizza für Jürgen 🍕', recipe });

    const nerd = nerdRecipe({ ...DEFAULT_NERD, isSourdough: true, preFermentType: 'biga' }, 3);
    expect(readRecipeHash(hashOf(recipeLink('Biga', nerd)))).toEqual({ name: 'Biga', recipe: nerd });
  });

  it('ignores other hashes and reports damaged links', () => {
    expect(readRecipeHash('')).toBeNull();
    expect(readRecipeHash('#other')).toBeNull();
    const link = hashOf(recipeLink('x', nerdRecipe(DEFAULT_NERD, 1)));
    expect(readRecipeHash(link.slice(0, 60))).toBe('invalid');
    expect(readRecipeHash('#r=%%%')).toBe('invalid');
    expect(readRecipeHash('#r=' + 'A'.repeat(9000))).toBe('invalid');
    expect(readRecipeHash(encode({ v: 2, recipe: {} }))).toBe('invalid');
  });

  it('forces values from a link into safe ranges', () => {
    const r = readRecipeHash(encode({ v: 1, name: 5, recipe: { mode: 'calculator', calc: { pizzas: 1e9, hydration: 'x' }, dough: { ballWeight: -5 } } }));
    expect(r).toMatchObject({ name: 'Shared recipe', recipe: { calc: { pizzas: 50, hydration: 0.65 }, dough: { ballWeight: 150 } } });
  });
});

describe('saved recipes', () => {
  it('drops entries it cannot read and keeps the rest', () => {
    const good = { id: 'a', name: 'A', savedAt: 1, notes: 'n', recipe: nerdRecipe(DEFAULT_NERD, 2) };
    expect(parseSavedRecipes([null, { id: 'b' }, good, 7])).toEqual([good]);
    expect(parseSavedRecipes('nonsense')).toEqual([]);
  });
});

describe('pizzas from flour', () => {
  it('rounds down to whole pizzas', () => {
    expect(pizzasFromFlour(1000, 199)).toMatchObject({ pizzas: 5, enough: true, used: 995, left: 5 });
  });
  it('does not lose a pizza to rounding', () => {
    expect(pizzasFromFlour(0.1 + 0.2, 0.1).pizzas).toBe(3);
  });
  it('says when there is not enough, and stops at 50', () => {
    expect(pizzasFromFlour(100, 199)).toMatchObject({ pizzas: 1, enough: false });
    expect(pizzasFromFlour(0, 199)).toMatchObject({ pizzas: 1, enough: false });
    expect(pizzasFromFlour(50000, 100).pizzas).toBe(50);
  });
});
