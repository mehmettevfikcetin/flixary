import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { LuSlidersHorizontal } from 'react-icons/lu';
import { LoadError, Notice, PosterGridSkeleton, Select } from '../components/Basics';
import { Dialog } from '../components/Dialog';
import { LoadMore, TitleCard } from '../components/Titles';
import {
  countActive, DEFAULT_FILTERS, DISCOVER_SORTS, filtersToParams, LANGUAGES, parseFilters,
  toDiscoverQuery, TV_STATUSES,
} from '../lib/filters';
import { formatNumber } from '../lib/format';
import { genresFor } from '../lib/genres';
import { fetchPlatforms, fetchTitles, imageUrl } from '../lib/tmdb';
import { useAsync, usePages } from '../lib/useAsync';
import { useFlood, usePageTitle } from '../lib/usePage';

const THIS_YEAR = new Date().getFullYear();
const YEARS = Array.from({ length: THIS_YEAR + 1 - 1919 }, (_, i) => THIS_YEAR + 1 - i);

const FilterFields = ({ type, filters, onChange }) => {
  const { data: platforms } = useAsync((signal) => fetchPlatforms(type, signal), `platforms:${type}`);
  const toggleGenre = (id) => onChange({
    genres: filters.genres.includes(id) ? filters.genres.filter((g) => g !== id) : [...filters.genres, id],
  });

  return (
    <div className="filter-fields">
      {platforms && (
        <fieldset className="field">
          <legend>Platform</legend>
          <div className="platform-picker">
            {platforms.map((p) => (
              <button
                key={p.id}
                type="button"
                title={p.name}
                aria-label={p.name}
                aria-pressed={filters.platform === String(p.id)}
                onClick={() => onChange({ platform: filters.platform === String(p.id) ? '' : String(p.id) })}
              >
                <img src={imageUrl(p.logo, 'w92')} alt="" />
              </button>
            ))}
          </div>
        </fieldset>
      )}
      <fieldset className="field">
        <legend>Tür</legend>
        <div className="genre-picker">
          {genresFor(type).map((g) => (
            <button key={g.id} type="button" aria-pressed={filters.genres.includes(g.id)} onClick={() => toggleGenre(g.id)}>
              {g.name}
            </button>
          ))}
        </div>
      </fieldset>
      <div className="field-pair">
        <Select label="İlk yıl" value={filters.yearFrom} onChange={(yearFrom) => onChange({ yearFrom })}>
          <option value="">Hepsi</option>
          {YEARS.map((y) => <option key={y} value={y}>{y}</option>)}
        </Select>
        <Select label="Son yıl" value={filters.yearTo} onChange={(yearTo) => onChange({ yearTo })}>
          <option value="">Hepsi</option>
          {YEARS.map((y) => <option key={y} value={y}>{y}</option>)}
        </Select>
      </div>
      <Select label="En az puan" value={filters.minRating} onChange={(minRating) => onChange({ minRating })}>
        <option value="">Fark etmez</option>
        {[9, 8, 7, 6, 5].map((n) => <option key={n} value={n}>{n} ve üzeri</option>)}
      </Select>
      <Select label="Özgün dil" value={filters.language} onChange={(language) => onChange({ language })}>
        <option value="">Fark etmez</option>
        {LANGUAGES.map((l) => <option key={l.code} value={l.code}>{l.name}</option>)}
      </Select>
      {type === 'tv' && (
        <Select label="Yayın durumu" value={filters.status} onChange={(status) => onChange({ status })}>
          <option value="">Fark etmez</option>
          {TV_STATUSES.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
        </Select>
      )}
      <label className="switch">
        <input type="checkbox" checked={filters.includeAnime} onChange={(e) => onChange({ includeAnime: e.target.checked })} />
        <span>Animeleri de göster</span>
      </label>
    </div>
  );
};

const Discover = ({ type }) => {
  const [params, setParams] = useSearchParams();
  const [sheet, setSheet] = useState(false);
  const filters = parseFilters(params);
  const query = toDiscoverQuery(filters, type);
  const key = `discover:${type}:${JSON.stringify(query)}`;
  const pages = usePages((page, signal) => fetchTitles(`/discover/${type}`, { ...query, page }, type, signal), key);
  const active = countActive(filters);
  usePageTitle(type === 'movie' ? 'Filmler' : 'Diziler');
  useFlood(null);

  const change = (patch) => setParams(filtersToParams({ ...filters, ...patch }), { replace: true });
  const clear = () => setParams(filtersToParams({ ...DEFAULT_FILTERS, sortBy: filters.sortBy }), { replace: true });
  const fields = <FilterFields type={type} filters={filters} onChange={change} />;

  return (
    <div className="page discover">
      <header className="discover-head">
        <h1 className="type-switch">
          <Link to="/movies" aria-current={type === 'movie' ? 'page' : undefined}>Filmler</Link>
          <Link to="/series" aria-current={type === 'tv' ? 'page' : undefined}>Diziler</Link>
        </h1>
        <div className="discover-tools">
          <button type="button" className="button filter-open" onClick={() => setSheet(true)}>
            <LuSlidersHorizontal /> Filtreler {active > 0 && <span className="count">{active}</span>}
          </button>
          <Select label="Sırala" value={filters.sortBy} onChange={(sortBy) => change({ sortBy })}>
            {DISCOVER_SORTS.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
          </Select>
        </div>
      </header>

      <div className="discover-layout">
        <aside className="filter-side" aria-label="Filtreler">
          {active > 0 && <button type="button" className="text-button" onClick={clear}>Filtreleri temizle ({active})</button>}
          {fields}
        </aside>
        <div>
          {pages.loading && <PosterGridSkeleton count={18} />}
          {pages.error && pages.items.length === 0 && <LoadError what="Sonuçlar" onRetry={pages.retry} />}
          {!pages.loading && !pages.error && pages.items.length === 0 && (
            <Notice
              title="Bu filtrelere uyan yapım yok"
              action={<button type="button" className="button" onClick={clear}>Filtreleri temizle</button>}
            >
              Bir türü ya da puan sınırını kaldırmayı dene.
            </Notice>
          )}
          {pages.items.length > 0 && (
            <>
              <p className="result-count">{formatNumber(pages.totalResults)} yapım</p>
              <div className="poster-grid">{pages.items.map((t) => <TitleCard key={t.id} title={t} />)}</div>
              <LoadMore pages={pages} />
            </>
          )}
        </div>
      </div>

      {sheet && (
        <Dialog
          title="Filtreler"
          onClose={() => setSheet(false)}
          footer={(
            <>
              {active > 0 && <button type="button" className="button button-quiet push" onClick={clear}>Temizle</button>}
              <button type="button" className="button button-primary" onClick={() => setSheet(false)}>
                {pages.loading ? 'Sonuçları göster' : `${formatNumber(pages.totalResults)} sonucu göster`}
              </button>
            </>
          )}
        >
          {fields}
        </Dialog>
      )}
    </div>
  );
};

export default Discover;
