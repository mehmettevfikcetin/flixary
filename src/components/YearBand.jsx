import { lazy, Suspense, useState } from 'react';
import { LuPlay } from 'react-icons/lu';
import { imageUrl } from '../lib/tmdb';
import { filmStyle, useFilmColor } from '../lib/useFilmColor';
import { yearSummary } from '../lib/yearCard';
import { storyYears } from '../lib/yearStory';
import { Select } from './Basics';

const YearStory = lazy(() => import('./YearStory').then((m) => ({ default: m.YearStory })));

/** Yıl özetinin kapısı. Özet için o yıl en az üç tarihli yapım gerekir. */
export const YearBand = ({ entries, name, compact = false }) => {
  const years = storyYears(entries);
  const [chosen, setChosen] = useState(null);
  const [open, setOpen] = useState(false);
  const year = chosen ?? years[0];
  const summary = yearSummary(entries, year ?? 0);
  const color = useFilmColor(summary.best[0]?.poster);

  if (!years.length) {
    const undated = entries.filter((e) => e.status === 'completed' && !e.endDate).length;
    return undated && !compact ? (
      <p className="hint-band">
        {`İzlediğin ${undated} yapımın bitiş tarihi yok. Üçüne tarih ekleyince yıl özetin hazır olur.`}
      </p>
    ) : null;
  }
  return (
    <>
      <section className="year-band" style={filmStyle(color)}>
        <div className="year-fan" aria-hidden="true">
          {summary.best.slice(0, 4).map((e, i) => <img key={e.docId} src={imageUrl(e.poster, 'w185')} alt="" loading="lazy" style={{ '--i': i }} />)}
        </div>
        <div>
          <h2>{year} makaran hazır</h2>
          <p>{`${summary.count} yapım, yaklaşık ${summary.hours} saat. Yılını sahne sahne izle.`}</p>
        </div>
        <div className="year-actions">
          {!compact && years.length > 1 && (
            <Select label="Yıl" value={year} onChange={(value) => setChosen(Number(value))}>
              {years.map((y) => <option key={y} value={y}>{y}</option>)}
            </Select>
          )}
          <button type="button" className="button button-primary" onClick={() => setOpen(true)}><LuPlay /> Özetimi oynat</button>
        </div>
      </section>
      {open && <Suspense fallback={null}><YearStory entries={entries} year={year} name={name} onClose={() => setOpen(false)} /></Suspense>}
    </>
  );
};
