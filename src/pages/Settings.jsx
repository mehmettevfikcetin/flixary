import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { signOut, updateProfile } from 'firebase/auth';
import { LuCheck, LuDownload, LuLogOut, LuPalette } from 'react-icons/lu';
import { Avatar, LoadError, Loading, Segments } from '../components/Basics';
import { auth } from '../firebase';
import { withdrawFromPublic } from '../lib/community';
import { download, toCsv, toJson } from '../lib/exportData';
import { today } from '../lib/format';
import { getMotion, MOTIONS, setMotion } from '../lib/motion';
import { unmuteAll, useMuted } from '../lib/muted';
import { getTheme, setTheme, THEMES } from '../lib/theme';
import { showToast } from '../lib/toast';
import { useAsync } from '../lib/useAsync';
import { usePageTitle } from '../lib/usePage';
import { fetchProfile, findByUsername, saveProfile } from '../lib/users';
import { useAuth, useLibrary } from '../state/contexts';

const VALID = /^[a-z0-9_]{3,20}$/;
const NAME_HINT = {
  invalid: '3 ile 20 karakter arasında, küçük harf, rakam ve alt çizgi kullan.',
  checking: 'Kontrol ediliyor',
  taken: 'Bu kullanıcı adı alınmış.',
  free: 'Bu kullanıcı adı boşta.',
  failed: 'Şu an kontrol edilemedi. Bağlantını kontrol et.',
};

const useUsernameCheck = (username, original, uid) => {
  const [result, setResult] = useState({ username: null, state: null });
  const unchanged = !username || username === original;
  const valid = VALID.test(username);
  useEffect(() => {
    if (unchanged || !valid) return undefined;
    let active = true;
    const timer = setTimeout(() => {
      findByUsername(username).then(
        (found) => active && setResult({ username, state: found && found.id !== uid ? 'taken' : 'free' }),
        () => active && setResult({ username, state: 'failed' }),
      );
    }, 400);
    return () => { active = false; clearTimeout(timer); };
  }, [username, unchanged, valid, uid]);
  if (unchanged) return null;
  if (!valid) return 'invalid';
  return result.username === username ? result.state : 'checking';
};

const ProfileForm = ({ profile }) => {
  const { user } = useAuth();
  const [saved, setSaved] = useState({
    displayName: profile?.displayName ?? user.displayName ?? '',
    username: profile?.username ?? '',
    bio: profile?.bio ?? '',
  });
  const [form, setForm] = useState(saved);
  const [saving, setSaving] = useState(false);
  const check = useUsernameCheck(form.username, saved.username, user.uid);
  const blocked = check && check !== 'free';
  const dirty = Object.keys(form).some((k) => form[k] !== saved[k]);
  const set = (patch) => setForm((f) => ({ ...f, ...patch }));

  const submit = async (event) => {
    event.preventDefault();
    if (blocked || saving) return;
    setSaving(true);
    const next = { ...form, displayName: form.displayName.trim(), bio: form.bio.trim() };
    try {
      // Kontrol ile kayıt arasında başkası almış olabilir.
      if (next.username && next.username !== saved.username) {
        const found = await findByUsername(next.username);
        if (found && found.id !== user.uid) throw new Error('taken');
      }
      await saveProfile(user.uid, { ...next, photoURL: user.photoURL ?? '' });
      await updateProfile(user, { displayName: next.displayName });
      setSaved(next);
      setForm(next);
      showToast('Profilin kaydedildi.');
    } catch (error) {
      console.error('Profil kaydedilemedi:', error);
      showToast(error.message === 'taken' ? NAME_HINT.taken : 'Profil kaydedilemedi. Bağlantını kontrol edip tekrar dene.', 'error');
    }
    setSaving(false);
  };

  return (
    <form onSubmit={submit}>
      <div className="settings-identity">
        <Avatar user={{ ...profile, photoURL: user.photoURL, displayName: form.displayName }} size={72} />
        <Link className="button" to="/customize"><LuPalette /> Kapak, renk ve avatarı özelleştir</Link>
      </div>
      <div className="field">
        <label htmlFor="set-name">Ad</label>
        <input id="set-name" value={form.displayName} maxLength="60" required onChange={(e) => set({ displayName: e.target.value })} />
      </div>
      <div className="field">
        <label htmlFor="set-username">Kullanıcı adı</label>
        <input
          id="set-username"
          value={form.username}
          maxLength="20"
          autoCapitalize="none"
          spellCheck="false"
          aria-describedby="set-username-hint"
          aria-invalid={check === 'invalid' || check === 'taken' || undefined}
          onChange={(e) => set({ username: e.target.value.toLowerCase().trim() })}
        />
        <span id="set-username-hint" className={check === 'invalid' || check === 'taken' ? 'field-error' : 'hint'} role="status">
          {check ? NAME_HINT[check] : `Profil adresin: ${location.host}/u/${form.username || 'kullanici_adin'}`}
        </span>
      </div>
      <div className="field">
        <label htmlFor="set-bio">Hakkında</label>
        <textarea id="set-bio" rows="3" maxLength="300" value={form.bio} onChange={(e) => set({ bio: e.target.value })} />
      </div>
      <button type="submit" className="button button-primary" disabled={!dirty || blocked || saving}>
        {saving ? 'Kaydediliyor' : 'Profili kaydet'}
      </button>
    </form>
  );
};

const Privacy = () => {
  const { user } = useAuth();
  const { profile } = useLibrary();
  const muted = useMuted();
  const [saving, setSaving] = useState(false);
  const save = async (fields, message) => {
    setSaving(true);
    try {
      await saveProfile(user.uid, { ...fields, ...(profile?.saved === false ? { displayName: user.displayName ?? '' } : {}) });
      if (fields.isPrivate) await withdrawFromPublic(user.uid);
      showToast(message);
    } catch (error) {
      console.error('Gizlilik değiştirilemedi:', error);
      showToast('Gizlilik ayarı değiştirilemedi. Bağlantını kontrol edip tekrar dene.', 'error');
    }
    setSaving(false);
  };
  const hidden = profile?.isPrivate === true;
  return (
    <>
      <label className="switch">
        <input
          type="checkbox"
          checked={hidden}
          disabled={saving}
          onChange={(e) => save({ isPrivate: e.target.checked }, e.target.checked ? 'Profilin artık gizli.' : 'Profilin herkese açık.')}
        />
        <span>Arşivimi ve listelerimi yalnızca ben göreyim</span>
      </label>
      <p className="hint">Açınca arşiv hareketlerin akıştan silinir, herkese açık notların yalnızca sana görünür olur. Adın, fotoğrafın, hakkında yazın ve kendi yazdığın gönderiler görünmeye devam eder. E-posta adresini kimse göremez.</p>
      <label className="switch">
        <input
          type="checkbox"
          checked={!hidden && profile?.shareActivity !== false}
          disabled={saving || hidden}
          onChange={(e) => save({ shareActivity: e.target.checked }, e.target.checked ? 'İzlediklerin akışta paylaşılacak.' : 'İzlediklerin artık paylaşılmayacak.')}
        />
        <span>İzlediklerimi topluluk akışında paylaş</span>
      </label>
      <p className="hint">Bitirdiğin, başladığın ve puanladığın yapımlar kısa bir satır olarak görünür. Eski tarihli kayıtlar paylaşılmaz.</p>
      {muted.size > 0 && (
        <p>{muted.size} kişiyi bu cihazda akışından gizledin. <button type="button" className="text-button" onClick={unmuteAll}>Hepsini geri getir</button></p>
      )}
    </>
  );
};

const Section = ({ title, children }) => (
  <section className="settings-section"><h2>{title}</h2><div>{children}</div></section>
);

const Settings = () => {
  usePageTitle('Ayarlar');
  const { user } = useAuth();
  const { entries, lists, noteFor, ready } = useLibrary();
  const [theme, choose] = useState(getTheme);
  const [motion, chooseMotion] = useState(getMotion);
  const { data, loading, error, retry } = useAsync(async () => ({ profile: await fetchProfile(user.uid) }), `settings:${user.uid}`);

  if (error) return <LoadError what="Ayarlar" onRetry={retry} />;
  if (loading || !ready) return <Loading />;
  const stamp = today();

  return (
    <div className="page settings">
      <h1>Ayarlar</h1>
      <Section title="Profil"><ProfileForm profile={data.profile} /></Section>
      <Section title="Görünüm">
        <Segments label="Tema" options={THEMES} value={theme} onChange={(value) => { choose(value); setTheme(value); }} />
        <p className="hint">{THEMES.find((t) => t.value === theme)?.hint}</p>
        <h3>Animasyonlar</h3>
        <Segments label="Animasyonlar" options={MOTIONS} value={motion} onChange={(value) => { chooseMotion(value); setMotion(value); }} />
        <p className="hint">{MOTIONS.find((m) => m.value === motion)?.hint}</p>
      </Section>
      <Section title="Gizlilik"><Privacy /></Section>
      <Section title="Verilerin">
        <p>{`Arşivinde ${entries.length} yapım, ${lists.length} özel liste var. Hepsini dilediğin zaman indirebilirsin.`}</p>
        <div className="actions">
          <button type="button" className="button" onClick={() => download(`flixary-${stamp}.csv`, toCsv(entries, noteFor), 'text/csv;charset=utf-8')}><LuDownload /> Excel için indir (CSV)</button>
          <button type="button" className="button" onClick={() => download(`flixary-${stamp}.json`, toJson(entries, lists, noteFor), 'application/json')}><LuDownload /> Tam yedek indir (JSON)</button>
        </div>
      </Section>
      <Section title="Hesap">
        <p><LuCheck aria-hidden="true" /> {user.email} ile giriş yaptın. Bu adresi yalnızca sen görürsün.</p>
        <button type="button" className="button" onClick={() => signOut(auth)}><LuLogOut /> Çıkış yap</button>
      </Section>
    </div>
  );
};

export default Settings;
