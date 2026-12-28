import { L } from '../i18n';

export function Pager({ page, total, limit, onPage }: { page: number; total: number; limit: number; onPage: (p: number) => void }) {
  const pages = Math.max(1, Math.ceil(total / limit));
  if (pages < 2) return null;
  return (
    <div className="pager">
      <button type="button" className="btn sm sec" disabled={page <= 1} onClick={() => onPage(page - 1)}>
        {L('← ກ່ອນໜ້າ')}
      </button>
      <span>
        {page} / {pages}
      </span>
      <button type="button" className="btn sm sec" disabled={page >= pages} onClick={() => onPage(page + 1)}>
        {L('ຕໍ່ໄປ →')}
      </button>
    </div>
  );
}
