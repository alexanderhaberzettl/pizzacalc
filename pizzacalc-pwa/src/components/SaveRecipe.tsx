import { FormEvent, useId, useState } from 'react';
import { MAX_NAME } from '../lib/recipes';
import { Modal } from './ui';

/** Button that asks for a name and saves the current dough. */
export default function SaveRecipe({ suggestedName, onSave }: {
  suggestedName: string; onSave: (name: string) => boolean;
}) {
  const id = useId();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState('');
  const [status, setStatus] = useState<'idle' | 'saved' | 'failed'>('idle');

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (onSave(name || suggestedName)) {
      setOpen(false);
      setStatus('saved');
      setTimeout(() => setStatus('idle'), 2000);
    } else {
      setStatus('failed');
    }
  };

  return (
    <>
      <button className="calc-btn secondary" onClick={() => { setName(suggestedName); setStatus('idle'); setOpen(true); }}>
        {status === 'saved' ? 'Saved' : 'Save Recipe'}
      </button>
      {open && (
        <Modal title="Save Recipe" onClose={() => setOpen(false)}>
          <form onSubmit={submit}>
            <label className="field-label" htmlFor={id}>Name</label>
            <input id={id} className="text-input" value={name} maxLength={MAX_NAME} autoComplete="off"
              onChange={e => setName(e.target.value)} />
            {status === 'failed' && <p className="notice" role="alert">Your browser did not allow saving. Storage may be full or turned off.</p>}
            <button className="calc-btn" type="submit">Save</button>
          </form>
        </Modal>
      )}
    </>
  );
}
