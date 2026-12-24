import { useState } from 'react';
import { listHas } from '../lib/library';
import { useLibrary } from '../state/contexts';
import { Dialog } from './Dialog';

const COLORS = [
  { value: '#b5483a', name: 'Kiremit' },
  { value: '#b0762b', name: 'Hardal' },
  { value: '#5f7a34', name: 'Zeytin' },
  { value: '#2b7a63', name: 'Çam' },
  { value: '#2f7291', name: 'Petrol' },
  { value: '#4a5f9e', name: 'Lacivert' },
  { value: '#944a72', name: 'Vişne' },
  { value: '#6b6b6b', name: 'Gri' },
];

/** list verilirse düzenler, verilmezse oluşturur. */
export const ListFormDialog = ({ list, onClose, onCreated }) => {
  const library = useLibrary();
  const [name, setName] = useState(list?.name ?? '');
  const [description, setDescription] = useState(list?.description ?? '');
  const [color, setColor] = useState(list?.color ?? COLORS[4].value);
  const [saving, setSaving] = useState(false);
  const palette = COLORS.some((c) => c.value === color) ? COLORS : [{ value: color, name: 'Şimdiki renk' }, ...COLORS];

  const submit = async (event) => {
    event.preventDefault();
    if (!name.trim() || saving) return;
    setSaving(true);
    const fields = { name, description, color };
    const result = list ? await library.updateList(list.id, fields) : await library.createList(fields);
    if (!result) { setSaving(false); return; }
    onClose();
    if (!list) onCreated?.(result);
  };

  return (
    <Dialog
      title={list ? 'Listeyi düzenle' : 'Yeni liste'}
      size="small"
      onClose={onClose}
      footer={(
        <button type="submit" form="list-form" className="button button-primary" disabled={!name.trim() || saving}>
          {list ? 'Kaydet' : 'Listeyi oluştur'}
        </button>
      )}
    >
      <form id="list-form" onSubmit={submit}>
        <div className="field">
          <label htmlFor="list-name">Ad</label>
          <input id="list-name" value={name} maxLength="40" required autoFocus placeholder="Yağmurlu pazar filmleri" onChange={(e) => setName(e.target.value)} />
        </div>
        <div className="field">
          <label htmlFor="list-description">Açıklama</label>
          <textarea id="list-description" rows="2" maxLength="200" value={description} onChange={(e) => setDescription(e.target.value)} />
        </div>
        <fieldset className="field swatches">
          <legend>Renk</legend>
          {palette.map((c) => (
            <label key={c.value} style={{ '--swatch': c.value }}>
              <input type="radio" name="color" checked={color === c.value} onChange={() => setColor(c.value)} />
              <span className="sr-only">{c.name}</span>
            </label>
          ))}
        </fieldset>
      </form>
    </Dialog>
  );
};

/** Bir yapımın hangi özel listelerde olduğunu düzenler. */
export const ListsDialog = ({ title, onClose }) => {
  const { lists, setLists } = useLibrary();
  const [creating, setCreating] = useState(false);
  const [chosen, setChosen] = useState(
    () => lists.filter((l) => listHas(l, title.id, title.type)).map((l) => l.id),
  );

  if (creating) {
    return <ListFormDialog onClose={() => setCreating(false)} onCreated={(id) => setChosen((ids) => [...ids, id])} />;
  }

  return (
    <Dialog
      title="Listelere ekle"
      size="small"
      onClose={onClose}
      footer={(
        <>
          <button type="button" className="button button-quiet push" onClick={() => setCreating(true)}>Yeni liste</button>
          {lists.length > 0 && (
            <button type="button" className="button button-primary" onClick={() => { onClose(); setLists(title, chosen); }}>Kaydet</button>
          )}
        </>
      )}
    >
      <p className="muted">{title.title}</p>
      {lists.length === 0 ? (
        <p>Henüz özel listen yok. Bir tane oluşturup bu yapımı ekleyebilirsin.</p>
      ) : (
        <div className="list-checks">
          {lists.map((list) => (
            <label key={list.id}>
              <input
                type="checkbox"
                checked={chosen.includes(list.id)}
                onChange={(e) => setChosen((ids) => (e.target.checked ? [...ids, list.id] : ids.filter((id) => id !== list.id)))}
              />
              <span>{list.name}</span>
              <span className="muted">{list.items?.length ?? 0}</span>
            </label>
          ))}
        </div>
      )}
    </Dialog>
  );
};
