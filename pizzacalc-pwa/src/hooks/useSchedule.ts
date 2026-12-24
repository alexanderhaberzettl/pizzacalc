import { useEffect, useState } from 'react';
import { asFields, bool, num } from '../lib/state';
import { buildTimeline, defaultEatAt, minutesBetween, Plan, timelineText, TimelineStep } from '../lib/schedule';
import { usePersistentState } from './usePersistentState';

interface ScheduleState {
  open: boolean;
  eatAt: number | null;
  /**
   * When the plan was made. Flexible phases are fitted to this moment, not to
   * the current time, so a plan does not shift while you are following it.
   */
  plannedAt: number;
  /** The dough the plan was made for */
  planKey: string;
}

const parse = (stored: unknown): ScheduleState => {
  const s = asFields(stored);
  return {
    open: bool(s.open, false),
    eatAt: typeof s.eatAt === 'number' ? num(s.eatAt, 0, 8.64e15, 0) : null,
    plannedAt: num(s.plannedAt, 0, 8.64e15, 0),
    planKey: typeof s.planKey === 'string' ? s.planKey : '',
  };
};

export interface Schedule {
  open: boolean;
  toggle: () => void;
  eatAt: Date | null;
  setEatAt: (d: Date | null) => void;
  status: 'none' | 'past' | 'late' | 'ok';
  steps: TimelineStep[];
  text: string | null;
  now: Date;
}

/** `planKey` identifies the dough; a different one is fitted to the current time again. */
export function useSchedule(planKey: string, planFor: (availableMinutes: number) => Plan): Schedule {
  const [state, setState] = usePersistentState('pizzacalc.schedule.v1', parse);
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 30_000);
    return () => clearInterval(timer);
  }, []);

  const changed = state.planKey !== planKey;
  useEffect(() => {
    if (changed) setState(prev => ({ ...prev, planKey, plannedAt: Date.now() }));
  }, [changed, planKey, setState]);

  const eatAt = state.eatAt == null ? null : new Date(state.eatAt);
  const steps = eatAt ? buildTimeline(planFor(minutesBetween(new Date(state.plannedAt), eatAt)), eatAt) : [];
  const status =
    !eatAt ? 'none'
    : eatAt <= now ? 'past'
    // A plan that starts right away is not late yet
    : minutesBetween(steps[0].at, now) > 10 ? 'late'
    : 'ok';

  return {
    open: state.open,
    toggle: () => setState(prev => {
      const current = new Date();
      const usable = prev.eatAt != null && prev.eatAt > current.getTime();
      return prev.open || usable
        ? { ...prev, open: !prev.open }
        : { ...prev, open: true, eatAt: defaultEatAt(planFor(Infinity), current).getTime(), plannedAt: current.getTime() };
    }),
    eatAt,
    setEatAt: d => {
      const current = new Date();
      setNow(current);
      setState(prev => ({ ...prev, eatAt: d && d.getTime(), plannedAt: current.getTime() }));
    },
    status,
    steps,
    text: state.open && eatAt && status !== 'past' ? timelineText(steps) : null,
    now,
  };
}

