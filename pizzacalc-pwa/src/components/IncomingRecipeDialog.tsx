import { useState } from 'react';
import { describeRecipe, IncomingRecipe, Recipe } from '../lib/recipes';
import { Modal } from './ui';

/** Shown after following a recipe link; nothing changes until the user decides. */
export default function IncomingRecipeDialog({ incoming, onOpen, onSave, onClose }: {
  incoming: IncomingRecipe; onOpen: (r: Recipe) => void; onSave: (name: string, r: Recipe) => boolean; onClose: () => void;
}) {
  const [failed, setFailed] = useState(false);
  if (incoming === 'invalid') {
    return (
      <Modal title="Shared Recipe" onClose={onClose}>
        <p>This recipe link is damaged or incomplete. Ask for it again, or check that you copied all of it.</p>
      </Modal>
    );
  }
  const { name, recipe } = incoming;
  return (
    <Modal title="Shared Recipe" onClose={onClose}>
      <div className="recipe-preset-name">{name}</div>
      <p className="recipe-preset-desc">{describeRecipe(recipe)}</p>
      {failed && <p className="notice" role="alert">Your browser did not allow saving. You can still open the recipe.</p>}
      <button className="calc-btn" onClick={() => onOpen(recipe)}>Open</button>
      <button className="calc-btn secondary" onClick={() => setFailed(!onSave(name, recipe))}>Save for later</button>
      <p className="hint">Opening it replaces the dough currently in your {recipe.mode === 'nerd' ? 'Nerd Mode' : 'calculator'}.</p>
    </Modal>
  );
}
