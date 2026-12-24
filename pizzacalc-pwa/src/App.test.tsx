import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import App from './App';

vi.mock('virtual:pwa-register/react', () => ({
  useRegisterSW: () => ({ needRefresh: [false, () => {}], updateServiceWorker: () => {} }),
}));

beforeEach(() => localStorage.clear());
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
