import { useState } from 'react';
import { useParams } from 'react-router-dom';
import { LoadError, Loading, Notice, Poster } from '../components/Basics';
import { TitleCard } from '../components/Titles';
import { formatDay } from '../lib/format';
import { fetchPerson } from '../lib/tmdb';
import { useAsync } from '../lib/useAsync';
import { filmStyle, useFilmColor } from '../lib/useFilmColor';
import { useFlood, usePageTitle } from '../lib/usePage';
import { useAuth, useLibrary } from '../state/contexts';

const FIRST = 24;

const Person = () => {
  const { id } = useParams();
  const { user } = useAuth();
  const { find } = useLibrary();
  const [all, setAll] = useState(null);
  const { data: person, error, retry } = useAsync((signal) => fetchPerson(id, signal), `person:${id}`);
  const color = useFilmColor(person?.photo);
  useFlood(person ? color : null);
  usePageTitle(person?.name);

  if (error?.status === 404) return <Notice title="Bu kişi bulunamadı" />;
  if (error) return <LoadError onRetry={retry} />;
  if (!person) return <Loading />;

  const seen = person.credits.filter((c) => find(c.id, c.type)?.status === 'completed').length;
  const shown = all === id ? person.credits : person.credits.slice(0, FIRST);
  const life = [
    person.birthday && `${formatDay(person.birthday)}${person.birthplace ? `, ${person.birthplace}` : ''}`,
    person.deathday && `Ölümü: ${formatDay(person.deathday)}`,
  ].filter(Boolean);

  return (
    <article className="person" style={filmStyle(color)}>
      <header className="person-top">
        <Poster path={person.photo} title={person.name} size="w500" eager />
        <div>
          <h1>{person.name}</h1>
          {life.length > 0 && <p className="meta">{life.map((l) => <span key={l}>{l}</span>)}</p>}
          {person.biography && <p className="overview clamp">{person.biography}</p>}
          {user && person.credits.length > 0 && (
            <p className="person-seen"><strong>{seen}</strong> yapımını izledin, listelenen {person.credits.length} yapım var.</p>
          )}
        </div>
      </header>
      <div className="page">
        <header className="section-head"><h2>{person.isActor ? 'Oynadığı yapımlar' : 'Çalıştığı yapımlar'}</h2></header>
        <div className="poster-grid">
          {shown.map((c) => <TitleCard key={`${c.type}${c.id}`} title={c} />)}
        </div>
        {shown.length < person.credits.length && (
          <div className="load-more">
            <button type="button" className="button button-quiet" onClick={() => setAll(id)}>
              {person.credits.length} yapımın hepsini göster
            </button>
          </div>
        )}
      </div>
    </article>
  );
};

export default Person;
