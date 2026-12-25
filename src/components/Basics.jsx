import { useState } from 'react';
import { Link } from 'react-router-dom';
import { safeImage } from '../lib/images';
import { readStyle } from '../lib/profileStyle';
import { imageUrl } from '../lib/tmdb';

/** Görseli olmayan ya da yüklenemeyen yapımda adı gösterir. */
export const Poster = ({ path, title, size = 'w342', eager = false, sizes }) => {
  const [failed, setFailed] = useState(null);
  if (!path || failed === path) {
    return <span className="poster poster-empty"><span>{title}</span></span>;
  }
  const srcSet = size === 'w342'
    ? `${imageUrl(path, 'w185')} 185w, ${imageUrl(path, 'w342')} 342w, ${imageUrl(path, 'w500')} 500w`
    : undefined;
  return (
    <img
      className="poster"
      src={imageUrl(path, size)}
      srcSet={srcSet}
      sizes={srcSet && (sizes ?? '(max-width: 700px) 33vw, 190px')}
      alt=""
      loading={eager ? 'eager' : 'lazy'}
      onError={() => setFailed(path)}
    />
  );
};

export const Avatar = ({ user, size = 40 }) => {
  const [failed, setFailed] = useState(null);
  const name = user?.displayName || 'Kullanıcı';
  const { frame, hue } = readStyle(user);
  // Özel görsel açılmazsa Google fotoğrafına, o da açılmazsa harfe düşer.
  const custom = safeImage(user?.avatarURL);
  const photo = [custom, user?.photoURL].find((src) => src && !failed?.includes(src));
  const face = photo ? (
    <img
      className="avatar"
      src={photo}
      alt=""
      width={size}
      height={size}
      referrerPolicy="no-referrer"
      onError={() => setFailed((all) => [...(all ?? []), photo])}
    />
  ) : (
    <span className="avatar avatar-letter" style={{ width: size, height: size, fontSize: size * 0.45 }} aria-hidden="true">
      {name.charAt(0).toLocaleUpperCase('tr-TR')}
    </span>
  );
  return frame ? <span className="framed" data-frame={frame} style={{ '--size': `${size}px`, ...(hue !== null && { '--fh': hue }) }}>{face}</span> : face;
};

/**
 * Film şeridi deliklerinden ilerleme çubuğu. Kısa dizilerde her delik
 * bir bölümdür; uzun dizilerde oranı gösterir.
 */
export const Perforations = ({ value, max, label }) => {
  const holes = max && max <= 26 ? max : 26;
  const filled = max ? (Math.min(value, max) / max) * holes : 0;
  return (
    <span className="perf" role="img" aria-label={label ?? (max ? `${max} bölümün ${value} tanesi izlendi` : `${value} bölüm izlendi`)}>
      {Array.from({ length: holes }, (_, i) => (
        <i key={i} className={i < Math.round(filled) || (i === 0 && value > 0) ? 'on' : ''} />
      ))}
    </span>
  );
};

export const Loading = ({ label = 'Yükleniyor' }) => (
  <div className="loading" role="status">
    <span className="reel" aria-hidden="true"><i /><i /><i /><i /><i /></span>
    <span className="sr-only">{label}</span>
  </div>
);

export const PosterGridSkeleton = ({ count = 12 }) => (
  <div className="poster-grid" aria-hidden="true">
    {Array.from({ length: count }, (_, i) => <span key={i} className="poster skeleton" />)}
  </div>
);

export const Notice = ({ title, children, action }) => (
  <div className="notice">
    <h2>{title}</h2>
    {children && <p>{children}</p>}
    {action}
  </div>
);

export const LoadError = ({ what = 'Sayfa', onRetry }) => (
  <Notice
    title={`${what} yüklenemedi`}
    action={onRetry && <button type="button" className="button" onClick={onRetry}>Tekrar dene</button>}
  >
    İnternet bağlantını kontrol et. Sorun sürerse TMDB kısa süreliğine yanıt vermiyor olabilir.
  </Notice>
);

export const Segments = ({ label, options, value, onChange }) => (
  <div className="segments" role="group" aria-label={label}>
    {options.map((o) => (
      <button key={o.value} type="button" aria-pressed={value === o.value} onClick={() => onChange(o.value)}>
        {o.label}
        {o.count !== undefined && <span className="count">{o.count}</span>}
      </button>
    ))}
  </div>
);

export const Select = ({ label, value, onChange, children }) => (
  <label className="field select-field">
    <span>{label}</span>
    <select value={value} onChange={(e) => onChange(e.target.value)}>{children}</select>
  </label>
);

export const UserRow = ({ user, onClick, children }) => (
  <div className="user-row">
    <Link to={user.username ? `/u/${user.username}` : `/user/${user.id}`} onClick={onClick}>
      <Avatar user={user} size={44} />
      <span>
        <strong>{user.displayName || 'Kullanıcı'}</strong>
        {user.username && <span className="muted">@{user.username}</span>}
      </span>
    </Link>
    {children}
  </div>
);
