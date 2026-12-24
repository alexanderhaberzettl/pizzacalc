export type AmountMode = 'pizzas' | 'flour';

export const MAX_PIZZAS = 50;

export interface FlourAmount {
  pizzas: number;      // at least 1, so there is always a recipe to show
  enough: boolean;     // false when the flour does not even make one pizza
  used: number;
  left: number;
}

/** How many whole pizzas a given amount of flour makes. */
export function pizzasFromFlour(flourGrams: number, flourPerPizza: number): FlourAmount {
  // The epsilon keeps e.g. exactly 2 pizzas' worth of flour from rounding down to 1
  const possible = Math.floor(flourGrams / flourPerPizza + 1e-6);
  const pizzas = Math.max(1, Math.min(MAX_PIZZAS, possible));
  const used = pizzas * flourPerPizza;
  return { pizzas, enough: possible >= 1, used, left: Math.max(0, flourGrams - used) };
}
