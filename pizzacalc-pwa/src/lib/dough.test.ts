import { describe, it, expect } from 'vitest';
import {
  calculateNerdDough,
  yeastPctForConditions,
  yeastActivity,
  waterTempFor,
  buildMethodSteps,
  buildShareText,
  calculateDough,
  buildNerdShareText,
  yeastDilutionTip,
  NerdDoughInput,
  NerdDoughResult,
  PRESETS,
} from './dough';

const nerdInput = (overrides: Partial<NerdDoughInput> = {}): NerdDoughInput => ({
  ballWeight: 250,
  numBalls: 4,
  hydration: 0.65,
  saltPct: 2.5,
  yeastPct: 0.03,
  oilPct: null,
  sugarPct: null,
  yeastLabel: 'test',
  preFermentType: 'none',
  preFermentFlourPct: 20,
  isSourdough: false,
  starterPct: 20,
  wholeGrainPct: 0,
  ...overrides,
});

describe('yeast model', () => {
  it('doubles activity every 8°C above 10°C', () => {
    expect(yeastActivity(20)).toBeCloseTo(1);
    expect(yeastActivity(28)).toBeCloseTo(2);
  });

  it('gives plausible amounts for common schedules', () => {
    const at = (roomHours: number, roomTempC: number, fridgeHours = 0) =>
      yeastPctForConditions({ roomHours, roomTempC, fridgeHours, fridgeTempC: 5 });
    expect(at(3, 25)).toBeGreaterThan(0.6);
    expect(at(3, 25)).toBeLessThan(1.5);
    expect(at(9, 21)).toBeGreaterThan(0.1);
    expect(at(9, 21)).toBeLessThan(0.3);
    expect(at(5, 20, 44)).toBeGreaterThan(0.08);
    expect(at(5, 20, 44)).toBeLessThan(0.3);
  });

  it('needs less yeast when warmer or longer', () => {
    const base = { roomHours: 12, roomTempC: 20, fridgeHours: 0, fridgeTempC: 5 };
    expect(yeastPctForConditions({ ...base, roomTempC: 24 })).toBeLessThan(yeastPctForConditions(base));
    expect(yeastPctForConditions({ ...base, roomHours: 18 })).toBeLessThan(yeastPctForConditions(base));
  });
});

describe('water temperature', () => {
  it('uses the 3-factor formula without a pre-ferment', () => {
    expect(waterTempFor({ targetDoughC: 24, roomC: 21, flourC: 21, mixing: 'hand' })).toBe(26);
  });

  it('uses the 4-factor formula with a pre-ferment', () => {
    expect(waterTempFor({ targetDoughC: 24, roomC: 21, flourC: 21, mixing: 'machine', preFermentC: 21 })).toBe(23);
  });
});

describe('pre-ferment yeast', () => {
  it('never puts negative yeast in the final mix', () => {
    const r = calculateNerdDough(nerdInput({ preFermentType: 'biga', preFermentFlourPct: 40 }));
    expect(r.finalMix.yeast).toBe(0);
    expect(r.preFermentCoversYeast).toBe(true);
    expect(r.yeast).toBeCloseTo(r.preFerment!.yeast);
  });

  it('splits yeast normally when the dough needs more than the pre-ferment', () => {
    const r = calculateNerdDough(nerdInput({ yeastPct: 0.2, preFermentType: 'poolish' }));
    expect(r.preFermentCoversYeast).toBe(false);
    expect(r.finalMix.yeast! + r.preFerment!.yeast).toBeCloseTo(r.yeast);
  });
});

describe('method steps', () => {
  it('does not tell no-knead bakers to knead', () => {
    const steps = buildMethodSteps('Overnight', 'no-knead').join(' ');
    expect(steps).not.toMatch(/Knead the dough/);
  });

  it('mentions the fridge for the 48 hour schedule', () => {
    expect(buildMethodSteps('48 hours', 'kneaded').join(' ')).toMatch(/fridge/);
  });
});

describe('yeast type', () => {
  const dough = (yeastType: 'instant' | 'fresh', yeastPct = 0.1) => calculateDough({
    ballWeight: 280, numBalls: 4, hydration: 0.65, saltPct: 2.5, yeastPct, yeastType,
    oilPct: null, sugarPct: null, yeastLabel: 'Overnight',
  });

  it('shares only the chosen yeast type', () => {
    const fresh = buildShareText(dough('fresh'));
    expect(fresh).toMatch(/Yeast: [\d.]+ g fresh/);
    expect(fresh).not.toMatch(/instant dry/);
    expect(buildShareText(dough('instant'))).not.toMatch(/fresh/);
  });

  it('hits the target weight with fresh yeast too', () => {
    const r = dough('fresh', 1.2);
    expect(r.flour + r.water + r.salt + r.yeast).toBeCloseTo(1120);
    expect(r.totalWeight).toBeCloseTo(1120);
    expect(r.yeast / r.flour).toBeCloseTo(0.036);
  });
});

describe('nerd mode totals', () => {
  const finalMixSum = ({ finalMix: m }: NerdDoughResult) =>
    (m.preFerment ?? 0) + (m.starter ?? 0) + m.flour + m.water + m.salt + (m.yeast ?? 0) + (m.oil ?? 0) + (m.sugar ?? 0);

  for (const preFermentType of ['none', 'poolish', 'biga', 'tiga'] as const) {
    for (const isSourdough of [false, true]) {
      for (const yeastType of ['instant', 'fresh'] as const) {
        it(`adds up: ${preFermentType}, sourdough ${isSourdough}, ${yeastType}`, () => {
          const r = calculateNerdDough(nerdInput({
            preFermentType, isSourdough, yeastType, preFermentFlourPct: 40, starterPct: 35,
            hydration: 0.6, yeastPct: isSourdough ? 0 : 0.05, oilPct: 2, sugarPct: 1,
          }));
          expect(r.totalWeight).toBeCloseTo(1000);
          expect(r.flour + r.water + r.salt + r.yeast + r.oil! + r.sugar!).toBeCloseTo(1000);
          expect(finalMixSum(r)).toBeCloseTo(1000);
          expect(r.finalMix.flour).toBeGreaterThan(0);
          expect(r.finalMix.water).toBeGreaterThan(0);
        });
      }
    }
  }

  it('counts the pre-ferment yeast of a sourdough hybrid', () => {
    const r = calculateNerdDough(nerdInput({ isSourdough: true, yeastPct: 0, preFermentType: 'poolish' }));
    expect(r.preFerment!.yeast).toBeGreaterThan(0);
    expect(r.yeast).toBeCloseTo(r.preFerment!.yeast);
    expect(buildNerdShareText(r)).toMatch(/Includes the flour and water from the poolish and starter/);
  });
});

describe('finishing steps', () => {
  const indexOf = (steps: string[], text: RegExp) => steps.findIndex(s => text.test(s));

  it('shapes before baking', () => {
    for (const label of ['48 hours', 'Overnight', '9 hours', '3 hours'] as const) {
      for (const method of ['kneaded', 'no-knead'] as const) {
        const steps = buildMethodSteps(label, method);
        expect(indexOf(steps, /shape your pizza/)).toBeLessThan(indexOf(steps, /bake for/));
        expect(indexOf(steps, /bake for/)).toBe(steps.length - 1);
        expect(new Set(steps).size).toBe(steps.length);
      }
    }
  });

  it('puts pan pizzas in a pan instead of shaping balls', () => {
    const steps = buildMethodSteps('9 hours', 'kneaded', { style: 'pan' }).join(' ');
    expect(steps).toMatch(/Oil each pan/);
    expect(steps).not.toMatch(/small balls/);
  });

  it('mentions oil, sugar and yeast only as far as the dough uses them', () => {
    const without = buildMethodSteps('Overnight', 'no-knead', { oil: false, sugar: false, yeastType: 'instant' }).join(' ');
    expect(without).not.toMatch(/olive oil|sugar/);
    const withBoth = buildMethodSteps('Overnight', 'no-knead', { oil: true, sugar: true, yeastType: 'fresh' }).join(' ');
    expect(withBoth).toMatch(/water and olive oil/);
    expect(withBoth).toMatch(/flour, salt and sugar/);
    expect(withBoth).toMatch(/Dissolve the yeast/);
  });
});

describe('presets', () => {
  it('gives the no-knead dough Lahey\'s yeast amount', () => {
    expect(PRESETS.find(p => p.method === 'no-knead')!.yeastPct).toBe(0.15);
  });
});

describe('yeast dilution tip', () => {
  it('helps with amounts too small to weigh', () => {
    expect(yeastDilutionTip(0.16, 130)).toMatch(/use 16 g of that liquid/);
  });
  it('stays quiet when it would not help', () => {
    expect(yeastDilutionTip(1.5, 500)).toBeNull();
    expect(yeastDilutionTip(0, 500)).toBeNull();
    expect(yeastDilutionTip(0.9, 60)).toBeNull();
  });
});
