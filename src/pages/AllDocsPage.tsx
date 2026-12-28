import { useEffect, useState } from 'react';
import { api, ApiError } from '../api';
import { SearchBar, type FilterValue } from '../components/AdminUi';
import { DocTable } from '../components/DocTable';
import type { DocRow } from '../types';
import { L } from '../i18n';

const STATUSES = [
  ['in_approval', L('ລໍຖ້າອະນຸມັດ')],
  ['approved', L('ອະນຸມັດແລ້ວ')],
  ['returned', L('ສົ່ງກັບໃຫ້ແກ້ໄຂ')],
  ['rejected', L('ປະຕິເສດ')],
  ['draft', L('ສະບັບຮ່າງ')],
];
const LIMIT = 30;

/** ເອກະສານທັງໝົດ (prototype v3all). Searching happens in the API, so it covers every page. */
export function AllDocsPage({ reloadKey, onOpen, toast }: { reloadKey: number; onOpen: (id: number) => void; toast: (m: string, bad?: boolean) => void }) {
  const [q, setQ] = useState('');
  const [filter, setFilter] = useState<FilterValue>({});
  const [page, setPage] = useState(1);
  const [data, setData] = useState<{ rows: DocRow[]; total: number } | null>(null);
  const status = (filter.st ?? []).join(',');
  useEffect(() => {
    let alive = true;
    const t = setTimeout(() => {
      api
        .allDocuments({ search: q.trim(), status, page, limit: LIMIT })
        .then(({ data }) => alive && setData({ rows: data.items, total: data.pagination.total }))
        .catch((e: ApiError) => alive && toast(e.message, true));
    }, 200);
    return () => {
      alive = false;
      clearTimeout(t);
    };
  }, [q, status, page, reloadKey, toast]);
  const pages = Math.max(1, Math.ceil((data?.total ?? 0) / LIMIT));
  return (
    <div className="page adm">
      <h1>{L('ເອກະສານທັງໝົດ')}</h1>
      <SearchBar
        q={q}
        onQ={(v) => {
          setQ(v);
          setPage(1);
        }}
        placeholder={L('ຄົ້ນຫາ ເລກທີ, ຫົວເລື່ອງ, ປະເພດ, ພະແນກ, ຜູ້ສ້າງ…')}
        value={filter}
        onChange={(v) => {
          setFilter(v);
          setPage(1);
        }}
        resultLabel={L('ສະແດງ {0} ເອກະສານ', data?.total ?? 0)}
        sections={[{ key: 'st', label: L('ສະຖານະ'), options: STATUSES.map(([value, label]) => ({ value, label })) }]}
      />
      {data ? <DocTable amounts rows={data.rows} onOpen={onOpen} empty={q || status ? L('ບໍ່ພົບເອກະສານ') : L('ຍັງບໍ່ມີເອກະສານທີ່ກ່ຽວຂ້ອງກັບທ່ານ')} /> : <div className="dempty">{L('ກຳລັງໂຫຼດ…')}</div>}
      {pages > 1 && (
        <div className="pager">
          <button className="btn sm sec" disabled={page <= 1} onClick={() => setPage(page - 1)}>
            {L('← ກ່ອນໜ້າ')}
          </button>
          <span>
            {page} / {pages}
          </span>
          <button className="btn sm sec" disabled={page >= pages} onClick={() => setPage(page + 1)}>
            {L('ຕໍ່ໄປ →')}
          </button>
        </div>
      )}
    </div>
  );
}
