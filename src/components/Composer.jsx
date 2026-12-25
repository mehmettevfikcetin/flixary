import { useDeferredValue, useRef, useState } from 'react';
import { LuFilm, LuX } from 'react-icons/lu';
import { createPost } from '../lib/community';
import { addPost } from '../lib/feed';
import { foldText, formatRating, toDate } from '../lib/format';
import { toTitle } from '../lib/library';
import { fetchTitles } from '../lib/tmdb';
import { showToast } from '../lib/toast';
import { useAsync } from '../lib/useAsync';
import { useAuth, useLibrary, useUi } from '../state/contexts';
import { Avatar, Loading, Poster } from './Basics';
import { Dialog } from './Dialog';

const LIMIT = 1000;

/** Önce arşivde, sonra bütün yapımlarda arar. */
const TitlePicker = ({ onPick, onClose }) => {
  const { entries } = useLibrary();
  const [text, setText] = useState('');
  const term = useDeferredValue(text.trim());
  const { data, loading } = useAsync(async (signal) => {
    await new Promise((resolve) => { setTimeout(resolve, 250); });
    signal.throwIfAborted();
    return fetchTitles('/search/multi', { query: term }, null, signal);
  }, term.length > 1 ? `pick:${term}` : null);

  const needle = foldText(term);
  const time = (e) => toDate(e.updatedAt)?.getTime() ?? 0;
  const mine = entries
    .filter((e) => (needle ? foldText(e.title).includes(needle) : e.status !== 'planned'))
    .sort((a, b) => time(b) - time(a))
    .slice(0, needle ? 4 : 12)
    .map(toTitle);
  const known = new Set(mine.map((t) => `${t.type}${t.id}`));
  const others = data?.items.filter((t) => t.type !== 'person' && !known.has(`${t.type}${t.id}`)).slice(0, 12) ?? [];

  return (
    <Dialog title="Yapım seç" onClose={onClose}>
      <input type="search" className="picker-input" autoFocus aria-label="Film ya da dizi ara" placeholder="Film ya da dizi ara" value={text} onChange={(e) => setText(e.target.value)} />
      <div className="title-picker">
        {[...mine, ...others].map((t) => (
          <button key={`${t.type}${t.id}`} type="button" onClick={() => onPick(t)}>
            <Poster path={t.poster} title={t.title} size="w185" />
            <span>{t.title}</span>
          </button>
        ))}
      </div>
      {loading && <Loading label="Aranıyor" />}
    </Dialog>
  );
};

/** Gönderi yazma alanı. title verilirse o yapım hakkında yazılır. */
export const Composer = ({ title: fixed = null, topic = '', placeholder = 'Ne izledin, ne düşünüyorsun?', onPosted, inputRef, autoFocus = false }) => {
  const { user } = useAuth();
  const { profile, find, ensureProfile } = useLibrary();
  const { asUser } = useUi();
  const own = useRef(null);
  const input = inputRef ?? own;
  const [text, setText] = useState('');
  const [chosen, setChosen] = useState(null);
  const [spoiler, setSpoiler] = useState(false);
  const [picking, setPicking] = useState(false);
  const [sending, setSending] = useState(false);
  const [active, setActive] = useState(false);
  const title = fixed ?? chosen;
  const rating = (title && !profile?.isPrivate && find(title.id, title.type)?.userRating) || null;
  const left = LIMIT - text.length;

  const submit = async (event) => {
    event.preventDefault();
    if (!text.trim() || sending) return;
    setSending(true);
    try {
      await ensureProfile();
      addPost(await createPost(user.uid, { text, spoiler, title, topic, rating }));
      setText('');
      setChosen(null);
      setSpoiler(false);
      showToast('Paylaşıldı.');
      onPosted?.();
    } catch (error) {
      console.error('Gönderi yazılamadı:', error);
      showToast('Paylaşılamadı. Bağlantını kontrol edip tekrar dene.', 'error');
    }
    setSending(false);
  };

  if (!user) {
    return (
      <button type="button" className="composer composer-guest" onClick={() => asUser(() => {})}>
        <Avatar user={null} size={44} /> <span>{placeholder}</span> <span className="button button-small">Giriş yap</span>
      </button>
    );
  }
  const me = { displayName: user.displayName, photoURL: user.photoURL, ...profile };
  return (
    <form className={`composer ${active || text || chosen ? 'open' : ''}`} onSubmit={submit}>
      <Avatar user={me} size={44} />
      <div>
        <textarea
          ref={input}
          rows="1"
          autoFocus={autoFocus}
          maxLength={LIMIT}
          value={text}
          placeholder={placeholder}
          aria-label={placeholder}
          onFocus={() => setActive(true)}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) submit(e); }}
        />
        {!fixed && chosen && (
          <div className="composer-title">
            <Poster path={chosen.poster} title="" size="w92" eager />
            <span><strong>{chosen.title}</strong>{rating && <span className="muted">Puanın {formatRating(rating)}, gönderide görünür</span>}</span>
            <button type="button" className="icon-button" aria-label="Yapımı çıkar" onClick={() => setChosen(null)}><LuX /></button>
          </div>
        )}
        <div className="composer-tools">
          {!fixed && !chosen && <button type="button" className="button button-small" onClick={() => setPicking(true)}><LuFilm /> Yapım ekle</button>}
          <label className="switch">
            <input type="checkbox" checked={spoiler} onChange={(e) => setSpoiler(e.target.checked)} />
            <span>Spoiler var</span>
          </label>
          {left < 120 && <span className="muted" role="status">{left}</span>}
          <button type="submit" className="button button-small button-primary" disabled={!text.trim() || sending}>{sending ? 'Paylaşılıyor' : 'Paylaş'}</button>
        </div>
      </div>
      {picking && <TitlePicker onClose={() => setPicking(false)} onPick={(t) => { setChosen(t); setPicking(false); input.current.focus(); }} />}
    </form>
  );
};
