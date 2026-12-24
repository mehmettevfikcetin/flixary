import { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { LuPlus } from 'react-icons/lu';
import { uniqueItems } from '../lib/library';
import { imageUrl } from '../lib/tmdb';
import { Notice } from './Basics';
import { ListFormDialog } from './ListDialogs';

const ListCard = ({ list }) => {
  const items = uniqueItems(list.items);
  const posters = items.filter((i) => i.poster).slice(0, 4);
  return (
    <Link className="list-card" to={`/list/${list.id}`} style={{ '--list': list.color ?? '#6b6b6b' }}>
      <span className="list-fan" aria-hidden="true">
        {posters.map((p) => <img key={`${p.mediaType}${p.tmdbId}`} src={imageUrl(p.poster, 'w185')} alt="" loading="lazy" />)}
      </span>
      <strong>{list.name}</strong>
      <span>{items.length} yapım</span>
    </Link>
  );
};

export const ListCards = ({ lists, own }) => {
  const navigate = useNavigate();
  const [creating, setCreating] = useState(false);
  const sorted = [...lists].sort((a, b) => (a.name ?? '').localeCompare(b.name ?? '', 'tr'));
  const create = <button type="button" className="button button-primary" onClick={() => setCreating(true)}><LuPlus /> Yeni liste</button>;

  return (
    <>
      {lists.length === 0 ? (
        <Notice title={own ? 'Henüz özel listen yok' : 'Paylaşılan liste yok'} action={own && create}>
          {own && 'Yönetmene, ruh hâline ya da mevsime göre liste yapıp bağlantısını paylaşabilirsin.'}
        </Notice>
      ) : (
        <>
          {own && <div className="lists-tools">{create}</div>}
          <div className="list-cards">{sorted.map((l) => <ListCard key={l.id} list={l} />)}</div>
        </>
      )}
      {creating && <ListFormDialog onClose={() => setCreating(false)} onCreated={(id) => navigate(`/list/${id}`)} />}
    </>
  );
};
