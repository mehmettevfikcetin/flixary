import { useState } from 'react';

const nice = (max) => {
  if (max <= 4) return 4;
  const step = 10 ** Math.floor(Math.log10(max));
  return [1, 2, 4, 5, 10].map((m) => m * step).find((m) => m >= max);
};

const Table = ({ columns, rows, series, caption }) => (
  <table className="chart-table">
    <caption className="sr-only">{caption}</caption>
    <thead><tr><th scope="col">{columns}</th>{series.map((s) => <th key={s.key} scope="col">{s.name}</th>)}</tr></thead>
    <tbody>
      {rows.map((row) => (
        <tr key={row.label}><th scope="row">{row.long ?? row.label}</th>{series.map((s) => <td key={s.key}>{row[s.key]}</td>)}</tr>
      ))}
    </tbody>
  </table>
);

/**
 * Sütun grafiği. rows: { label, long, ...değerler }
 * series: { key, name, slot } — birden çok seri üst üste binmeden yığılır.
 */
export const Columns = ({ title, note, rows, series, asTable, columnName }) => {
  const [active, setActive] = useState(null);
  const sum = (row) => series.reduce((n, s) => n + row[s.key], 0);
  const top = nice(Math.max(...rows.map(sum), 1));
  const peak = rows.reduce((a, b) => (sum(b) > sum(a) ? b : a));
  const ticks = [top, top / 2, 0];

  return (
    <figure className="chart">
      <figcaption>
        <h3>{title}</h3>
        {series.length > 1 && !asTable && (
          <span className="legend">{series.map((s) => <span key={s.key} data-slot={s.slot}>{s.name}</span>)}</span>
        )}
      </figcaption>
      {asTable ? <Table caption={title} columns={columnName} rows={rows} series={series} /> : (
        <div className="columns-plot">
          <div className="columns-axis" aria-hidden="true">{ticks.map((t) => <span key={t}>{t}</span>)}</div>
          <div className="columns" onPointerLeave={() => setActive(null)}>
            {rows.map((row) => (
              <div
                key={row.label}
                className="column"
                role="img"
                tabIndex={0}
                aria-label={`${row.long ?? row.label}: ${series.map((s) => `${row[s.key]} ${s.name}`).join(', ')}`}
                onPointerEnter={() => setActive(row.label)}
                onFocus={() => setActive(row.label)}
                onBlur={() => setActive(null)}
              >
                <span className="column-plot">
                  {sum(row) > 0 && (
                    <span className="column-stack" style={{ height: `${(sum(row) / top) * 100}%` }}>
                      {row === peak && active === null && <b>{sum(row)}</b>}
                      {series.filter((s) => row[s.key] > 0).map((s) => (
                        <i key={s.key} data-slot={s.slot} style={{ flexGrow: row[s.key] }} />
                      ))}
                    </span>
                  )}
                </span>
                <span className="column-label">{row.label}</span>
                {active === row.label && (
                  <span className="tooltip" role="presentation">
                    <span>{row.long ?? row.label}</span>
                    {series.map((s) => (
                      <span key={s.key} className="tooltip-row" data-slot={s.slot}><strong>{row[s.key]}</strong> {s.name}</span>
                    ))}
                  </span>
                )}
              </div>
            ))}
          </div>
        </div>
      )}
      {note && <p className="hint">{note}</p>}
    </figure>
  );
};

/** Değeri ucunda yazan yatay çubuklar. rows: { label, value } */
export const Bars = ({ title, rows }) => {
  const max = Math.max(...rows.map((r) => r.value), 1);
  return (
    <figure className="chart">
      <figcaption><h3>{title}</h3></figcaption>
      <dl className="bars">
        {rows.map((r) => (
          <div key={r.label}>
            <dt>{r.label}</dt>
            <dd><i style={{ width: `${(r.value / max) * 100}%` }} /><span>{r.value}</span></dd>
          </div>
        ))}
      </dl>
    </figure>
  );
};
