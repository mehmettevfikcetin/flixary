import { useDeferredValue, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { LuCheck, LuX } from 'react-icons/lu';
import { Avatar, Loading, Poster, Segments } from '../components/Basics';
import { Effect } from '../components/Effect';
import { ProfileHeader } from '../components/ProfileHeader';
import { foldText } from '../lib/format';
import { safeImage, toImageLink } from '../lib/images';
import { EFFECTS, FRAMES, HUES, readStyle, SCENES, SHOWCASE_SIZE } from '../lib/profileStyle';
import { imageUrl } from '../lib/tmdb';
import { showToast } from '../lib/toast';
import { usePageTitle } from '../lib/usePage';
import { saveProfile } from '../lib/users';
import { useAuth, useLibrary } from '../state/contexts';

const Group = ({ title, hint, children }) => (
  <section className="style-group">
    <h2>{title}</h2>
    {hint && <p className="hint">{hint}</p>}
    {children}
  </section>
);

/** Yapıştırılan bağlantı tanınırsa hemen önizlemeye düşer. */
const LinkField = ({ id, label, value, onChange }) => {
  const [text, setText] = useState('');
  const invalid = text.trim() !== '' && !toImageLink(text);
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <input
        id={id}
        type="url"
        inputMode="url"
        value={text}
        placeholder="https://giphy.com/gifs/..."
        aria-invalid={invalid || undefined}
        aria-describedby={`${id}-hint`}
        onChange={(e) => {
          setText(e.target.value);
          const link = toImageLink(e.target.value);
          if (link) onChange(link);
        }}
      />
      <span id={`${id}-hint`} className={invalid ? 'field-error' : 'hint'}>
        {invalid ? 'Giphy, Tenor ya da Imgur’daki bir görselin bağlantısı olmalı.' : 'Giphy, Tenor ve Imgur bağlantıları çalışır.'}
      </span>
      {value && <button type="button" className="text-button" onClick={() => { setText(''); onChange(''); }}>Kaldır</button>}
    </div>
  );
};

const ShowcasePicker = ({ entries, value, onChange }) => {
  const [text, setText] = useState('');
  const needle = foldText(useDeferredValue(text)).trim();
  const chosen = new Set(value.map((t) => `${t.type}${t.id}`));
  const options = entries
    .filter((e) => e.poster && (!needle || foldText(e.title).includes(needle)))
    .sort((a, b) => Number(!!b.favorite) - Number(!!a.favorite) || (b.userRating ?? 0) - (a.userRating ?? 0))
    .slice(0, 40);
  const toggle = (entry) => {
    const key = `${entry.mediaType}${entry.tmdbId}`;
    if (chosen.has(key)) onChange(value.filter((t) => `${t.type}${t.id}` !== key));
    else if (value.length < SHOWCASE_SIZE) onChange([...value, { id: Number(entry.tmdbId), type: entry.mediaType, title: entry.title, poster: entry.poster }]);
    else showToast(`Vitrine en çok ${SHOWCASE_SIZE} yapım sığar. Önce birini çıkar.`, 'info');
  };
  return (
    <>
      <label className="field">
        <span>Arşivinde ara</span>
        <input type="search" value={text} onChange={(e) => setText(e.target.value)} />
      </label>
      <div className="showcase-picker">
        {options.map((e) => {
          const place = value.findIndex((t) => t.id === Number(e.tmdbId) && t.type === e.mediaType);
          return (
            <button key={e.docId} type="button" aria-pressed={place >= 0} aria-label={e.title} title={e.title} onClick={() => toggle(e)}>
              <Poster path={e.poster} title={e.title} size="w185" />
              {place >= 0 && <span>{place + 1}</span>}
            </button>
          );
        })}
      </div>
    </>
  );
};

const Editor = ({ profile, entries }) => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const initial = {
    bannerURL: safeImage(profile.bannerURL) ?? '',
    avatarURL: safeImage(profile.avatarURL) ?? '',
    showcase: profile.showcase ?? [],
    style: readStyle(profile),
  };
  const [saved] = useState(initial);
  const [draft, setDraft] = useState(initial);
  const [saving, setSaving] = useState(false);
  const { style } = draft;
  const set = (patch) => setDraft((d) => ({ ...d, ...patch }));
  const setStyle = (patch) => setDraft((d) => ({ ...d, style: { ...d.style, ...patch } }));
  const dirty = JSON.stringify(draft) !== JSON.stringify(saved);

  const backdrops = [...entries]
    .filter((e) => e.backdrop)
    .sort((a, b) => Number(!!b.favorite) - Number(!!a.favorite) || (b.userRating ?? 0) - (a.userRating ?? 0))
    .slice(0, 18)
    .map((e) => ({ url: imageUrl(e.backdrop, 'w1280'), thumb: imageUrl(e.backdrop, 'w300'), title: e.title }));

  const save = async () => {
    setSaving(true);
    try {
      await saveProfile(user.uid, {
        ...draft,
        ...(profile.saved ? {} : { displayName: user.displayName ?? '', photoURL: user.photoURL ?? '' }),
      });
      showToast('Profilin yenilendi.');
      navigate('/profile');
    } catch (error) {
      console.error('Görünüm kaydedilemedi:', error);
      showToast('Kaydedilemedi. Bağlantını kontrol edip tekrar dene.', 'error');
      setSaving(false);
    }
  };

  return (
    <div className="customize">
      <div className="customize-preview">
        <ProfileHeader
          preview
          own
          profile={{ displayName: user.displayName, photoURL: user.photoURL, ...profile, ...draft }}
          entries={entries}
        />
      </div>

      <div className="customize-panel">
        <h1>Profilini özelleştir</h1>

        <Group title="Renk" hint="Profil sayfan baştan aşağı bu renge bürünür.">
          <div className="hue-picker" role="radiogroup" aria-label="Renk">
            <button type="button" role="radio" className="auto" aria-checked={style.hue === null} onClick={() => setStyle({ hue: null })}>
              Vitrinden al
            </button>
            {HUES.map((h) => (
              <button
                key={h.value}
                type="button"
                role="radio"
                aria-checked={style.hue === h.value}
                aria-label={h.name}
                title={h.name}
                style={{ '--h': h.value }}
                onClick={() => setStyle({ hue: h.value })}
              />
            ))}
          </div>
          <input
            type="range"
            className="hue-range"
            min="0"
            max="359"
            value={style.hue ?? 0}
            aria-label="Renk tonu"
            onChange={(e) => setStyle({ hue: Number(e.target.value) })}
          />
        </Group>

        <Group title="Kapak">
          <Segments label="Kapak türü" options={SCENES.map((s) => ({ value: s.value, label: s.name }))} value={style.scene} onChange={(scene) => setStyle({ scene })} />
          {style.scene === 'posters' && <p className="hint">Arşivindeki afişler kapağında sıra sıra akar.</p>}
          {style.scene === 'image' && (
            <>
              <LinkField id="banner-link" label="GIF ya da görsel bağlantısı" value={draft.bannerURL} onChange={(bannerURL) => set({ bannerURL })} />
              {backdrops.length > 0 && (
                <div className="banner-picker">
                  {backdrops.map((b) => (
                    <button key={b.url} type="button" aria-pressed={draft.bannerURL === b.url} aria-label={b.title} title={b.title} onClick={() => set({ bannerURL: b.url })}>
                      <img src={b.thumb} alt="" loading="lazy" />
                    </button>
                  ))}
                </div>
              )}
              {draft.bannerURL && (
                <label className="field">
                  <span>Dikey konum</span>
                  <input
                    type="range"
                    className="plain-range"
                    min="0"
                    max="100"
                    value={style.position}
                    onChange={(e) => setStyle({ position: Number(e.target.value) })}
                  />
                </label>
              )}
            </>
          )}
        </Group>

        <Group title="Efekt" hint="Kapağının üzerinde hareket eder.">
          <div className="effect-picker">
            {EFFECTS.map((e) => (
              <button key={e.value} type="button" aria-pressed={style.effect === e.value} onClick={() => setStyle({ effect: e.value })}>
                <span className="essential"><Effect kind={e.value} /></span>
                {e.name}
              </button>
            ))}
          </div>
        </Group>

        <Group title="Avatar">
          <div className="frame-picker">
            {FRAMES.map((f) => (
              <button key={f.value} type="button" aria-pressed={style.frame === f.value} onClick={() => setStyle({ frame: f.value })}>
                <Avatar user={{ displayName: user.displayName, photoURL: user.photoURL, ...profile, avatarURL: draft.avatarURL, style: { frame: f.value } }} size={56} />
                {f.name}
              </button>
            ))}
          </div>
          <LinkField id="avatar-link" label="Google fotoğrafın yerine GIF kullan" value={draft.avatarURL} onChange={(avatarURL) => set({ avatarURL })} />
        </Group>

        <Group title="Vitrin" hint={`En çok ${SHOWCASE_SIZE} yapım. Seçmezsen favorilerin gösterilir.`}>
          <ShowcasePicker entries={entries} value={draft.showcase} onChange={(showcase) => set({ showcase })} />
        </Group>

        <p className="hint">Adını, kullanıcı adını ve hakkında yazını <Link to="/settings">Ayarlar</Link> sayfasından değiştirebilirsin.</p>
      </div>

      <div className={`save-bar ${dirty ? 'shown' : ''}`} inert={!dirty}>
        <span>Kaydedilmemiş değişikliklerin var.</span>
        <button type="button" className="button button-quiet" onClick={() => setDraft(saved)}><LuX /> Vazgeç</button>
        <button type="button" className="button button-primary" onClick={save} disabled={saving}><LuCheck /> {saving ? 'Kaydediliyor' : 'Kaydet'}</button>
      </div>
    </div>
  );
};

const Customize = () => {
  usePageTitle('Profilini özelleştir');
  const { profile, entries, ready } = useLibrary();
  if (!ready || !profile) return <Loading />;
  return <Editor profile={profile} entries={entries} />;
};

export default Customize;
