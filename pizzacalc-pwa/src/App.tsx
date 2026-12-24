import { useEffect, useState } from 'react';
import CalculatorView from './components/CalculatorView';
import IncomingRecipeDialog from './components/IncomingRecipeDialog';
import Navigation, { Tab } from './components/Navigation';
import NerdModeView from './components/NerdModeView';
import RecipesView from './components/RecipesView';
import SavedView from './components/SavedView';
import UpdateBanner from './components/UpdateBanner';
import { SettingsProvider, useSettings } from './context/SettingsContext';
import { usePersistentState } from './hooks/usePersistentState';
import { useSavedRecipes } from './hooks/useSavedRecipes';
import { readRecipeHash, Recipe } from './lib/recipes';
import { parseCalcState, parseNerdState } from './lib/state';

function Pizzacalc() {
  const [tab, setTab] = useState<Tab>('calculator');
  const [calc, setCalc] = usePersistentState('pizzacalc.calculator.v1', parseCalcState);
  const [nerd, setNerd] = usePersistentState('pizzacalc.nerd.v1', parseNerdState);
  const { updateSettings } = useSettings();
  const saved = useSavedRecipes();
  const [incoming, setIncoming] = useState(() => readRecipeHash(window.location.hash));

  // Recipe links: read them once, then clean up the address
  useEffect(() => {
    const clearHash = () => window.history.replaceState(null, '', window.location.pathname + window.location.search);
    if (readRecipeHash(window.location.hash)) clearHash();
    const onHashChange = () => {
      const recipe = readRecipeHash(window.location.hash);
      if (!recipe) return;
      setIncoming(recipe);
      clearHash();
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  const openRecipe = (r: Recipe) => {
    if (r.mode === 'nerd') {
      setNerd(r.nerd);
      setTab('nerd');
    } else {
      updateSettings(r.dough);
      setCalc(r.calc);
      setTab('calculator');
    }
    setIncoming(null);
    window.scrollTo(0, 0);
  };

  const saveIncoming = (name: string, r: Recipe) => {
    if (!saved.add(name, r)) return false;
    setIncoming(null);
    setTab('saved');
    return true;
  };

  return (
    <div className="app">
      <main className="app-main">
        {tab === 'calculator' && <CalculatorView calc={calc} setCalc={setCalc} onSave={saved.add} />}
        {tab === 'recipes' && <RecipesView />}
        {tab === 'saved' && <SavedView store={saved} onOpen={openRecipe} />}
        {tab === 'nerd' && <NerdModeView state={nerd} setState={setNerd} onSave={saved.add} />}
      </main>
      <Navigation active={tab} onChange={setTab} />
      <UpdateBanner />
      {incoming && (
        <IncomingRecipeDialog incoming={incoming} onOpen={openRecipe} onSave={saveIncoming} onClose={() => setIncoming(null)} />
      )}
    </div>
  );
}

export default function App() {
  return (
    <SettingsProvider>
      <Pizzacalc />
    </SettingsProvider>
  );
}
