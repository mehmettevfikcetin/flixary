import { useState } from 'react';
import { formatNumber, formatRating, formatWatchTime } from '../lib/format';
import { computeStats } from '../lib/stats';
import { STATUSES } from '../lib/statuses';
import { Notice } from './Basics';
import { Bars, Columns } from './Charts';
import { YearBand } from './YearBand';

const MONTH = new Intl.DateTimeFormat('tr-TR', { month: 'short' });
const MONTH_LONG = new Intl.DateTimeFormat('tr-TR', { month: 'long', year: 'numeric' });

export const Stats = ({ entries, own, name }) => {
  const [asTable, setAsTable] = useState(false);
  if (!entries.length) {
    return <Notice title="Gösterilecek istatistik yok">{own && 'Arşivine yapım ekledikçe burası dolar.'}</Notice>;
  }
  const s = computeStats(entries);
  const months = s.months.map((m) => {
    const date = new Date(`${m.key}-01T12:00:00`);
    return { label: MONTH.format(date), long: MONTH_LONG.format(date), movie: m.movie, tv: m.tv };
  });
  const finishedThisYear = months.some((m) => m.movie + m.tv > 0);

  return (
    <div className="stats">
      {own && <YearBand entries={entries} name={name} />}

      <dl className="stat-line">
        <div className="stat-lead">
          <dt>Ekran başında geçen süre</dt>
          <dd>{formatWatchTime(s.minutes)}</dd>
        </div>
        <div><dt>Film</dt><dd>{formatNumber(s.movies)}</dd></div>
        <div><dt>Dizi</dt><dd>{formatNumber(s.series)}</dd></div>
        <div><dt>İzlenen bölüm</dt><dd>{formatNumber(s.episodes)}</dd></div>
        <div><dt>Ortalama puan</dt><dd>{s.averageRating ? formatRating(s.averageRating) : 'Yok'}</dd></div>
      </dl>
      <p className="hint">Süresi bilinmeyen filmler 110, bölümler 45 dakika sayılır.</p>

      <div className="stats-head">
        <h2>Dağılım</h2>
        <label className="switch">
          <input type="checkbox" checked={asTable} onChange={(e) => setAsTable(e.target.checked)} />
          <span>Tablo olarak göster</span>
        </label>
      </div>
      <div className="chart-grid">
        {finishedThisYear && (
          <Columns
            title="Son 12 ayda bitirilenler"
            columnName="Ay"
            asTable={asTable}
            rows={months}
            series={[{ key: 'movie', name: 'Film', slot: 1 }, { key: 'tv', name: 'Dizi', slot: 2 }]}
            note={own && s.undated > 0 ? `Bitiş tarihi girilmemiş ${s.undated} yapım bu grafikte yok.` : null}
          />
        )}
        {s.ratedCount > 0 && (
          <Columns
            title={own ? 'Verdiğin puanlar' : 'Verdiği puanlar'}
            columnName="Puan"
            asTable={asTable}
            rows={s.ratings.map((r) => ({ label: String(r.score), long: `${r.score} puan`, count: r.count }))}
            series={[{ key: 'count', name: 'yapım', slot: 0 }]}
          />
        )}
        <Bars
          title="Duruma göre"
          rows={STATUSES.filter((x) => s.status[x.value]).map((x) => ({ label: own ? x.own : x.other, value: s.status[x.value] }))}
        />
        {s.genres.length > 0 && <Bars title="En çok izlenen türler" rows={s.genres.slice(0, 8).map((g) => ({ label: g.name, value: g.count }))} />}
        {s.decades.length > 1 && (
          <Columns
            title="Yapım yılına göre"
            columnName="Yıllar"
            asTable={asTable}
            rows={s.decades.map((d) => ({ label: `${d.decade}`, long: `${d.decade}–${d.decade + 9}`, count: d.count }))}
            series={[{ key: 'count', name: 'yapım', slot: 0 }]}
          />
        )}
      </div>
    </div>
  );
};
