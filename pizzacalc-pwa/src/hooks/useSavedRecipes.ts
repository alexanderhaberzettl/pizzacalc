import { useEffect, useState } from 'react';
import { MAX_NAME, MAX_NOTES, parseSavedRecipes, Recipe, SavedRecipe } from '../lib/recipes';
import { readStorage, writeStorage } from './usePersistentState';

const KEY = 'pizzacalc.recipes.v1';
const load = () => parseSavedRecipes(readStorage(KEY));

export interface SavedRecipes {
  recipes: SavedRecipe[];
  /** Each returns false when the browser refused to store the change */
  add: (name: string, recipe: Recipe) => boolean;
  setNotes: (id: string, notes: string) => boolean;
  remove: (id: string) => boolean;
}

export function useSavedRecipes(): SavedRecipes {
  const [recipes, setRecipes] = useState(load);

  // Another tab or window changed the list
  useEffect(() => {
    const onStorage = (e: StorageEvent) => { if (e.key === KEY || e.key === null) setRecipes(load()); };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  // Always start from what is stored, so two open windows don't overwrite each other
  const change = (f: (list: SavedRecipe[]) => SavedRecipe[]) => {
    const next = f(load());
    if (!writeStorage(KEY, next)) return false;
    setRecipes(next);
    return true;
  };

  return {
    recipes,
    add: (name, recipe) => change(list => [{
      id: crypto.randomUUID(),
      name: name.trim().slice(0, MAX_NAME) || 'Untitled',
      savedAt: Date.now(),
      notes: '',
      recipe,
    }, ...list]),
    setNotes: (id, notes) => change(list => list.map(r => r.id === id ? { ...r, notes: notes.slice(0, MAX_NOTES) } : r)),
    remove: id => change(list => list.filter(r => r.id !== id)),
  };
}
