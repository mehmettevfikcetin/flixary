import { useDeferredValue, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { LuHeart } from 'react-icons/lu';
import { filterEntries, SORTS } from '../lib/archive';
import { formatDay, formatRating } from '../lib/format';
import { COMMON_GENRES } from '../lib/genres';
import { toTitle } from '../lib/library';
import { STATUSES } from '../lib/statuses';
import { Notice, Segments, Select } from './Basics';
import { TitleCard } from './Titles';

const PAGE = 60;

const Caption = ({ entry, showRating }) => {
  const tv = entry.mediaType === 'tv';
  const parts = [];
  if (tv && entry.status !== 'planned' && entry.status !== 'completed' && entry.progress) {
    parts.push(entry.episodeCount ? `${entry.progress}/${entry.episodeCount} bölüm` : `${entry.progress}. bölüm`);
  } else if (entry.status === 'completed' && entry.endDate) {
    parts.push(formatDay(entry.endDate, { day: 'numeric', month: 'short', year: 'numeric' }));
  } else if (entry.releaseDate) {
    parts.push(entry.releaseDate.slice(0, 4));
  }
  return (
    <>
      {parts.map((p) => <span key={p}>{p}</span>)}
      {showRating && entry.userRating > 0 && <span className="their-rating">Puanı {formatRating(entry.userRating)}</span>}
      {entry.favorite && <LuHeart className="fav" aria-label="Favori" />}
    </>
  );
};

/** Kullanıcının izleme arşivi. Seçimler adres çubuğunda durur. */
export const Archive = ({ entries, own }) => {
  const [params, setParams] = useSearchParams();
  const [limit, setLimit] = useState(PAGE);
  const status = params.get('status') ?? '';
  const type = params.get('type') ?? '';
  const genre = params.get('genre') ?? '';
  const sort = params.get('sort') ?? 'added';
  const favorite = params.get('fav') === '1';
  const [text, setText] = useState('');
  const search = useDeferredValue(text);

  const change = (patch) => {
    const next = new URLSearchParams(params);
    for (const [k, v] of Object.entries(patch)) {
      if (v) next.set(k, v); else next.delete(k);
    }
    setLimit(PAGE);
    setParams(next, { replace: true });
  };
  const clear = () => { setText(''); change({ status: '', type: '', genre: '', fav: '' }); };

  if (!entries.length) {
    return own ? (
      <Notice title="Arşivin boş" action={<Link className="button button-primary" to="/movies">Filmlere göz at</Link>}>
        Bir film ya da dizi ekleyince burada görünür.
      </Notice>
    ) : <Notice title="Bu arşivde henüz yapım yok" />;
  }

  const count = (value) => entries.filter((e) => e.status === value).length;
  const shown = filterEntries(entries, { status, type, genre, favorite, sort, text: search });

  return (
    <>
      <Segments
        label="Durum"
        value={status}
        onChange={(value) => change({ status: value })}
        options={[
          { value: '', label: 'Hepsi', count: entries.length },
          ...STATUSES.map((s) => ({ value: s.value, label: own ? s.own : s.other, count: count(s.value) })),
        ]}
      />
      <div className="archive-tools">
        <label className="field archive-search">
          <span>Arşivde ara</span>
          <input type="search" value={text} onChange={(e) => { setText(e.target.value); setLimit(PAGE); }} />
        </label>
        <Select label="Yapım" value={type} onChange={(value) => change({ type: value })}>
          <option value="">Film ve dizi</option>
          <option value="movie">Film</option>
          <option value="tv">Dizi</option>
        </Select>
        <Select label="Tür" value={genre} onChange={(value) => change({ genre: value })}>
          <option value="">Hepsi</option>
          {COMMON_GENRES.map((g) => <option key={g.key} value={g.key}>{g.name}</option>)}
        </Select>
        <Select label="Sırala" value={sort} onChange={(value) => change({ sort: value === 'added' ? '' : value })}>
          {SORTS.map((s) => <option key={s.value} value={s.value}>{!own && s.value === 'mine' ? 'Verdiği puan' : s.label}</option>)}
        </Select>
        <label className="switch">
          <input type="checkbox" checked={favorite} onChange={(e) => change({ fav: e.target.checked ? '1' : '' })} />
          <span>Yalnızca favoriler</span>
        </label>
      </div>
      {shown.length === 0 ? (
        <Notice title="Uyan yapım yok" action={<button type="button" className="button" onClick={clear}>Filtreleri temizle</button>} />
      ) : (
        <>
          <div className="poster-grid">
            {shown.slice(0, limit).map((e) => (
              <TitleCard key={e.docId} title={toTitle(e)} caption={<Caption entry={e} showRating={!own} />} />
            ))}
          </div>
          {shown.length > limit && (
            <div className="load-more">
              <button type="button" className="button button-quiet" onClick={() => setLimit((n) => n + PAGE)}>
                {shown.length - limit} yapım daha göster
              </button>
            </div>
          )}
        </>
      )}
    </>
  );
};
