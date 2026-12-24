import { describe, expect, it } from 'vitest';
import { FERMENTATION_LABELS } from './dough';
import { buildTimeline, calculatorPlan, defaultEatAt, minutesBetween, nerdPlan, planMinutes, suggestFermentation, toInputValue } from './schedule';

const eat = new Date(2026, 5, 20, 19, 0); // a Saturday, local time
const hours = (m: number) => m / 60;

describe('calculator plans', () => {
  it('takes about as long as the fermentation says', () => {
    const total = (l: typeof FERMENTATION_LABELS[number]) => hours(planMinutes(calculatorPlan(l, 'kneaded', 'round')));
    expect(total('3 hours')).toBeCloseTo(3.6, 1);
    expect(total('9 hours')).toBeCloseTo(10.1, 1);
    expect(total('Overnight')).toBeCloseTo(16.3, 1);
    expect(total('48 hours')).toBeCloseTo(48.8, 1);
  });

  it('shortens the fridge phase to as little as one day', () => {
    const fridge = (available: number) =>
      calculatorPlan('48 hours', 'kneaded', 'round', available * 60).phases.find(p => /in the fridge/.test(p.title))!.minutes;
    expect(hours(fridge(100))).toBe(42);
    expect(hours(fridge(40))).toBeGreaterThan(24);
    expect(hours(fridge(40))).toBeLessThan(42);
    expect(hours(fridge(10))).toBe(24);
    expect(planMinutes(calculatorPlan('48 hours', 'kneaded', 'round', 40 * 60))).toBe(40 * 60);
  });

  it('suggests the slowest dough that still fits', () => {
    const fits = (h: number, method: 'kneaded' | 'no-knead' = 'kneaded') =>
      suggestFermentation(method, 'round', eat, new Date(eat.getTime() - h * 3600000));
    expect(fits(60)).toBe('48 hours');
    expect(fits(20)).toBe('Overnight');
    expect(fits(5)).toBe('3 hours');
    expect(fits(1)).toBeNull();
    expect(fits(12, 'no-knead')).toBeNull();
  });

  it('can avoid getting up at night', () => {
    const calm = (h: number) => suggestFermentation('kneaded', 'round', eat, new Date(eat.getTime() - h * 3600000), true);
    // Overnight would start at 2:40, 9 hours starts at 8:55
    expect(calm(20)).toBe('9 hours');
    expect(calm(60)).toBe('48 hours');
  });
});

describe('timeline', () => {
  it('ends with eating and is in order for every dough', () => {
    for (const label of FERMENTATION_LABELS) {
      for (const method of ['kneaded', 'no-knead'] as const) {
        for (const style of ['round', 'pan'] as const) {
          const plan = calculatorPlan(label, method, style);
          const steps = buildTimeline(plan, eat);
          const times = steps.map(s => s.at.getTime());
          expect(times).toEqual([...times].sort((a, b) => a - b));
          expect(steps.at(-1)).toMatchObject({ title: 'Eat', at: eat });
          expect(minutesBetween(steps[0].at, eat)).toBe(planMinutes(plan));
          expect(new Set(steps.map(s => s.title)).size).toBe(steps.length);
        }
      }
    }
  });

  it('preheats an hour before baking', () => {
    const steps = buildTimeline(calculatorPlan('Overnight', 'kneaded', 'round'), eat);
    expect(toInputValue(steps.find(s => /Preheat/.test(s.title))!.at)).toBe('2026-06-20T17:45');
    expect(toInputValue(steps.find(s => /bake/.test(s.title))!.at)).toBe('2026-06-20T18:45');
  });

  it('marks steps that fall into the night', () => {
    const steps = buildTimeline(calculatorPlan('Overnight', 'kneaded', 'round'), eat);
    // 16h20 before 19:00 is 2:40 in the morning
    expect(steps[0].night).toBe(true);
    expect(steps.at(-1)!.night).toBe(false);
  });

  it('suggests a dinner time that leaves enough time', () => {
    const plan = calculatorPlan('Overnight', 'kneaded', 'round');
    expect(toInputValue(defaultEatAt(plan, new Date(2026, 5, 20, 1, 0)))).toBe('2026-06-20T19:00');
    expect(toInputValue(defaultEatAt(plan, new Date(2026, 5, 20, 12, 0)))).toBe('2026-06-21T19:00');
  });
});

describe('nerd mode plan', () => {
  const base = { preFermentType: 'none', roomHours: 14, roomTempC: 19, fridgeHours: 0, fridgeTempC: 5 } as const;

  it('uses exactly the room and fridge hours that were set', () => {
    // plus 30 min kneading and 15 min baking
    expect(planMinutes(nerdPlan(base))).toBe(14 * 60 + 45);
    expect(planMinutes(nerdPlan({ ...base, fridgeHours: 24 }))).toBe(38 * 60 + 45);
    expect(planMinutes(nerdPlan({ ...base, roomHours: 1 }))).toBe(60 + 45);
  });

  it('starts with the pre-ferment', () => {
    const plan = nerdPlan({ ...base, preFermentType: 'poolish' });
    expect(plan.phases[0].title).toMatch(/poolish/);
    expect(planMinutes(plan)).toBe((14 + 12) * 60 + 45);
  });
});
