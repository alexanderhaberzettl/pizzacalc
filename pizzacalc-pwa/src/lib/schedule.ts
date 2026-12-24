import {
  BakeStyle, DoughMethod, FERMENTATION_LABELS, FERMENTATION_SCHEDULES, FermentationLabel, PreFermentType, preFermentName,
} from './dough';

/** A stretch of the plan; it starts when the previous one ends. */
export interface Phase {
  title: string;
  minutes: number;
}

export interface TimelineStep {
  title: string;
  at: Date;
  /** Between 23:00 and 6:00, when most people are asleep */
  night: boolean;
}

export interface Plan {
  phases: Phase[];
  preheatMinutes: number;
}

const MINUTE = 60_000;
const BAKE_MINUTES = 15;

export const planMinutes = (plan: Plan) => plan.phases.reduce((sum, p) => sum + p.minutes, 0);

// ─── Plans ────────────────────────────────────────────────────────────────────

/** Middle of the ranges given in the method steps */
const TIMES: Record<FermentationLabel, { bulk: number; rest: number }> = {
  '48 hours': { bulk: 90, rest: 210 },
  'Overnight': { bulk: 12 * 60, rest: 150 },
  '9 hours': { bulk: 390, rest: 105 },
  '3 hours': { bulk: 90, rest: 60 },
};
const FRIDGE = { min: 24 * 60, usual: 42 * 60 };

function finish(style: BakeStyle, rest: number, fridge: boolean): Plan {
  const shape = style === 'pan' ? 'press it into the pans' : 'shape balls';
  return {
    phases: [
      { title: fridge ? `Take the dough out of the fridge, divide it and ${shape}` : `Divide the dough and ${shape}`, minutes: rest },
      { title: style === 'pan' ? 'Add toppings and bake' : 'Shape, top and bake', minutes: BAKE_MINUTES },
    ],
    preheatMinutes: style === 'pan' ? 40 : 60,
  };
}

/**
 * Plan for a calculator dough. The fridge phase of the 48 hour dough can be
 * anything from one to two days, so it gives way when there is less time.
 */
export function calculatorPlan(
  label: FermentationLabel, method: DoughMethod, style: BakeStyle, availableMinutes = Infinity,
): Plan {
  const { bulk, rest } = TIMES[label];
  const { fridge, bulkTemp } = FERMENTATION_SCHEDULES[label];
  const end = finish(style, rest, fridge);
  const start: Phase[] = method === 'no-knead'
    ? [{ title: 'Mix the dough', minutes: 10 }]
    : [
      { title: 'Mix flour and water', minutes: 20 },
      { title: 'Add yeast and salt, then knead', minutes: 15 },
      label === '3 hours'
        ? { title: 'Rest, then stretch and fold once', minutes: 15 }
        : { title: 'Rest, then stretch and fold twice, 30 minutes apart', minutes: 60 },
    ];
  const phases = [
    ...start,
    { title: fridge ? 'Leave to rise at room temperature' : `Leave to rise at ${bulkTemp}`, minutes: bulk },
  ];
  if (fridge) {
    const rest = planMinutes({ phases: [...phases, ...end.phases], preheatMinutes: 0 });
    const minutes = Math.max(FRIDGE.min, Math.min(FRIDGE.usual, availableMinutes - rest));
    phases.push({ title: 'Put the dough in the fridge', minutes });
  }
  return { phases: [...phases, ...end.phases], preheatMinutes: end.preheatMinutes };
}

/** Middle of the pre-ferment's recommended time, in hours */
const PRE_FERMENT_HOURS: Record<PreFermentType, number> = { none: 0, poolish: 12, biga: 18, tiga: 15 };

/** Plan for a yeasted Nerd Mode dough. Room time covers bulk and ball rest. */
export function nerdPlan(o: {
  preFermentType: PreFermentType; roomHours: number; roomTempC: number; fridgeHours: number; fridgeTempC: number;
}): Plan {
  const room = o.roomHours * 60;
  const rest = Math.min(120, room / 2);
  const fridge = o.fridgeHours > 0;
  const end = finish('round', rest, fridge);
  return {
    phases: [
      ...(o.preFermentType === 'none' ? [] : [
        { title: `Mix the ${preFermentName(o.preFermentType).toLowerCase()} and let it ferment`, minutes: PRE_FERMENT_HOURS[o.preFermentType] * 60 },
      ]),
      { title: 'Mix and knead the dough', minutes: 30 },
      { title: `Leave to rise at ${o.roomTempC}°C`, minutes: room - rest },
      ...(fridge ? [{ title: `Put the dough in the fridge (${o.fridgeTempC}°C)`, minutes: o.fridgeHours * 60 }] : []),
      ...end.phases,
    ],
    preheatMinutes: end.preheatMinutes,
  };
}

// ─── Timeline ─────────────────────────────────────────────────────────────────

/** Works backwards from the time the first pizza should be on the table. */
export function buildTimeline(plan: Plan, eatAt: Date): TimelineStep[] {
  const step = (title: string, time: number): TimelineStep => {
    const at = new Date(time);
    return { title, at, night: at.getHours() >= 23 || at.getHours() < 6 };
  };
  let time = eatAt.getTime();
  const steps = [step('Eat', time)];
  for (const phase of [...plan.phases].reverse()) {
    time -= phase.minutes * MINUTE;
    steps.unshift(step(phase.title, time));
  }
  // The oven heats up while the balls rest
  const preheat = step('Preheat the oven', eatAt.getTime() - (BAKE_MINUTES + plan.preheatMinutes) * MINUTE);
  steps.splice(steps.length - 2, 0, preheat);
  return steps.sort((a, b) => a.at.getTime() - b.at.getTime());
}

/**
 * Slowest fermentation that can still be started, or null if there is none.
 * With `avoidNight`, only those without any step at night count.
 */
export function suggestFermentation(
  method: DoughMethod, style: BakeStyle, eatAt: Date, now: Date, avoidNight = false,
): FermentationLabel | null {
  // No-knead dough needs a long fermentation to develop gluten
  const labels = method === 'no-knead' ? (['48 hours', 'Overnight'] as const) : FERMENTATION_LABELS;
  return labels.find(label => {
    const steps = buildTimeline(calculatorPlan(label, method, style, minutesBetween(now, eatAt)), eatAt);
    return steps[0].at >= now && !(avoidNight && steps.some(s => s.night));
  }) ?? null;
}

/** Next dinner time (19:00) that leaves enough time for the plan. */
export function defaultEatAt(plan: Plan, now: Date): Date {
  const eatAt = new Date(now);
  eatAt.setHours(19, 0, 0, 0);
  while (eatAt.getTime() - planMinutes(plan) * MINUTE < now.getTime()) eatAt.setDate(eatAt.getDate() + 1);
  return eatAt;
}

export const minutesBetween = (from: Date, to: Date) => (to.getTime() - from.getTime()) / MINUTE;

/** Value for <input type="datetime-local">, in local time */
export function toInputValue(d: Date): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
}

export function formatTime(d: Date): string {
  return d.toLocaleString(undefined, { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
}

export function timelineText(steps: TimelineStep[]): string {
  return ['── Schedule ──', ...steps.map(s => `${formatTime(s.at)}: ${s.title}`)].join('\n');
}
