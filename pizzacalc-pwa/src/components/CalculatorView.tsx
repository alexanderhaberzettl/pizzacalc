import { Dispatch, SetStateAction, useState } from 'react';
import { useSettings, yeastPctFor, YEAST_SETTING } from '../context/SettingsContext';
import { useSchedule } from '../hooks/useSchedule';
import { shareLabel, useShare } from '../hooks/useShare';
import { pizzasFromFlour } from '../lib/amount';
import {
  calculateDough, formatGrams, YEAST_TYPE_LABEL, YeastType, yeastDilutionTip, fermentationHint,
  buildShareText, buildMethodSteps, PRESETS, PizzaPreset, FERMENTATION_LABELS, FERMENTATION_SCHEDULES,
} from '../lib/dough';
import { calculatorRecipe, Recipe, recipeLink } from '../lib/recipes';
import { calculatorPlan, suggestFermentation } from '../lib/schedule';
import { CalcState, DEFAULT_CALC } from '../lib/state';
import AmountCard from './AmountCard';
import SaveRecipe from './SaveRecipe';
import ScheduleCard from './ScheduleCard';
import { Collapsible, Modal, Row, Segmented, SliderRow } from './ui';

export const HYDRATION_OPTIONS = [0.60, 0.65, 0.70, 0.75].map(h => ({ value: h, label: `${Math.round(h * 100)}%` }));
export const YEAST_TYPE_OPTIONS: { value: YeastType; label: string }[] = [
  { value: 'instant', label: 'Instant dry' },
  { value: 'fresh', label: 'Fresh' },
];
export const FERMENTATION_OPTIONS = FERMENTATION_LABELS.map(l => ({ value: l, label: l }));

const YEAST_SLIDERS = {
  '48 hours': { min: 0.05, max: 0.50, step: 0.01, decimals: 2 },
  'Overnight': { min: 0.03, max: 0.30, step: 0.01, decimals: 2 },
  '9 hours': { min: 0.10, max: 0.80, step: 0.05, decimals: 2 },
  '3 hours': { min: 0.50, max: 2.50, step: 0.10, decimals: 2 },
};

export default function CalculatorView({ calc, setCalc, onSave }: {
  calc: CalcState;
  setCalc: Dispatch<SetStateAction<CalcState>>;
  onSave: (name: string, recipe: Recipe) => boolean;
}) {
  const { settings, updateSettings, resetToDefault } = useSettings();
  const update = (partial: Partial<CalcState>) => setCalc(prev => ({ ...prev, ...partial }));
  const [showPresets, setShowPresets] = useState(false);
  const [perBallOpen, setPerBallOpen] = useState(false);
  const [bakersOpen, setBakersOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [methodOpen, setMethodOpen] = useState(false);
  const { status, share } = useShare();

  const yeastPct = calc.yeastOverride?.label === calc.fermentation
    ? calc.yeastOverride.pct
    : yeastPctFor(settings, calc.fermentation);

  const doughFor = (numBalls: number) => calculateDough({
    ballWeight: settings.ballWeight,
    numBalls,
    hydration: calc.hydration,
    saltPct: settings.saltRatio,
    yeastPct,
    yeastType: settings.yeastType,
    oilPct: settings.includeOliveOil ? settings.oliveOilRatio : null,
    sugarPct: settings.includeSugar ? settings.sugarRatio : null,
    yeastLabel: calc.fermentation,
  });
  const amount = pizzasFromFlour(calc.flourGrams, doughFor(1).flour);
  const pizzas = calc.amountMode === 'flour' ? amount.pizzas : calc.pizzas;
  const result = doughFor(pizzas);

  const schedule = useSchedule(`${calc.fermentation}/${calc.method}/${calc.style}`,
    minutes => calculatorPlan(calc.fermentation, calc.method, calc.style, minutes));
  const atNight = schedule.status === 'ok' && schedule.steps.some(s => s.night);
  const suggestion = schedule.eatAt && (schedule.status === 'late' || atNight)
    ? suggestFermentation(calc.method, calc.style, schedule.eatAt, schedule.now, atNight)
    : null;

  const applyPreset = (p: PizzaPreset) => {
    updateSettings({
      ballWeight: p.ballWeight,
      saltRatio: p.saltPct,
      includeOliveOil: p.includeOil,
      includeSugar: p.includeSugar,
      // Keep the user's own ratio for ingredients the preset does not use
      ...(p.includeOil && { oliveOilRatio: p.oilPct }),
      ...(p.includeSugar && { sugarRatio: p.sugarPct }),
    });
    update({
      hydration: p.hydration,
      fermentation: p.yeastLabel,
      presetName: p.name,
      method: p.method,
      style: p.style,
      yeastOverride: p.yeastPct == null ? null : { label: p.yeastLabel, pct: p.yeastPct },
    });
    setShowPresets(false);
  };

  const reset = () => {
    resetToDefault();
    const { amountMode, flourGrams } = calc;
    setCalc({ ...DEFAULT_CALC, pizzas: calc.pizzas, amountMode, flourGrams });
  };

  const preset = PRESETS.find(p => p.name === calc.presetName);
  const isCustomized = preset !== undefined && (
    calc.hydration !== preset.hydration ||
    calc.fermentation !== preset.yeastLabel ||
    settings.ballWeight !== preset.ballWeight ||
    settings.saltRatio !== preset.saltPct ||
    settings.includeOliveOil !== preset.includeOil ||
    (preset.includeOil && settings.oliveOilRatio !== preset.oilPct) ||
    settings.includeSugar !== preset.includeSugar ||
    (preset.includeSugar && settings.sugarRatio !== preset.sugarPct) ||
    yeastPct !== (preset.yeastPct ?? yeastPctFor(settings, preset.yeastLabel))
  );
  const presetLabel = preset ? preset.name + (isCustomized ? ' · customized' : '') : 'Choose a preset';

  const temps = FERMENTATION_SCHEDULES[calc.fermentation];
  const yeastRowLabel = YEAST_TYPE_LABEL[result.yeastType];
  const dilutionTip = yeastDilutionTip(result.yeast, result.water);
  const shortNoKnead = calc.method === 'no-knead' && (calc.fermentation === '3 hours' || calc.fermentation === '9 hours');
  const steps = buildMethodSteps(calc.fermentation, calc.method, {
    style: calc.style,
    oil: result.oil != null,
    sugar: result.sugar != null,
    yeastType: result.yeastType,
  });

  const recipe = calculatorRecipe(calc, settings, pizzas, yeastPct);
  const recipeName = preset ? preset.name + (isCustomized ? ' (customized)' : '') : 'My pizza dough';
  const shareText = () => [
    buildShareText(result),
    ...(schedule.text ? [schedule.text] : []),
    `Open in Pizzacalc: ${recipeLink(recipeName, recipe)}`,
  ].join('\n\n');

  return (
    <div className="view">
      <h1>Calculator</h1>

      <button className="card preset-card" onClick={() => setShowPresets(true)} aria-haspopup="dialog">
        <span className="preset-card-text">
          <span className="preset-card-label">Style Preset</span>
          <span className="preset-card-value">{presetLabel}</span>
        </span>
        <span className="preset-card-chevron" aria-hidden="true" />
      </button>

      <p className="or-divider">Or create your own recipe</p>

      <section className="card">
        <Segmented label="Fermentation" options={FERMENTATION_OPTIONS} value={calc.fermentation}
          onChange={fermentation => update({ fermentation })} />
        <p className="hint">{fermentationHint(calc.fermentation)}</p>
        <div className="card-group">
          <Segmented label="Yeast type" options={YEAST_TYPE_OPTIONS} value={settings.yeastType}
            onChange={yeastType => updateSettings({ yeastType })} />
        </div>
      </section>

      <ScheduleCard schedule={schedule} suggestion={suggestion !== calc.fermentation ? suggestion : null}
        onUseSuggestion={fermentation => update({ fermentation })} />

      <AmountCard value={calc} amount={amount} ballWeight={settings.ballWeight} onChange={update} />

      <section className="card">
        <Segmented label="Hydration" options={HYDRATION_OPTIONS} value={calc.hydration}
          onChange={hydration => update({ hydration })} />
        <p className="hint">Lower hydration is easier to handle. Higher hydration gives a more open, Neapolitan-style crumb.</p>
      </section>

      <Collapsible title="Detailed Settings" open={settingsOpen} onToggle={() => setSettingsOpen(o => !o)}>
        <div className="settings-section">
          <span className="settings-section-label">Dough Ball Weight</span>
          <SliderRow label="Per ball" value={settings.ballWeight} min={150} max={750} step={5} suffix="g"
            onChange={ballWeight => updateSettings({ ballWeight })} />
        </div>

        <div className="settings-section">
          <span className="settings-section-label">Salt</span>
          <SliderRow label="Salt" value={settings.saltRatio} min={1.0} max={3.5} step={0.1} suffix="% of flour" decimals={1}
            onChange={saltRatio => updateSettings({ saltRatio })} />
          <p className="hint">Typical range: 2.0–3.0% for most styles.</p>
        </div>

        <div className="settings-section">
          <span className="settings-section-label">Olive Oil</span>
          <label className="toggle">
            <input type="checkbox" checked={settings.includeOliveOil}
              onChange={e => updateSettings({ includeOliveOil: e.target.checked })} />
            <span>Include olive oil</span>
          </label>
          {settings.includeOliveOil && (
            <SliderRow label="Oil" value={settings.oliveOilRatio} min={0.5} max={6.0} step={0.1} suffix="% of flour" decimals={1}
              onChange={oliveOilRatio => updateSettings({ oliveOilRatio })} />
          )}
        </div>

        <div className="settings-section">
          <span className="settings-section-label">Sugar / Malt</span>
          <label className="toggle">
            <input type="checkbox" checked={settings.includeSugar}
              onChange={e => updateSettings({ includeSugar: e.target.checked })} />
            <span>Include sugar</span>
          </label>
          {settings.includeSugar && (
            <>
              <SliderRow label="Sugar" value={settings.sugarRatio} min={0.5} max={5.0} step={0.1} suffix="% of flour" decimals={1}
                onChange={sugarRatio => updateSettings({ sugarRatio })} />
              <p className="hint">Common in NY-style doughs to aid browning.</p>
            </>
          )}
        </div>

        <div className="settings-section">
          <span className="settings-section-label">Yeast — % of flour, instant dry</span>
          {FERMENTATION_LABELS.map(label => (
            <SliderRow
              key={label} label={label} suffix="%" {...YEAST_SLIDERS[label]}
              value={calc.yeastOverride?.label === label ? calc.yeastOverride.pct : yeastPctFor(settings, label)}
              onChange={pct => {
                if (calc.yeastOverride?.label === label) update({ yeastOverride: null });
                updateSettings({ [YEAST_SETTING[label]]: pct });
              }}
            />
          ))}
          <p className="hint">Fresh yeast is converted automatically (about 3× the weight).</p>
        </div>

        <button className="calc-btn danger" onClick={reset}>Reset to Defaults</button>
      </Collapsible>

      <section className="card">
        <h2>Total Batch</h2>
        <Row label="Flour" value={formatGrams(result.flour)} />
        <Row label="Water" value={formatGrams(result.water)} />
        <Row label="Salt" value={formatGrams(result.salt)} />
        <Row label={yeastRowLabel} value={formatGrams(result.yeast)} />
        {result.oil != null && <Row label="Olive Oil" value={formatGrams(result.oil)} />}
        {result.sugar != null && <Row label="Sugar" value={formatGrams(result.sugar)} />}
        <Row label="Total" value={formatGrams(result.totalWeight)} bold />
        {dilutionTip && <p className="hint">{dilutionTip}</p>}
      </section>

      <section className="card">
        <h2>Temperatures</h2>
        <Row label="Water" value={temps.waterTemp} />
        <Row label="Bulk fermentation" value={temps.bulkTemp} />
        <Row label={calc.style === 'pan' ? 'Rest in the pan' : 'Ball rest'} value={`${temps.ballRest} at room temp`} />
      </section>

      <Collapsible title="Method" open={methodOpen} onToggle={() => setMethodOpen(o => !o)}>
        {shortNoKnead && (
          <p className="hint">No-knead dough needs a long fermentation to develop gluten — overnight or longer works best.</p>
        )}
        <ol className="recipe-steps">
          {steps.map(step => <li key={step}>{step}</li>)}
        </ol>
      </Collapsible>

      <Collapsible
        title={`Per Ball (${Math.round(result.ballWeight)}g × ${result.numBalls})`}
        open={perBallOpen}
        onToggle={() => setPerBallOpen(o => !o)}
      >
        <Row label="Flour" value={formatGrams(result.flour / result.numBalls)} />
        <Row label="Water" value={formatGrams(result.water / result.numBalls)} />
        <Row label="Salt" value={formatGrams(result.salt / result.numBalls)} />
        <Row label={yeastRowLabel} value={formatGrams(result.yeast / result.numBalls)} />
        {result.oil != null && <Row label="Olive Oil" value={formatGrams(result.oil / result.numBalls)} />}
        {result.sugar != null && <Row label="Sugar" value={formatGrams(result.sugar / result.numBalls)} />}
      </Collapsible>

      <Collapsible title="Baker's Percentages" open={bakersOpen} onToggle={() => setBakersOpen(o => !o)}>
        <Row label="Hydration" value={`${Math.round(result.hydrationPct)}%`} />
        <Row label="Salt" value={`${result.saltPct.toFixed(2)}%`} />
        <Row label={yeastRowLabel} value={`${result.yeastPct.toFixed(3)}%`} />
        {result.oil != null && <Row label="Olive Oil" value={`${settings.oliveOilRatio.toFixed(2)}%`} />}
        {result.sugar != null && <Row label="Sugar" value={`${settings.sugarRatio.toFixed(2)}%`} />}
      </Collapsible>

      <button className="calc-btn" onClick={() => share('Pizzacalc Recipe', shareText())}>
        {shareLabel(status, 'Copy / Share Recipe')}
      </button>
      <SaveRecipe suggestedName={recipeName} onSave={name => onSave(name, recipe)} />

      {showPresets && (
        <Modal title="Choose a Preset" onClose={() => setShowPresets(false)}>
          {PRESETS.map(p => (
            <button key={p.name} className="preset-row" onClick={() => applyPreset(p)}>
              <span className="preset-name">{p.name}</span>
              <span className="preset-desc">{p.description}</span>
            </button>
          ))}
        </Modal>
      )}
    </div>
  );
}
