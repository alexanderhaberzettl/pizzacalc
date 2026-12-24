import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import App from './App';
import { defaultSettings } from './context/SettingsContext';
import { calculatorRecipe, recipeLink } from './lib/recipes';
import { DEFAULT_CALC } from './lib/state';

vi.mock('virtual:pwa-register/react', () => ({
  useRegisterSW: () => ({ needRefresh: [false, () => {}], updateServiceWorker: () => {} }),
}));

beforeEach(() => {
  localStorage.clear();
  window.location.hash = '';
});
afterEach(cleanup);

const button = (name: string | RegExp) => screen.getByRole('button', { name });
const card = (title: string) => screen.getByRole('heading', { name: title }).closest('section') as HTMLElement;
const value = (title: string, label: string) =>
  within(card(title)).getByText(label).nextElementSibling!.textContent;

async function applyPreset(name: string) {
  await userEvent.click(button(/Style Preset/));
  await userEvent.click(button(new RegExp(`^${name}`)));
}

describe('calculator', () => {
  it('updates the result as soon as an input changes', async () => {
    render(<App />);
    expect(value('Total Batch', 'Total')).toBe('335 g');
    await userEvent.click(button('Increase amount of pizzas'));
    expect(value('Total Batch', 'Total')).toBe('670 g');
  });

  it('keeps preset, pizzas and result when switching tabs and reloading', async () => {
    const { unmount } = render(<App />);
    await applyPreset('Neapolitan');
    await userEvent.click(button('Increase amount of pizzas'));
    await userEvent.click(button('Recipe'));
    await userEvent.click(button('Calculator'));
    expect(button(/Style Preset/).textContent).toMatch(/Neapolitan$/);
    expect(value('Total Batch', 'Total')).toBe('500 g');
    unmount();
    render(<App />);
    expect(value('Total Batch', 'Total')).toBe('500 g');
  });

  it('never adds 0 g of oil after a preset without oil', async () => {
    render(<App />);
    await applyPreset('Neapolitan');
    await userEvent.click(button('Detailed Settings'));
    await userEvent.click(screen.getByLabelText('Include olive oil'));
    expect(value('Total Batch', 'Olive Oil')).toBe('3.0 g');
  });

  it('repairs a 0% ratio stored by older versions', () => {
    localStorage.setItem('pizzacalc.settings.v4', JSON.stringify({ includeOliveOil: true, oliveOilRatio: 0 }));
    render(<App />);
    expect(value('Total Batch', 'Olive Oil')).not.toBe('0.000 g');
  });

  it('uses the no-knead yeast amount without touching the saved overnight amount', async () => {
    render(<App />);
    await applyPreset('Babish');
    await userEvent.click(button("Baker's Percentages"));
    expect(value("Baker's Percentages", 'Yeast (instant dry)')).toBe('0.150%');
    await applyPreset('Neapolitan');
    expect(value("Baker's Percentages", 'Yeast (instant dry)')).toBe('0.080%');
  });

  it('survives broken stored data', () => {
    localStorage.setItem('pizzacalc.calculator.v1', '{"pizzas":"many","hydration":null,"yeastOverride":7}');
    localStorage.setItem('pizzacalc.settings.v4', 'not json');
    render(<App />);
    expect(value('Total Batch', 'Total')).toBe('335 g');
  });
});

describe('nerd mode', () => {
  it('relabels and recalculates together', async () => {
    render(<App />);
    await userEvent.click(button('Nerd Mode'));
    await userEvent.click(button('Poolish'));
    expect(value('Poolish (20% of flour)', 'Water')).toBe(value('Poolish (20% of flour)', 'Flour'));
    await userEvent.click(button('Biga'));
    expect(value('Biga (20% of flour)', 'Water')).not.toBe(value('Biga (20% of flour)', 'Flour'));
  });
});

describe('accessibility', () => {
  it('returns focus to the preset button when the dialog closes', async () => {
    render(<App />);
    await userEvent.click(button(/Style Preset/));
    await userEvent.click(button('Close'));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(document.activeElement).toBe(button(/Style Preset/));
  });

  it('labels every slider', async () => {
    render(<App />);
    await userEvent.click(button('Detailed Settings'));
    for (const slider of screen.getAllByRole('slider')) {
      expect((slider as HTMLInputElement).labels!.length).toBe(1);
    }
  });
});

describe('amount from flour', () => {
  it('plans whole pizzas and keeps the number when switching back', async () => {
    render(<App />);
    await userEvent.click(button('Flour I have'));
    // 335 g balls at 65% need ~200 g flour each
    expect(screen.getByRole('status').textContent).toMatch(/Makes 5 pizzas of 335 g/);
    expect(value('Total Batch', 'Total')).toBe('1675 g');
    fireEvent.change(screen.getByLabelText('Flour (g)'), { target: { value: '150' } });
    expect(screen.getByRole('status').textContent).toMatch(/needs 200 g flour/);
    fireEvent.change(screen.getByLabelText('Flour (g)'), { target: { value: '700' } });
    await userEvent.click(button('Number of pizzas'));
    expect(value('Total Batch', 'Total')).toBe('1005 g');
  });
});

describe('schedule', () => {
  const setTime = (msFromNow: number) => {
    const d = new Date(Date.now() + msFromNow);
    const local = new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
    fireEvent.change(screen.getByLabelText('Pizza on the table at'), { target: { value: local } });
  };
  const HOUR = 3600000;

  it('starts with a plan that works', async () => {
    render(<App />);
    await userEvent.click(button('When do you want to eat?'));
    expect(screen.getByText('Mix flour and water')).toBeTruthy();
    expect(screen.queryByText(/should have been started/)).toBeNull();
  });

  it('offers a dough that fits when time is short', async () => {
    render(<App />);
    await userEvent.click(button('When do you want to eat?'));
    setTime(5 * HOUR);
    expect(screen.getByText(/should have been started/)).toBeTruthy();
    await userEvent.click(button('Switch to “3 hours”'));
    expect(screen.queryByText(/should have been started/)).toBeNull();
    expect(button('3 hours').getAttribute('aria-pressed')).toBe('true');
  });

  it('asks for a new time once it has passed', async () => {
    render(<App />);
    await userEvent.click(button('When do you want to eat?'));
    setTime(-HOUR);
    expect(screen.getByText(/This time has passed/)).toBeTruthy();
  });
});

describe('saved recipes', () => {
  it('saves, keeps notes, reopens and deletes', async () => {
    const { unmount } = render(<App />);
    await applyPreset('Detroit');
    await userEvent.click(button('Increase amount of pizzas'));
    await userEvent.click(button('Save Recipe'));
    await userEvent.clear(screen.getByLabelText('Name'));
    await userEvent.type(screen.getByLabelText('Name'), 'Friday pan');
    await userEvent.click(button('Save'));
    await applyPreset('Neapolitan');
    unmount();

    render(<App />);
    await userEvent.click(button('Saved'));
    expect(screen.getByText('Friday pan')).toBeTruthy();
    expect(screen.getByText('2 × 340 g · 70% hydration · 9 hours')).toBeTruthy();
    await userEvent.type(screen.getByLabelText('Notes'), 'Great crust');
    await userEvent.click(button('Calculator'));
    await userEvent.click(button('Saved'));
    expect((screen.getByLabelText('Notes') as HTMLTextAreaElement).value).toBe('Great crust');

    await userEvent.click(button('Open'));
    expect(button(/Style Preset/).textContent).toMatch(/Detroit$/);
    expect(value('Total Batch', 'Total')).toBe('680 g');

    await userEvent.click(button('Saved'));
    await userEvent.click(button('Delete'));
    await userEvent.click(button('Keep'));
    expect(screen.getByText('Friday pan')).toBeTruthy();
    await userEvent.click(button('Delete'));
    await userEvent.click(button('Delete for good'));
    expect(screen.queryByText('Friday pan')).toBeNull();
  });

  it('asks before a link replaces the current dough', async () => {
    const recipe = calculatorRecipe({ ...DEFAULT_CALC, fermentation: '3 hours' }, { ...defaultSettings, ballWeight: 200 }, 4, 1.5);
    window.location.hash = new URL(recipeLink('From a friend', recipe)).hash;
    render(<App />);
    expect(screen.getByRole('dialog').textContent).toMatch(/From a friend/);
    expect(value('Total Batch', 'Total')).toBe('335 g');
    expect(window.location.hash).toBe('');
    await userEvent.click(button('Open'));
    expect(value('Total Batch', 'Total')).toBe('800 g');
    // The sender's yeast applies to this dough only
    expect(JSON.parse(localStorage.getItem('pizzacalc.settings.v4')!).yeast3h).toBe(defaultSettings.yeast3h);
  });
});
