import { useState } from 'react';
import { SavedRecipes } from '../hooks/useSavedRecipes';
import { shareLabel, useShare } from '../hooks/useShare';
import { describeRecipe, MAX_NOTES, Recipe, recipeLink, SavedRecipe } from '../lib/recipes';

function SavedCard({ saved, store, onOpen }: { saved: SavedRecipe; store: SavedRecipes; onOpen: (r: Recipe) => void }) {
  const [confirming, setConfirming] = useState(false);
  const [notes, setNotes] = useState(saved.notes);
  const [failed, setFailed] = useState(false);
  const { status, share } = useShare();
  const notesId = `notes-${saved.id}`;

  return (
    <section className="card" aria-label={saved.name}>
      <div className="recipe-preset-name">{saved.name}</div>
      <div className="recipe-preset-desc">{describeRecipe(saved.recipe)}</div>
      {saved.savedAt > 0 && (
        <div className="recipe-preset-desc">Saved {new Date(saved.savedAt).toLocaleDateString(undefined, { dateStyle: 'medium' })}</div>
      )}
      <label className="field-label" htmlFor={notesId}>Notes</label>
      <textarea id={notesId} className="text-input" rows={3} maxLength={MAX_NOTES} value={notes}
        placeholder="How did it turn out? What would you change?"
        onChange={e => { setNotes(e.target.value); setFailed(!store.setNotes(saved.id, e.target.value)); }} />
      {failed && <p className="notice" role="alert">Your browser did not allow saving this note.</p>}
      <div className="button-row">
        {confirming ? (
          <>
            <button className="small-btn danger" onClick={() => store.remove(saved.id)}>Delete for good</button>
            <button className="small-btn" onClick={() => setConfirming(false)}>Keep</button>
          </>
        ) : (
          <>
            <button className="small-btn primary" onClick={() => onOpen(saved.recipe)}>Open</button>
            <button className="small-btn" onClick={() => share(saved.name, recipeLink(saved.name, saved.recipe))}>
              {shareLabel(status, 'Share link')}
            </button>
            <button className="small-btn danger" onClick={() => setConfirming(true)}>Delete</button>
          </>
        )}
      </div>
    </section>
  );
}

export default function SavedView({ store, onOpen }: { store: SavedRecipes; onOpen: (r: Recipe) => void }) {
  return (
    <div className="view">
      <h1>Saved Recipes</h1>
      {store.recipes.length === 0
        ? <section className="card"><p className="empty">Nothing saved yet. Set up a dough in the Calculator or in Nerd Mode, then tap Save Recipe.</p></section>
        : (
          <>
            {store.recipes.map(r => <SavedCard key={r.id} saved={r} store={store} onOpen={onOpen} />)}
            <p className="hint">Recipes and notes are stored only in this browser. Share a link to use a recipe on another device; your notes are not part of it.</p>
          </>
        )}
    </div>
  );
}
