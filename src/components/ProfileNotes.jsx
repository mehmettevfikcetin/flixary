import { Link } from 'react-router-dom';
import { LuGlobe, LuLock } from 'react-icons/lu';
import { fetchPublicNotes } from '../lib/community';
import { formatRating } from '../lib/format';
import { useAsync } from '../lib/useAsync';
import { useLibrary } from '../state/contexts';
import { LoadError, Loading, Notice, Poster } from './Basics';
import { SpoilerText } from './Post';

/** Kendi profilinde bütün notlar, başkasınınkinde yalnızca herkese açıklar. */
export const ProfileNotes = ({ uid, entries, own }) => {
  const { noteRecord, noteFor } = useLibrary();
  const { data, error, retry } = useAsync(() => fetchPublicNotes(uid), own ? null : `notes-of:${uid}`);
  if (error) return <LoadError what="Notlar" onRetry={retry} />;
  if (!own && !data) return <Loading />;
  const rows = entries
    .map((entry) => ({ entry, note: own ? { ...noteRecord(entry), text: noteFor(entry) } : data[entry.docId] }))
    .filter(({ note }) => note?.text);
  if (!rows.length) {
    return (
      <Notice title={own ? 'Henüz not yazmadın' : 'Herkese açık notu yok'}>
        {own && 'Bir yapımı düzenlerken not ekleyebilir, notu herkese açıp açmayacağını seçebilirsin.'}
      </Notice>
    );
  }
  return (
    <ul className="note-list">
      {rows.map(({ entry, note }) => (
        <li key={entry.docId}>
          <Link to={`/${entry.mediaType}/${entry.tmdbId}`} aria-label={entry.title}><Poster path={entry.poster} title={entry.title} size="w185" /></Link>
          <div>
            <h3><Link to={`/${entry.mediaType}/${entry.tmdbId}`}>{entry.title}</Link></h3>
            <SpoilerText text={note.text} spoiler={note.spoiler && !own} />
            <p className="muted">
              {entry.userRating > 0 && <b className="rate">{formatRating(entry.userRating)}</b>}
              {own && (note.isPublic ? <span><LuGlobe aria-hidden="true" /> Herkes görür</span> : <span><LuLock aria-hidden="true" /> Yalnızca sen görürsün</span>)}
            </p>
          </div>
        </li>
      ))}
    </ul>
  );
};
