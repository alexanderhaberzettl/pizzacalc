import { Dispatch, SetStateAction, useState } from 'react';
import { useSchedule } from '../hooks/useSchedule';
import { shareLabel, useShare } from '../hooks/useShare';
import {
  calculateNerdDough, formatGrams, YEAST_TYPE_LABEL, yeastForType, yeastDilutionTip, buildNerdShareText,
  yeastPctForConditions, equivalentHoursAt20, waterTempFor, MixingMethod, getSourdoughEstimates,
  includedInTotal, preFermentName, PreFermentType,
} from '../lib/dough';
import { pizzasFromFlour } from '../lib/amount';
import { nerdRecipe, Recipe, recipeLink } from '../lib/recipes';
import { nerdPlan } from '../lib/schedule';
import { DEFAULT_NERD, NerdState } from '../lib/state';
import AmountCard from './AmountCard';
import { HYDRATION_OPTIONS, YEAST_TYPE_OPTIONS } from './CalculatorView';
import SaveRecipe from './SaveRecipe';
import ScheduleCard from './ScheduleCard';
import { Collapsible, Row, Segmented, SliderRow } from './ui';

type LeaveningType = 'yeast' | 'sourdough';

const LEAVENING_OPTIONS: { value: LeaveningType; label: string }[] = [
  { value: 'yeast', label: 'Yeast' },
  { value: 'sourdough', label: 'Sourdough' },
];
const PRE_FERMENT_OPTIONS = (['none', 'poolish', 'biga', 'tiga'] as PreFermentType[])
  .map(value => ({ value, label: preFermentName(value) }));
const MIXING_OPTIONS: { value: MixingMethod; label: string }[] = [
  { value: 'hand', label: 'By hand' },
  { value: 'machine', label: 'Machine' },
];

function formatHours(h: number): string {
  return Number.isInteger(h) ? `${h}h` : `${h.toFixed(1)}h`;
}

export default function NerdModeView({ state, setState, onSave }: {
  state: NerdState;
  setState: Dispatch<SetStateAction<NerdState>>;
  onSave: (name: string, recipe: Recipe) => boolean;
}) {
  const update = (partial: Partial<NerdState>) => setState(prev => ({ ...prev, ...partial }));
  const [perBallOpen, setPerBallOpen] = useState(false);
  const [bakersOpen, setBakersOpen] = useState(false);
  const { status, share } = useShare();

  const { isSourdough, yeastType, preFermentType, wholeGrainPct } = state;
  const hasPreFerment = preFermentType !== 'none';
  const yeastRowLabel = YEAST_TYPE_LABEL[yeastType];

  // NerdState has the same time and temperature fields as FermentationConditions
  const modelYeastPct = Math.min(3, yeastPctForConditions(state) * state.yeastFactor);
  const equivHours = equivalentHoursAt20(state);
  const fermentationSummary =
    `${formatHours(state.roomHours)} at ${state.roomTempC}°C` +
    (state.fridgeHours > 0 ? ` + ${formatHours(state.fridgeHours)} in fridge at ${state.fridgeTempC}°C` : '');

  const waterTempC = waterTempFor({
    targetDoughC: state.targetDoughC,
    roomC: state.kitchenTempC,
    flourC: state.flourTempC,
    mixing: state.mixing,
    preFermentC: hasPreFerment ? state.kitchenTempC : null,
  });
  const waterTempHint =
    waterTempC < 2 ? 'Below what water can do — chill the flour, use a colder room, or lower the target.'
    : waterTempC < 8 ? 'Use ice water.'
    : waterTempC > 40 ? 'Too hot for yeast — lower the target dough temperature or warm the room instead.'
    : null;
  const waterTempLabel = `${Math.round(Math.min(40, Math.max(2, waterTempC)))}°C`;

  const doughFor = (numBalls: number) => calculateNerdDough({
    ballWeight: state.ballWeight,
    numBalls,
    hydration: state.hydration,
    saltPct: state.saltRatio,
    yeastPct: modelYeastPct,
    yeastType,
    oilPct: state.includeOliveOil ? state.oliveOilRatio : null,
    sugarPct: state.includeSugar ? state.sugarRatio : null,
    yeastLabel: isSourdough ? 'Sourdough' : fermentationSummary,
    preFermentType,
    preFermentFlourPct: state.preFermentFlourPct,
    isSourdough,
    starterPct: state.starterPct,
    wholeGrainPct,
  });
  // The starter's flour is already in the starter, so it does not come out of the bag
  const onePizza = doughFor(1);
  const amount = pizzasFromFlour(state.flourGrams, onePizza.flour - (onePizza.finalMix.starterFlour ?? 0));
  const pizzas = state.amountMode === 'flour' ? amount.pizzas : state.pizzas;
  const result = doughFor(pizzas);
  const schedule = useSchedule('nerd', () => nerdPlan(state));
  const { preFerment, finalMix } = result;
  const included = includedInTotal(result);
  const finalYeastTip = finalMix.yeast == null ? null : yeastDilutionTip(finalMix.yeast, finalMix.water);
  const preFermentYeastTip = preFerment && yeastDilutionTip(preFerment.yeast, preFerment.water);

  const recipe = nerdRecipe(state, pizzas);
  const recipeName = [
    ...(hasPreFerment ? [preFermentName(preFermentType)] : []), isSourdough ? 'sourdough' : 'dough',
  ].join(' ').replace(/^./, c => c.toUpperCase());
  const shareText = () => [
    buildNerdShareText(result, [
      ...(isSourdough ? [] : [`Fermentation: ${result.yeastLabel}`]),
      `Water temperature: ${waterTempLabel} (target dough ${state.targetDoughC}°C)`,
    ]),
    ...(!isSourdough && schedule.text ? [schedule.text] : []),
    `Open in Pizzacalc: ${recipeLink(recipeName, recipe)}`,
  ].join('\n\n');

  const wholeGrainLabel =
    wholeGrainPct === 0 ? '100% white flour'
    : wholeGrainPct === 100 ? '100% whole grain'
    : `${100 - wholeGrainPct}% white / ${wholeGrainPct}% whole grain`;

  return (
    <div className="view">
      <h1>Nerd Mode</h1>

      <div className="disclaimer-card">
        Use at your own risk. This is for nerds only. No guarantees.
      </div>

      <section className="card">
        <Segmented label="Leavening" options={LEAVENING_OPTIONS} value={isSourdough ? 'sourdough' : 'yeast'}
          onChange={v => update({ isSourdough: v === 'sourdough' })} />
      </section>

      <section className="card">
        <Segmented label="Pre-ferment" options={PRE_FERMENT_OPTIONS} value={preFermentType}
          onChange={v => update({ preFermentType: v })} />
        {hasPreFerment && (
          <div className="card-group">
            <SliderRow label="Pre-ferment flour" value={state.preFermentFlourPct} min={15} max={40} step={1} suffix="%"
              onChange={preFermentFlourPct => update({ preFermentFlourPct })} />
          </div>
        )}
        {hasPreFerment && isSourdough && (
          <>
            <p className="hint">Hybrid dough: the pre-ferment is made with a little commercial yeast, on top of your starter. The dough will ferment faster than with starter alone.</p>
            <div className="card-group">
              <Segmented label="Yeast type" options={YEAST_TYPE_OPTIONS} value={yeastType}
                onChange={v => update({ yeastType: v })} />
            </div>
          </>
        )}
      </section>

      {isSourdough && (
        <section className="card">
          <span className="card-label">Starter</span>
          <SliderRow label="Starter (% of flour)" value={state.starterPct} min={10} max={35} step={1} suffix="%"
            onChange={starterPct => update({ starterPct })} />
          <p className="hint">Assumes 100% hydration starter.</p>
        </section>
      )}

      {!isSourdough ? (
        <section className="card">
          <span className="card-label">Fermentation &amp; Temperature</span>
          <SliderRow label="Time at room temp" value={state.roomHours} min={1} max={48} step={0.5} suffix="h" decimals={1}
            onChange={roomHours => update({ roomHours })} />
          <SliderRow label="Room temperature" value={state.roomTempC} min={16} max={30} step={0.5} suffix="°C" decimals={1}
            onChange={roomTempC => update({ roomTempC })} />
          <SliderRow label="Time in fridge" value={state.fridgeHours} min={0} max={96} step={2} suffix="h"
            onChange={fridgeHours => update({ fridgeHours })} />
          {state.fridgeHours > 0 && (
            <SliderRow label="Fridge temperature" value={state.fridgeTempC} min={2} max={8} step={0.5} suffix="°C" decimals={1}
              onChange={fridgeTempC => update({ fridgeTempC })} />
          )}
          <SliderRow label="Yeast adjustment" value={state.yeastFactor} min={0.5} max={2} step={0.05} suffix="×" decimals={2}
            onChange={yeastFactor => update({ yeastFactor })} />
          <div className="card-group">
            <Segmented label="Yeast type" options={YEAST_TYPE_OPTIONS} value={yeastType}
              onChange={v => update({ yeastType: v })} />
          </div>
          <div className="row row-bold" style={{ marginTop: 8 }}>
            <span>{yeastRowLabel}</span>
            <span>{yeastForType(modelYeastPct, yeastType).toFixed(3)}% of flour</span>
          </div>
          <p className="hint">
            Room time includes bulk and ball rest. Equivalent to {equivHours.toFixed(1)}h at 20°C — yeast activity
            roughly doubles every 8°C and nearly stops in the fridge. Model values are a starting point: if your dough
            regularly over- or under-proofs, change the yeast adjustment.
          </p>
        </section>
      ) : (
        <section className="card">
          <span className="card-label">Fermentation</span>
          <p className="sourdough-disclaimer">
            Fermentation times for sourdough depend heavily on your starter's activity, temperature, and the season. The estimates below assume a healthy, active starter.
          </p>
          <div className="sourdough-estimates">
            {getSourdoughEstimates(state.starterPct).map(e => (
              <div key={e.label} className="sourdough-estimate-row">
                <div className="sourdough-estimate-label">{e.label}</div>
                <div className="sourdough-estimate-times">
                  <span>{e.bulk}</span>
                  <span>{e.proof}</span>
                </div>
                <div className="sourdough-estimate-note">{e.note}</div>
              </div>
            ))}
          </div>
        </section>
      )}

      {!isSourdough && <ScheduleCard schedule={schedule} />}

      <section className="card">
        <span className="card-label">Water Temperature</span>
        <SliderRow label="Target dough temp" value={state.targetDoughC} min={18} max={28} step={0.5} suffix="°C" decimals={1}
          onChange={targetDoughC => update({ targetDoughC })} />
        <SliderRow label="Kitchen temp" value={state.kitchenTempC} min={14} max={32} step={0.5} suffix="°C" decimals={1}
          onChange={kitchenTempC => update({ kitchenTempC })} />
        <SliderRow label="Flour temp" value={state.flourTempC} min={4} max={32} step={0.5} suffix="°C" decimals={1}
          onChange={flourTempC => update({ flourTempC })} />
        <div className="card-group">
          <Segmented label="Kneading" hideLabel options={MIXING_OPTIONS} value={state.mixing}
            onChange={mixing => update({ mixing })} />
        </div>
        <div className="row row-bold" style={{ marginTop: 8 }}>
          <span>Water</span>
          <span>{waterTempLabel}</span>
        </div>
        {waterTempHint && <p className="hint">{waterTempHint}</p>}
        <p className="hint">
          Water = {hasPreFerment ? 4 : 3} × target − kitchen − flour − kneading heat
          {hasPreFerment ? ' − pre-ferment (≈ kitchen temp)' : ''}. Typical target: 22–24°C for long
          ferments, 25–27°C for same-day dough.
        </p>
      </section>

      <AmountCard value={state} amount={amount} ballWeight={state.ballWeight} onChange={update} />

      <section className="card">
        <Segmented label="Hydration" options={HYDRATION_OPTIONS} value={state.hydration}
          onChange={hydration => update({ hydration })} />
      </section>

      <section className="card">
        <span className="card-label">Whole Grain</span>
        <SliderRow label="Whole Grain %" value={wholeGrainPct} min={0} max={100} step={5} suffix="%"
          onChange={v => update({ wholeGrainPct: v })} />
        <p className="hint">{wholeGrainLabel}</p>
      </section>

      <section className="card">
        <div className="nerd-section-title">Recipe Settings</div>

        <div className="settings-section">
          <span className="settings-section-label">Dough Ball Weight</span>
          <SliderRow label="Per ball" value={state.ballWeight} min={150} max={750} step={5} suffix="g"
            onChange={ballWeight => update({ ballWeight })} />
        </div>

        <div className="settings-section">
          <span className="settings-section-label">Salt</span>
          <SliderRow label="Salt" value={state.saltRatio} min={1.0} max={3.5} step={0.1} suffix="% flour" decimals={1}
            onChange={saltRatio => update({ saltRatio })} />
        </div>

        <div className="settings-section">
          <span className="settings-section-label">Olive Oil</span>
          <label className="toggle">
            <input type="checkbox" checked={state.includeOliveOil}
              onChange={e => update({ includeOliveOil: e.target.checked })} />
            <span>Include olive oil</span>
          </label>
          {state.includeOliveOil && (
            <SliderRow label="Oil" value={state.oliveOilRatio} min={0.5} max={6.0} step={0.1} suffix="% flour" decimals={1}
              onChange={oliveOilRatio => update({ oliveOilRatio })} />
          )}
        </div>

        <div className="settings-section">
          <span className="settings-section-label">Sugar / Malt</span>
          <label className="toggle">
            <input type="checkbox" checked={state.includeSugar}
              onChange={e => update({ includeSugar: e.target.checked })} />
            <span>Include sugar</span>
          </label>
          {state.includeSugar && (
            <SliderRow label="Sugar" value={state.sugarRatio} min={0.5} max={5.0} step={0.1} suffix="% flour" decimals={1}
              onChange={sugarRatio => update({ sugarRatio })} />
          )}
        </div>

        <button className="calc-btn danger" onClick={() => setState(DEFAULT_NERD)}>Reset to Defaults</button>
      </section>

      {preFerment && (
        <section className="card">
          <h2>{preFermentName(preFerment.type)} ({preFerment.flourPct}% of flour)</h2>
          <Row label="Flour" value={formatGrams(preFerment.flour)} />
          <Row label="Water" value={formatGrams(preFerment.water)} />
          <Row label={yeastRowLabel} value={formatGrams(preFerment.yeast)} />
          <p className="hint">{preFerment.fermentTimeHint}</p>
          {preFermentYeastTip && <p className="hint">{preFermentYeastTip.replace('in the dough', `in the ${preFerment.type}`)}</p>}
        </section>
      )}

      <section className="card">
        <h2>Final Mix</h2>
        {preFerment && finalMix.preFerment != null && (
          <Row label={`${preFermentName(preFerment.type)} (all of it)`} value={formatGrams(finalMix.preFerment)} />
        )}
        {finalMix.starter != null && <Row label="Starter" value={formatGrams(finalMix.starter)} />}
        <Row label="Flour" value={formatGrams(finalMix.flour)} />
        <Row label="Water" value={formatGrams(finalMix.water)} />
        <Row label="Salt" value={formatGrams(finalMix.salt)} />
        {finalMix.yeast != null && !result.preFermentCoversYeast && (
          <Row label={yeastRowLabel} value={formatGrams(finalMix.yeast)} />
        )}
        {finalMix.oil != null && <Row label="Olive Oil" value={formatGrams(finalMix.oil)} />}
        {finalMix.sugar != null && <Row label="Sugar" value={formatGrams(finalMix.sugar)} />}
        <Row label="Total" value={formatGrams(result.totalWeight)} bold />
        {result.preFermentCoversYeast && (
          <p className="hint">The pre-ferment already contains at least as much yeast as this fermentation needs, so the final mix gets none. Consider a smaller pre-ferment or a shorter fermentation.</p>
        )}
        {finalMix.starterFlour != null && finalMix.starterWater != null && (
          <p className="hint">The starter contains {formatGrams(finalMix.starterFlour)} flour + {formatGrams(finalMix.starterWater)} water.</p>
        )}
        {finalYeastTip && <p className="hint">{finalYeastTip}</p>}
      </section>

      <section className="card">
        <h2>Temperatures</h2>
        <Row label="Water" value={waterTempLabel} />
        <Row label="Target dough temp" value={`${state.targetDoughC}°C`} />
        {!isSourdough && <Row label="Fermentation" value={result.yeastLabel} />}
      </section>

      <section className="card">
        <h2>Total Batch</h2>
        <Row label="Flour" value={formatGrams(result.flour)} />
        <Row label="Water" value={formatGrams(result.water)} />
        <Row label="Salt" value={formatGrams(result.salt)} />
        {result.yeast > 0 && <Row label={yeastRowLabel} value={formatGrams(result.yeast)} />}
        {result.oil != null && <Row label="Olive Oil" value={formatGrams(result.oil)} />}
        {result.sugar != null && <Row label="Sugar" value={formatGrams(result.sugar)} />}
        <Row label="Total" value={formatGrams(result.totalWeight)} bold />
        {included && <p className="hint">{included}</p>}
      </section>

      <Collapsible
        title={`Per Ball (${Math.round(result.ballWeight)}g × ${result.numBalls})`}
        open={perBallOpen}
        onToggle={() => setPerBallOpen(o => !o)}
      >
        <Row label="Flour" value={formatGrams(result.flour / result.numBalls)} />
        <Row label="Water" value={formatGrams(result.water / result.numBalls)} />
        <Row label="Salt" value={formatGrams(result.salt / result.numBalls)} />
        {result.yeast > 0 && <Row label={yeastRowLabel} value={formatGrams(result.yeast / result.numBalls)} />}
        {result.oil != null && <Row label="Olive Oil" value={formatGrams(result.oil / result.numBalls)} />}
        {result.sugar != null && <Row label="Sugar" value={formatGrams(result.sugar / result.numBalls)} />}
        {included && <p className="hint">{included}</p>}
      </Collapsible>

      <Collapsible title="Baker's Percentages" open={bakersOpen} onToggle={() => setBakersOpen(o => !o)}>
        <Row label="Hydration" value={`${Math.round(result.hydrationPct)}%`} />
        <Row label="Salt" value={`${result.saltPct.toFixed(2)}%`} />
        {result.yeast > 0 && <Row label={yeastRowLabel} value={`${result.yeastPct.toFixed(3)}%`} />}
        {preFerment && <Row label={`${preFermentName(preFerment.type)} flour`} value={`${preFerment.flourPct}%`} />}
        {isSourdough && <Row label="Starter" value={`${state.starterPct}%`} />}
        {result.wholeGrainPct > 0 && <Row label="Whole grain" value={`${Math.round(result.wholeGrainPct)}%`} />}
      </Collapsible>

      {result.wholeGrainPct > 0 && (
        <section className="card">
          <h2>Flour Breakdown</h2>
          <Row label="White flour" value={formatGrams(result.whiteFlour)} />
          <Row label="Whole grain" value={formatGrams(result.wholeGrainFlour)} />
          <Row label="Total flour" value={formatGrams(result.flour)} bold />
        </section>
      )}

      <button className="calc-btn" onClick={() => share('Pizzacalc Nerd Mode Recipe', shareText())}>
        {shareLabel(status, 'Copy / Share Recipe')}
      </button>
      <SaveRecipe suggestedName={recipeName} onSave={name => onSave(name, recipe)} />
    </div>
  );
}
