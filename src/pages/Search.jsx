import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { LuSearch } from 'react-icons/lu';
import { LoadError, Notice, Poster, PosterGridSkeleton, Segments, Select } from '../components/Basics';
import { LoadMore, TitleCard } from '../components/Titles';
import { filterResults, SEARCH_SORTS } from '../lib/filters';
import { COMMON_GENRES } from '../lib/genres';
import { fetchTitles } from '../lib/tmdb';
import { usePages } from '../lib/useAsync';
import { usePageTitle } from '../lib/usePage';

const TYPES = [
  { value: 'multi', label: 'Hepsi' },
  { value: 'movie', label: 'Filmler' },
  { value: 'tv', label: 'Diziler' },
  { value: 'person', label: 'Kişiler' },
];
const THIS_YEAR = new Date().getFullYear();
const YEARS = Array.from({ length: 80 }, (_, i) => THIS_YEAR + 1 - i);
const NO_FILTERS = { genre: '', year: '', minRating: '', sort: 'relevance' };

const SearchBox = ({ initial, onSearch }) => {
  const [text, setText] = useState(initial);
  return (
    <form className="search-box" role="search" onSubmit={(e) => { e.preventDefault(); if (text.trim()) onSearch(text.trim()); }}>
      <input
        type="search"
        enterKeyHint="search"
        autoFocus={!initial}
        aria-label="Film, dizi veya kişi ara"
        placeholder="Film, dizi veya kişi ara"
        value={text}
        onChange={(e) => setText(e.target.value)}
      />
      <button type="submit" className="button button-primary"><LuSearch /> Ara</button>
    </form>
  );
};

const Search = () => {
  const [params, setParams] = useSearchParams();
  const term = params.get('q')?.trim() ?? '';
  const type = TYPES.some((t) => t.value === params.get('type')) ? params.get('type') : 'multi';
  const filters = Object.fromEntries(Object.entries(NO_FILTERS).map(([k, v]) => [k, params.get(k) ?? v]));
  const filtering = !!(filters.genre || filters.year || filters.minRating);
  usePageTitle(term ? `“${term}” araması` : 'Ara');

  const pages = usePages(
    (page, signal) => fetchTitles(`/search/${type}`, { query: term, page }, type, signal),
    term ? `search:${type}:${term}` : null,
  );
  const shown = filterResults(pages.items, filters);
  // Karışık aramada fotoğrafsız kişiler yapımların önüne geçmesin.
  const people = shown.filter((i) => i.type === 'person' && (i.poster || type === 'person'));
  const titles = shown.filter((i) => i.type !== 'person');

  const change = (patch) => {
    const next = new URLSearchParams(params);
    for (const [k, v] of Object.entries(patch)) {
      if (v && v !== NO_FILTERS[k] && v !== 'multi') next.set(k, v);
      else next.delete(k);
    }
    setParams(next, { replace: true });
  };

  return (
    <div className="page search-page">
      <h1 className="sr-only">Arama</h1>
      <SearchBox key={term} initial={term} onSearch={(q) => setParams({ q, ...(type !== 'multi' ? { type } : {}) })} />

      {!term && (
        <Notice title="Ne arıyorsun?">
          Film, dizi, oyuncu ya da yönetmen adı yaz. Her sayfada “/” tuşu aramayı açar.
        </Notice>
      )}

      {term && (
        <>
          <Segments label="Sonuç türü" options={TYPES} value={type} onChange={(value) => change({ type: value })} />
          {type !== 'person' && (
            <div className="search-filters">
              <Select label="Tür" value={filters.genre} onChange={(genre) => change({ genre })}>
                <option value="">Hepsi</option>
                {COMMON_GENRES.map((g) => <option key={g.key} value={g.key}>{g.name}</option>)}
              </Select>
              <Select label="Yıl" value={filters.year} onChange={(year) => change({ year })}>
                <option value="">Hepsi</option>
                {YEARS.map((y) => <option key={y} value={y}>{y}</option>)}
              </Select>
              <Select label="En az puan" value={filters.minRating} onChange={(minRating) => change({ minRating })}>
                <option value="">Fark etmez</option>
                {[9, 8, 7, 6, 5].map((n) => <option key={n} value={n}>{n} ve üzeri</option>)}
              </Select>
              <Select label="Sırala" value={filters.sort} onChange={(sort) => change({ sort })}>
                {SEARCH_SORTS.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
              </Select>
              {filtering && <button type="button" className="text-button" onClick={() => change(NO_FILTERS)}>Filtreleri temizle</button>}
            </div>
          )}

          {pages.loading && <PosterGridSkeleton />}
          {pages.error && pages.items.length === 0 && <LoadError what="Arama sonuçları" onRetry={pages.retry} />}

          {!pages.loading && !pages.error && pages.items.length === 0 && (
            <Notice title={`“${term}” için sonuç bulunamadı`}>
              Yazımı kontrol et ya da yapımın özgün adıyla ara.
            </Notice>
          )}
          {pages.items.length > 0 && shown.length === 0 && (
            <Notice
              title="Filtrelere uyan sonuç yok"
              action={<button type="button" className="button" onClick={() => change(NO_FILTERS)}>Filtreleri temizle</button>}
            >
              {`Yüklenen ${pages.items.length} sonucun hiçbiri seçtiğin filtrelere uymuyor.`}
            </Notice>
          )}

          {people.length > 0 && (
            <div className="people-results">
              {people.map((p) => (
                <Link key={p.id} to={`/person/${p.id}`}>
                  <Poster path={p.poster} title={p.title} size="w185" />
                  <strong>{p.title}</strong>
                </Link>
              ))}
            </div>
          )}
          {titles.length > 0 && (
            <>
              {filtering && <p className="result-count">{`Yüklenen ${pages.items.length} sonucun ${shown.length} tanesi filtreye uyuyor`}</p>}
              <div className="poster-grid">{titles.map((t) => <TitleCard key={`${t.type}${t.id}`} title={t} />)}</div>
            </>
          )}
          {pages.items.length > 0 && <LoadMore pages={pages} />}
        </>
      )}
    </div>
  );
};

export default Search;
