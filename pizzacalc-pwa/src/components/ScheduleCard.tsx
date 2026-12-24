import { useId } from 'react';
import { Schedule } from '../hooks/useSchedule';
import { FermentationLabel } from '../lib/dough';
import { formatTime, toInputValue } from '../lib/schedule';
import { Collapsible } from './ui';

/**
 * "I want to eat at …": works backwards to a start time. `suggestion` is a
 * fermentation that fits better when it is too late or steps fall into the night.
 */
export default function ScheduleCard({ schedule, suggestion, onUseSuggestion }: {
  schedule: Schedule;
  suggestion?: FermentationLabel | null;
  onUseSuggestion?: (label: FermentationLabel) => void;
}) {
  const id = useId();
  const { eatAt, status, steps } = schedule;
  const switchButton = suggestion && (
    <button className="small-btn" onClick={() => onUseSuggestion?.(suggestion)}>Switch to “{suggestion}”</button>
  );

  return (
    <Collapsible title="When do you want to eat?" open={schedule.open} onToggle={schedule.toggle}>
      <label className="field-label" htmlFor={id}>Pizza on the table at</label>
      <input
        id={id}
        className="text-input"
        type="datetime-local"
        value={eatAt ? toInputValue(eatAt) : ''}
        onChange={e => {
          const d = new Date(e.target.value);
          schedule.setEatAt(Number.isNaN(d.getTime()) ? null : d);
        }}
      />
      {status === 'past' && <p className="notice">This time has passed. Pick a new one to get a schedule.</p>}
      {status === 'late' && (
        <div className="notice">
          This dough should have been started by {formatTime(steps[0].at)}. If you have not started yet, pick a later time.
          {switchButton}
        </div>
      )}
      {status === 'ok' && switchButton && (
        <div className="notice">
          Some steps fall into the night. “{suggestion}” fermentation avoids that.
          {switchButton}
        </div>
      )}
      {(status === 'ok' || status === 'late') && (
        <>
          <ol className="timeline">
            {steps.map(s => (
              <li key={s.title}>
                <time dateTime={s.at.toISOString()}>{formatTime(s.at)}</time>
                <span>{s.title}{s.night && s.title !== 'Eat' && <em className="night-tag">at night</em>}</span>
              </li>
            ))}
          </ol>
          <p className="hint">Times are a guide. The dough is ready when it looks ready: warmer kitchens are faster, cooler ones slower.</p>
        </>
      )}
    </Collapsible>
  );
}
