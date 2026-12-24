import { useId } from 'react';
import { AmountMode, FlourAmount, MAX_PIZZAS } from '../lib/amount';
import { Segmented, Stepper } from './ui';

const MODE_OPTIONS: { value: AmountMode; label: string }[] = [
  { value: 'pizzas', label: 'Number of pizzas' },
  { value: 'flour', label: 'Flour I have' },
];

export interface AmountFields { pizzas: number; amountMode: AmountMode; flourGrams: number }

export default function AmountCard({ value, amount, ballWeight, onChange }: {
  value: AmountFields; amount: FlourAmount; ballWeight: number; onChange: (v: Partial<AmountFields>) => void;
}) {
  const id = useId();
  const pizzas = `${amount.pizzas} ${amount.pizzas === 1 ? 'pizza' : 'pizzas'}`;
  return (
    <section className="card">
      <Segmented label="Amount" options={MODE_OPTIONS} value={value.amountMode}
        // Keep the calculated number when going back to counting pizzas
        onChange={amountMode => onChange({ amountMode, ...(amountMode === 'pizzas' && { pizzas: amount.pizzas }) })} />
      <div className="card-group">
        {value.amountMode === 'pizzas' ? (
          <Stepper label="Amount of pizzas" value={value.pizzas} min={1} max={MAX_PIZZAS} onChange={n => onChange({ pizzas: n })} />
        ) : (
          <>
            <label className="field-label" htmlFor={id}>Flour (g)</label>
            <input id={id} className="text-input" type="number" inputMode="numeric" min={0} max={50000} step={50}
              value={value.flourGrams || ''}
              onChange={e => onChange({ flourGrams: Math.min(50000, Math.max(0, Number(e.target.value) || 0)) })} />
            <p className={amount.enough ? 'flour-result' : 'notice'} role="status">
              {amount.enough
                ? <>
                  <strong>Makes {pizzas}</strong> of {ballWeight} g. {Math.round(amount.used)} g flour used, {Math.round(amount.left)} g left.
                  {amount.pizzas === MAX_PIZZAS && ' That is the most Pizzacalc plans at once.'}
                </>
                : `One pizza of ${ballWeight} g needs ${Math.ceil(amount.used)} g flour. The recipe below is for one pizza.`}
            </p>
          </>
        )}
      </div>
    </section>
  );
}
