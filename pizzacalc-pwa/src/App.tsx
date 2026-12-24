import { useState } from 'react';
import CalculatorView from './components/CalculatorView';
import RecipesView from './components/RecipesView';
import NerdModeView from './components/NerdModeView';
import Navigation, { Tab } from './components/Navigation';
import UpdateBanner from './components/UpdateBanner';
import { SettingsProvider } from './context/SettingsContext';

export default function App() {
  const [tab, setTab] = useState<Tab>('calculator');

  return (
    <SettingsProvider>
      <div className="app">
        <main className="app-main">
          {tab === 'calculator' && <CalculatorView />}
          {tab === 'recipes' && <RecipesView />}
          {tab === 'nerd' && <NerdModeView />}
        </main>
        <Navigation active={tab} onChange={setTab} />
        <UpdateBanner />
      </div>
    </SettingsProvider>
  );
}
