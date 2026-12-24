import { Link } from 'react-router-dom';
import { LoadError, Loading, Notice, Poster } from '../components/Basics';
import { Shelf, TitleCard } from '../components/Titles';
import { daysUntil, formatDay, relativeDay, today } from '../lib/format';
import { fetchTitles } from '../lib/tmdb';
import { fetchUpcoming, upcomingKey } from '../lib/upcoming';
import { useAsync } from '../lib/useAsync';
import { usePageTitle } from '../lib/usePage';
import { useAuth, useLibrary } from '../state/contexts';

const groupByDay = (items) => {
  const groups = new Map();
  for (const item of items) groups.set(item.date, [...(groups.get(item.date) ?? []), item]);
  return [...groups];
};

const MyCalendar = () => {
  const { entries, ready } = useLibrary();
  const key = upcomingKey(entries);
  const { data, loading, error, retry } = useAsync(
    (signal) => fetchUpcoming(entries, signal),
    ready && key ? key : null,
  );
  if (!ready || loading) return <Loading label="Takvim hazırlanıyor" />;
  if (error) return <LoadError what="Takvim" onRetry={retry} />;
  if (!data?.length) {
    return (
      <Notice title="Listende yaklaşan bir şey yok" action={<Link className="button" to="/series?status=0">Devam eden dizilere bak</Link>}>
        İzlediğin dizilerin yeni bölümleri ve izleyeceğin filmlerin vizyon tarihleri burada görünür.
      </Notice>
    );
  }
  return (
    <ol className="calendar">
      {groupByDay(data).map(([date, items]) => (
        <li key={date}>
          <div className="calendar-day">
            <strong>{relativeDay(date)}</strong>
            <span className="muted">{formatDay(date, daysUntil(date) < 7 ? { weekday: 'long', day: 'numeric', month: 'long' } : { weekday: 'long' })}</span>
          </div>
          <ul>
            {items.map(({ title, label, name }) => (
              <li key={`${title.type}${title.id}`}>
                <Link to={`/${title.type}/${title.id}`}>
                  <Poster path={title.poster} title="" size="w92" />
                  <span>
                    <strong>{title.title}</strong>
                    <span className="muted">{[label, name].filter(Boolean).join(': ')}</span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </li>
      ))}
    </ol>
  );
};

const Calendar = () => {
  const { user } = useAuth();
  usePageTitle('Takvim');
  const { data } = useAsync(async (signal) => {
    const [films, shows] = await Promise.all([
      fetchTitles('/movie/upcoming', { region: 'TR' }, 'movie', signal),
      fetchTitles('/tv/on_the_air', {}, 'tv', signal),
    ]);
    const day = today();
    return {
      films: films.items.filter((f) => f.date >= day).sort((a, b) => a.date.localeCompare(b.date)),
      shows: shows.items,
    };
  }, 'calendar');

  return (
    <div className="page">
      <h1>Takvim</h1>
      {user ? <MyCalendar /> : (
        <Notice title="Kendi takvimini gör" action={<Link className="button button-primary" to="/login">Giriş yap</Link>}>
          Giriş yapınca listendeki dizilerin yeni bölümleri burada sıralanır.
        </Notice>
      )}
      {data?.films.length > 0 && (
        <Shelf heading="Türkiye’de vizyona girecekler">
          {data.films.map((f) => (
            <TitleCard key={f.id} title={f} caption={<span>{formatDay(f.date, { day: 'numeric', month: 'long' })}</span>} />
          ))}
        </Shelf>
      )}
      {data?.shows.length > 0 && (
        <Shelf heading="Bu hafta yeni bölümü çıkan diziler">
          {data.shows.map((s) => <TitleCard key={s.id} title={s} />)}
        </Shelf>
      )}
    </div>
  );
};

export default Calendar;
