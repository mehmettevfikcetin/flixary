import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { LuCopy, LuPencil, LuShare2, LuTrash2, LuX } from 'react-icons/lu';
import { LoadError, Loading, Notice, Select } from '../components/Basics';
import { ListFormDialog } from '../components/ListDialogs';
import { TitleCard } from '../components/Titles';
import { formatScore, toDate } from '../lib/format';
import { toTitle, uniqueItems } from '../lib/library';
import { toOklch } from '../lib/palette';
import { showToast } from '../lib/toast';
import { useAsync } from '../lib/useAsync';
import { filmStyle } from '../lib/useFilmColor';
import { share, useFlood, usePageTitle } from '../lib/usePage';
import { fetchList, fetchProfile } from '../lib/users';
import { useAuth, useLibrary, useUi } from '../state/contexts';

const SORTS = {
  added: (a, b) => (toDate(b.addedAt) ?? 0) - (toDate(a.addedAt) ?? 0),
  title: (a, b) => (a.title ?? '').localeCompare(b.title ?? '', 'tr'),
  rating: (a, b) => (b.rating ?? 0) - (a.rating ?? 0),
  newest: (a, b) => (b.releaseDate ?? '').localeCompare(a.releaseDate ?? ''),
};

const listColor = (hex) => {
  if (!/^#[0-9a-f]{6}$/i.test(hex ?? '')) return { h: 0, c: 0 };
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  const { c, h } = toOklch(r, g, b);
  return { h: Math.round(h), c: Number(Math.min(c, 0.115).toFixed(3)) };
};

const ListDetail = () => {
  const { listId } = useParams();
  const navigate = useNavigate();
  const { user, ready: authReady } = useAuth();
  const { lists, ready, find, createList, deleteList, removeFromList } = useLibrary();
  const { confirm } = useUi();
  const [sort, setSort] = useState('added');
  const [editing, setEditing] = useState(false);
  const [copying, setCopying] = useState(false);

  const mine = lists.find((l) => l.id === listId) ?? null;
  const { data, error, retry } = useAsync(async () => {
    const list = await fetchList(listId);
    if (!list) return { list: null };
    return { list, owner: await fetchProfile(list.uid).catch(() => null) };
  }, authReady && ready && !mine ? `list:${listId}:${user?.uid ?? 'guest'}` : null);

  const list = mine ?? data?.list ?? null;
  const color = list ? listColor(list.color) : null;
  useFlood(color);
  usePageTitle(list?.name);

  if (error?.code === 'permission-denied') {
    return <Notice title="Bu liste gizli">Sahibi profilini gizlediği için listesi açılamıyor.</Notice>;
  }
  if (error) return <LoadError what="Liste" onRetry={retry} />;
  if (!list && data) {
    return <Notice title="Liste bulunamadı" action={<Link className="button" to="/">Ana sayfaya dön</Link>}>Silinmiş ya da bağlantısı değişmiş olabilir.</Notice>;
  }
  if (!list) return <Loading />;

  const own = list.uid === user?.uid;
  const items = uniqueItems(list.items).sort(SORTS[sort]);
  const seen = items.filter((i) => find(i.tmdbId, i.mediaType)?.status === 'completed').length;
  const owner = data?.owner;

  const copy = async () => {
    if (!user) { navigate('/login', { state: { from: { pathname: `/list/${listId}` } } }); return; }
    setCopying(true);
    const id = await createList({
      name: list.name, description: list.description, color: list.color, items: uniqueItems(list.items), copiedFrom: list.uid,
    });
    setCopying(false);
    if (id) navigate(`/list/${id}`);
  };

  const askDelete = () => confirm({
    title: 'Liste silinsin mi?',
    message: `“${list.name}” listesi silinecek. İçindeki ${items.length} yapım arşivinde kalır.`,
    confirmLabel: 'Listeyi sil',
    onConfirm: async () => { if (await deleteList(list)) navigate('/lists'); },
  });

  return (
    <article className="list-page" style={filmStyle(color)}>
      <header className="list-top">
        <div>
          <h1 className={list.name.length > 24 ? 'long' : ''}>{list.name}</h1>
          {list.description && <p className="overview">{list.description}</p>}
          <p className="meta">
            <span>{items.length} yapım</span>
            {user && items.length > 0 && <span>{seen} tanesini izledin</span>}
            {!own && owner && (
              <span><Link to={owner.username ? `/u/${owner.username}` : `/user/${owner.id}`}>{owner.displayName || 'Kullanıcı'}</Link> hazırladı</span>
            )}
          </p>
        </div>
        <div className="actions">
          <button
            type="button"
            className="button button-outline"
            onClick={() => share({ title: list.name, url: location.href }, () => showToast('Liste bağlantısı kopyalandı.'))}
          >
            <LuShare2 /> Paylaş
          </button>
          {own ? (
            <>
              <button type="button" className="button button-outline" onClick={() => setEditing(true)}><LuPencil /> Düzenle</button>
              <button type="button" className="button button-outline" onClick={askDelete}><LuTrash2 /> Sil</button>
            </>
          ) : (
            <button type="button" className="button button-primary" onClick={copy} disabled={copying}><LuCopy /> Listelerime kopyala</button>
          )}
        </div>
      </header>
      <div className="page">
        {items.length === 0 ? (
          <Notice title="Bu liste boş" action={own && <Link className="button" to="/movies">Yapım ekle</Link>}>
            {own && 'Bir yapımın sayfasındaki “Özel listeler” düğmesiyle ekleyebilirsin.'}
          </Notice>
        ) : (
          <>
            <div className="list-tools">
              <Select label="Sırala" value={sort} onChange={setSort}>
                <option value="added">Son eklenen</option>
                <option value="title">Ada göre</option>
                <option value="rating">TMDB puanı</option>
                <option value="newest">Yapım yılı, yeni</option>
              </Select>
            </div>
            <div className="poster-grid">
              {items.map((item) => {
                const title = toTitle(item);
                return (
                  <div key={`${title.type}${title.id}`} className="removable">
                    <TitleCard
                      title={title}
                      caption={(
                        <>
                          {title.date && <span>{title.date.slice(0, 4)}</span>}
                          {title.rating > 0 && <span>{formatScore(title.rating)}</span>}
                        </>
                      )}
                    />
                    {own && (
                      <button type="button" className="remove-item" aria-label={`${title.title} yapımını listeden çıkar`} title="Listeden çıkar" onClick={() => removeFromList(list, title)}>
                        <LuX />
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </>
        )}
      </div>
      {editing && <ListFormDialog list={list} onClose={() => setEditing(false)} />}
    </article>
  );
};

export default ListDetail;
