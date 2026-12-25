import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  LuClapperboard, LuCompass, LuFilm, LuHourglass, LuLock, LuPlay, LuStar, LuTimer, LuTv,
} from 'react-icons/lu';
import { computeBadges, RANKS } from '../lib/badges';
import { formatNumber, toDate } from '../lib/format';
import { isAnimated, safeImage } from '../lib/images';
import { hueColor, readStyle, showcaseOf } from '../lib/profileStyle';
import { imageUrl } from '../lib/tmdb';
import { filmStyle, useFilmColor } from '../lib/useFilmColor';
import { useFlood } from '../lib/usePage';
import { Avatar, Perforations, Poster } from './Basics';
import { Dialog } from './Dialog';
import { Effect } from './Effect';

const ICONS = {
  films: LuClapperboard, series: LuTv, episodes: LuTimer, critic: LuStar, classics: LuFilm, decades: LuHourglass, genres: LuCompass,
};

const Medal = ({ badge }) => {
  const Icon = badge.level ? ICONS[badge.id] : LuLock;
  return <span className="medal" data-level={badge.level}><Icon aria-hidden="true" /></span>;
};

const Badges = ({ entries, own }) => {
  const [open, setOpen] = useState(false);
  const badges = computeBadges(entries);
  const earned = badges.filter((b) => b.level).sort((a, b) => b.level - a.level);
  if (!earned.length && !own) return null;
  return (
    <>
      <button type="button" className="medals" onClick={() => setOpen(true)} aria-label={`${earned.length} rozet. Hepsini gör`}>
        {(earned.length ? earned : badges.slice(0, 3)).map((b) => <Medal key={b.id} badge={b} />)}
      </button>
      {open && (
        <Dialog title="Rozetler" size="small" onClose={() => setOpen(false)}>
          <ul className="badge-list">
            {badges.map((b) => (
              <li key={b.id}>
                <Medal badge={b} />
                <div>
                  <strong>{b.name}{b.level > 0 && <span className="muted">{RANKS[b.level - 1]}</span>}</strong>
                  <Perforations value={b.value} max={b.next ?? b.value} label={`${b.value} / ${b.next ?? b.value}`} />
                  <span className="muted">
                    {b.next ? `${formatNumber(b.next)} ${b.unit} (${formatNumber(b.value)})` : `En üst kademe, ${formatNumber(b.value)}`}
                  </span>
                </div>
              </li>
            ))}
          </ul>
        </Dialog>
      )}
    </>
  );
};

const ROWS = 3;
const PosterWall = ({ entries }) => {
  const posters = entries.filter((e) => e.poster).slice(0, 36).map((e) => e.poster);
  if (posters.length < 6) return null;
  const rows = Array.from({ length: ROWS }, (_, r) => {
    const row = posters.filter((_p, i) => i % ROWS === r);
    // Kısa arşivde sıra, ekranı dolduracak kadar yinelenir.
    while (row.length < 10) row.push(...row.slice(0, 10 - row.length));
    return row;
  });
  return (
    <div className="poster-wall">
      {rows.map((row, r) => (
        <div key={r}>
          {[...row, ...row].map((path, i) => <img key={i} src={imageUrl(path, 'w185')} alt="" />)}
        </div>
      ))}
    </div>
  );
};

const Banner = ({ profile, entries, style }) => {
  const image = style.scene === 'image' && safeImage(profile.bannerURL);
  return (
    <div className="profile-stage" aria-hidden="true">
      {image && (
        <img
          key={image}
          className={`profile-banner ${isAnimated(image) ? '' : 'drifting'}`}
          src={image}
          alt=""
          referrerPolicy="no-referrer"
          style={{ objectPosition: `center ${style.position}%` }}
          onError={(e) => { e.currentTarget.hidden = true; }}
        />
      )}
      {style.scene === 'posters' && <PosterWall entries={entries} />}
      <Effect key={style.effect} kind={style.effect} />
    </div>
  );
};

const NowWatching = ({ entries }) => {
  const [entry] = entries
    .filter((e) => e.status === 'watching')
    .sort((a, b) => (toDate(b.updatedAt)?.getTime() ?? 0) - (toDate(a.updatedAt)?.getTime() ?? 0));
  if (!entry) return null;
  return (
    <Link className="now-watching" to={`/${entry.mediaType}/${entry.tmdbId}`}>
      <Poster path={entry.poster} title="" size="w92" eager />
      <span>
        <span className="muted"><LuPlay aria-hidden="true" /> Şu an izliyor</span>
        <strong>{entry.title}</strong>
        {entry.mediaType === 'tv' && entry.progress > 0 && <span className="muted">{entry.progress}. bölümde</span>}
      </span>
    </Link>
  );
};

/** Profil kapağı ve kartı. Düzenleme sayfasındaki önizleme de budur. */
export const ProfileHeader = ({ profile, entries = [], own, counts, taste, actions, preview = false }) => {
  const style = readStyle(profile);
  const showcase = showcaseOf(profile, entries);
  const fromPoster = useFilmColor(style.hue === null ? showcase[0]?.poster : null);
  const color = hueColor(style.hue) ?? fromPoster;
  useFlood(color);
  const bare = !(style.scene === 'image' && safeImage(profile.bannerURL)) && style.scene !== 'posters';

  return (
    <header className={`profile-head essential ${bare ? 'bare' : ''} ${preview ? 'preview' : ''}`} style={filmStyle(color)}>
      <Banner profile={profile} entries={entries} style={style} />
      <div className="profile-card">
        <Avatar user={profile} size={128} />
        <div className="profile-name">
          <h1>{profile.displayName || 'Kullanıcı'}</h1>
          <p className="meta">
            {profile.username && <span>@{profile.username}</span>}
            {counts}
          </p>
          {profile.bio && <p className="profile-bio">{profile.bio}</p>}
          {taste}
          <div className="profile-extras">
            <NowWatching entries={entries} />
            <Badges entries={entries} own={own} />
          </div>
          {actions && <div className="actions">{actions}</div>}
        </div>
        {showcase.length > 0 && (
          <ul className="showcase" aria-label="Vitrin" style={{ '--n': showcase.length }}>
            {showcase.map((t, i) => (
              <li key={`${t.type}${t.id}`} style={{ '--i': i }}>
                <Link to={`/${t.type}/${t.id}`} aria-label={t.title} title={t.title}><Poster path={t.poster} title={t.title} eager /></Link>
              </li>
            ))}
          </ul>
        )}
      </div>
    </header>
  );
};
