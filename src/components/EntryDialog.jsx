import { useId, useState } from 'react';
import { LuGlobe, LuHeart, LuLock, LuMinus, LuPlus } from 'react-icons/lu';
import { formatRating, today } from '../lib/format';
import { dateError, listHas } from '../lib/library';
import { STATUSES } from '../lib/statuses';
import { fetchEntryDetails } from '../lib/tmdb';
import { useAsync } from '../lib/useAsync';
import { useLibrary } from '../state/contexts';
import { Loading, Poster, Segments } from './Basics';
import { Dialog } from './Dialog';

const RATING_WORDS = [
  'Berbat', 'Çok kötü', 'Kötü', 'Zayıf', 'Vasat', 'Fena değil', 'İyi', 'Çok iyi', 'Harika', 'Başyapıt',
];

const RatingField = ({ value, onChange }) => {
  const id = useId();
  return (
    <div className="field rating-field">
      <div className="rating-head">
        <label htmlFor={id}>Puanın</label>
        <output htmlFor={id}>
          {value ? <><strong>{formatRating(value)}</strong> {RATING_WORDS[Math.ceil(value) - 1]}</> : 'Puan verilmedi'}
        </output>
        {value > 0 && <button type="button" className="text-button" onClick={() => onChange(0)}>Puanı sil</button>}
      </div>
      <input
        id={id}
        type="range"
        min="0"
        max="10"
        step="0.5"
        value={value}
        style={{ '--fill': `${value * 10}%` }}
        aria-valuetext={value ? `10 üzerinden ${formatRating(value)}` : 'Puan verilmedi'}
        onChange={(e) => onChange(Number(e.target.value))}
      />
    </div>
  );
};

const DateField = ({ label, value, min, onChange, invalid, describedBy }) => {
  const id = useId();
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <div className="date-row">
        <input
          id={id}
          type="date"
          value={value}
          min={min || undefined}
          aria-invalid={invalid || undefined}
          aria-describedby={describedBy}
          onChange={(e) => onChange(e.target.value)}
        />
        <button type="button" className="text-button" onClick={() => onChange(value ? '' : today())}>
          {value ? 'Sil' : 'Bugün'}
        </button>
      </div>
    </div>
  );
};

const VISIBILITY = [
  { value: 'mine', label: <><LuLock aria-hidden="true" /> Yalnızca ben</> },
  { value: 'all', label: <><LuGlobe aria-hidden="true" /> Herkes</> },
];

const NoteField = ({ form, set, hidden }) => (
  <div className="field note-field">
    <div className="note-head">
      <label htmlFor="entry-note">Not</label>
      {!hidden && (
        <Segments
          label="Notu kim görsün"
          options={VISIBILITY}
          value={form.notePublic ? 'all' : 'mine'}
          onChange={(value) => set({ notePublic: value === 'all' })}
        />
      )}
    </div>
    <textarea
      id="entry-note"
      rows="3"
      maxLength="1000"
      value={form.note}
      aria-describedby="entry-note-hint"
      onChange={(e) => set({ note: e.target.value })}
    />
    <span className="hint" id="entry-note-hint">
      {hidden && 'Profilin gizli olduğu için notlarını yalnızca sen görürsün.'}
      {!hidden && (form.notePublic
        ? 'Bu not arşivinde ve yapımın sayfasında herkese görünür.'
        : 'Bu notu yalnızca sen görürsün.')}
    </span>
    {!hidden && form.notePublic && (
      <label className="switch">
        <input type="checkbox" checked={form.noteSpoiler} onChange={(e) => set({ noteSpoiler: e.target.checked })} />
        <span>Sürprizi bozan bilgi içeriyor</span>
      </label>
    )}
  </div>
);

const EntryForm = ({ title, entry, onClose }) => {
  const library = useLibrary();
  const [form, setForm] = useState(() => ({
    status: entry?.status ?? 'planned',
    userRating: entry?.userRating ?? 0,
    progress: entry?.progress ?? 0,
    startDate: entry?.startDate || '',
    endDate: entry?.endDate || '',
    favorite: !!entry?.favorite,
    note: library.noteFor(entry),
    notePublic: !!library.noteRecord(entry)?.isPublic,
    noteSpoiler: !!library.noteRecord(entry)?.spoiler,
    listIds: library.lists.filter((l) => listHas(l, title.id, title.type)).map((l) => l.id),
  }));
  const [saving, setSaving] = useState(false);
  const set = (patch) => setForm((prev) => ({ ...prev, ...patch }));

  // Dizi eklendiğinden beri yeni bölüm çıkmış olabilir.
  const { data: details } = useAsync(
    () => fetchEntryDetails('tv', title.id),
    title.type === 'tv' ? `episodes:${title.id}` : null,
  );
  const total = details?.episodeCount || entry?.episodeCount || null;
  const error = dateError(form.startDate, form.endDate);
  const errorId = useId();
  const started = form.status !== 'planned';

  const chooseStatus = (status) => set({
    status,
    ...(status === 'completed' && total ? { progress: total } : {}),
    ...(status === 'planned' && !entry ? { userRating: 0 } : {}),
    // Durumu şimdi değişen kaydın tarihi bugündür; istenirse aşağıdan düzeltilir.
    ...(entry && status === 'completed' && entry.status !== 'completed' && !form.endDate ? { endDate: today() } : {}),
    ...(entry?.status === 'planned' && status === 'watching' && !form.startDate ? { startDate: today() } : {}),
  });
  const setProgress = (value) =>
    set({ progress: Math.max(0, Math.min(Number.isNaN(value) ? 0 : value, total ?? 9999)) });

  const submit = async (event) => {
    event.preventDefault();
    if (error || saving) return;
    setSaving(true);
    const ok = entry
      ? await library.save(entry, title, form, details)
      : await library.add(title, form);
    if (ok) onClose();
    else setSaving(false);
  };

  return (
    <Dialog
      title={entry ? 'Kaydı düzenle' : 'Listeye ekle'}
      onClose={onClose}
      footer={(
        <>
          {entry && (
            <button
              type="button"
              className="button button-quiet push"
              onClick={() => { onClose(); library.remove(title); }}
            >
              Listemden kaldır
            </button>
          )}
          <button type="submit" form="entry-form" className="button button-primary" disabled={saving || !!error}>
            {saving ? 'Kaydediliyor' : entry ? 'Kaydet' : 'Listeye ekle'}
          </button>
        </>
      )}
    >
      <form id="entry-form" className="entry-form" onSubmit={submit}>
        <div className="entry-title">
          <Poster path={title.poster} title={title.title} size="w185" eager />
          <div>
            <strong>{title.title}</strong>
            <span className="muted">{[title.type === 'tv' ? 'Dizi' : 'Film', title.date?.slice(0, 4)].filter(Boolean).join(', ')}</span>
          </div>
          <button
            type="button"
            className="icon-button favorite"
            aria-pressed={form.favorite}
            aria-label={form.favorite ? 'Favorilerden çıkar' : 'Favorilere ekle'}
            onClick={() => set({ favorite: !form.favorite })}
          >
            <LuHeart />
          </button>
        </div>

        <fieldset className="status-picker">
          <legend className="sr-only">Durum</legend>
          {STATUSES.map((s) => (
            <label key={s.value} data-status={s.value}>
              <input
                type="radio"
                name="status"
                value={s.value}
                checked={form.status === s.value}
                onChange={() => chooseStatus(s.value)}
              />
              <span>{s.own}</span>
            </label>
          ))}
        </fieldset>

        {title.type === 'tv' && started && (
          <div className="field">
            <label htmlFor="entry-progress">İzlediğin bölüm</label>
            <div className="stepper">
              <button type="button" aria-label="Bir bölüm azalt" onClick={() => setProgress(form.progress - 1)}><LuMinus /></button>
              <input
                id="entry-progress"
                type="number"
                inputMode="numeric"
                min="0"
                max={total ?? undefined}
                value={form.progress}
                onChange={(e) => setProgress(parseInt(e.target.value, 10))}
              />
              <button type="button" aria-label="Bir bölüm artır" onClick={() => setProgress(form.progress + 1)}><LuPlus /></button>
              {total && <span className="muted">toplam {total}</span>}
            </div>
          </div>
        )}

        {(started || form.userRating > 0) && (
          <RatingField value={form.userRating} onChange={(userRating) => set({ userRating })} />
        )}

        {(started || form.startDate || form.endDate) && (
          <div className="date-fields">
            <DateField label="Başladığın gün" value={form.startDate} onChange={(startDate) => set({ startDate })} />
            <DateField
              label="Bitirdiğin gün"
              value={form.endDate}
              min={form.startDate}
              invalid={!!error}
              describedBy={error ? errorId : undefined}
              onChange={(endDate) => set({ endDate })}
            />
            {error && <p className="field-error" id={errorId}>{error}</p>}
          </div>
        )}

        <NoteField form={form} set={set} hidden={!!library.profile?.isPrivate} />

        {library.lists.length > 0 && (
          <fieldset className="field list-checks">
            <legend>Özel listeler</legend>
            {library.lists.map((list) => (
              <label key={list.id}>
                <input
                  type="checkbox"
                  checked={form.listIds.includes(list.id)}
                  onChange={(e) => set({
                    listIds: e.target.checked
                      ? [...form.listIds, list.id]
                      : form.listIds.filter((id) => id !== list.id),
                  })}
                />
                <span>{list.name}</span>
              </label>
            ))}
          </fieldset>
        )}
      </form>
    </Dialog>
  );
};

export const EntryDialog = ({ title, onClose }) => {
  const { ready, find } = useLibrary();
  // Kayıt, pencere açıldığı andaki hâliyle düzenlenir; liste hazır olmadan form açılmaz.
  if (!ready) return <Dialog title="Listen yükleniyor" size="small" onClose={onClose}><Loading /></Dialog>;
  return <EntryForm key={`${title.type}:${title.id}`} title={title} entry={find(title.id, title.type)} onClose={onClose} />;
};
