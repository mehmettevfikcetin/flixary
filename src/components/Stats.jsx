import { useEffect, useState } from 'react';
import { LuDownload, LuShare2 } from 'react-icons/lu';
import { formatNumber, formatRating, formatWatchTime } from '../lib/format';
import { computeStats } from '../lib/stats';
import { STATUSES } from '../lib/statuses';
import { showToast } from '../lib/toast';
import { useFilmColor } from '../lib/useFilmColor';
import { drawYearCard, yearSummary } from '../lib/yearCard';
import { Loading, Notice } from './Basics';
import { Bars, Columns } from './Charts';
import { Dialog } from './Dialog';

const MONTH = new Intl.DateTimeFormat('tr-TR', { month: 'short' });
const MONTH_LONG = new Intl.DateTimeFormat('tr-TR', { month: 'long', year: 'numeric' });

const YearDialog = ({ summary, name, color, onClose }) => {
  const [card, setCard] = useState(null);
  const [failed, setFailed] = useState(false);
  const file = card && new File([card.blob], `flixary-${summary.year}.png`, { type: 'image/png' });
  const canShare = !!file && navigator.canShare?.({ files: [file] }) && matchMedia('(pointer: coarse)').matches;

  useEffect(() => {
    let url = null;
    let active = true;
    drawYearCard(summary, { name, color }).then((blob) => {
      if (!active) return;
      url = URL.createObjectURL(blob);
      setCard({ blob, url });
    }, (error) => {
      console.error('Yıl özeti hazırlanamadı:', error);
      if (active) setFailed(true);
    });
    return () => { active = false; if (url) URL.revokeObjectURL(url); };
    // Pencere açıldığı andaki verilerle bir kez çizilir.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const shareCard = async () => {
    try { await navigator.share({ files: [file] }); } catch (error) {
      if (error.name !== 'AbortError') showToast('Paylaşılamadı. Görseli indirip paylaşabilirsin.', 'error');
    }
  };

  return (
    <Dialog
      title={`${summary.year} özetin`}
      size="small"
      onClose={onClose}
      footer={card && (
        <>
          <a className="button button-quiet push" href={card.url} download={file.name}><LuDownload /> İndir</a>
          {canShare && <button type="button" className="button button-primary" onClick={shareCard}><LuShare2 /> Paylaş</button>}
        </>
      )}
    >
      {failed && <p>Görsel hazırlanamadı. Bağlantını kontrol edip pencereyi yeniden aç.</p>}
      {!card && !failed && <Loading label="Görsel hazırlanıyor" />}
      {card && <img className="year-card" src={card.url} alt={`${summary.year} yılında ${summary.count} yapım bitirdin`} />}
    </Dialog>
  );
};

const YearBand = ({ entries, name }) => {
  const [open, setOpen] = useState(false);
  const now = new Date();
  const summary = yearSummary(entries, now.getFullYear());
  const color = useFilmColor(summary.best[0]?.poster);
  if (summary.count < 3) return null;
  return (
    <>
      <section className="year-band" style={{ '--fh': color?.h ?? 0, '--fc': color?.c ?? 0 }}>
        <h2>{summary.year}</h2>
        <p>
          {`Bu yıl ${summary.count} yapım bitirdin.`}
          {summary.best[0]?.userRating > 0 && ` En yüksek puanı ${summary.best[0].title} aldı.`}
        </p>
        <button type="button" className="button button-primary" onClick={() => setOpen(true)} disabled={!color}>Yıl özetini gör</button>
      </section>
      {open && <YearDialog summary={summary} name={name} color={color} onClose={() => setOpen(false)} />}
    </>
  );
};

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
