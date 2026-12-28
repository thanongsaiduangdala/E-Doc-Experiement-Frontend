import { useEffect, useState } from 'react';
import { api, ApiError } from '../api';
import { Fab, SearchBar, type FilterValue } from '../components/AdminUi';
import { LetterTable } from '../components/LetterTable';
import { Pager } from '../components/Pager';
import { RegisterLetter, URGENCY } from '../components/RegisterLetter';
import type { LetterDir, LetterOptions, LetterRow } from '../types';
import { L } from '../i18n';

const LIMIT = 20;
const STATUS: Record<LetterDir, [string, string][]> = {
  in: [
    ['verify', L('ລໍຖ້າກວດສອບ')],
    ['fix', L('ສົ່ງຄືນແກ້ໄຂ')],
    ['mgmt', L('ລໍຖ້າຜູ້ບໍລິຫານ')],
    ['appr', L('ອະນຸມັດແລ້ວ · ລໍຖ້າຕັດສິນ')],
    ['reply', L('ລໍຖ້າຕອບກັບ')],
    ['disp', L('ລໍຖ້າສົ່ງພະແນກ')],
    ['chk', L('ພະແນກກວດສອບ')],
    ['exec', L('ຈັດຕັ້ງປະຕິບັດ')],
    ['notice', L('ແຈ້ງການ (ເພື່ອຊາບ)')],
    ['done', L('ສຳເລັດ')],
    ['retsrc', L('ສົ່ງຄືນຕົ້ນທາງ')],
  ],
  out: [
    ['draft', L('ຮ່າງ')],
    ['verify', L('ລໍຖ້າກວດສອບ')],
    ['fix', L('ສົ່ງຄືນແກ້ໄຂ')],
    ['mgmt', L('ລໍຖ້າຜູ້ບໍລິຫານ')],
    ['ready', L('ອະນຸມັດແລ້ວ · ພ້ອມສົ່ງ')],
    ['sent', L('ສົ່ງແລ້ວ')],
  ],
};

/** ຈົດໝາຍເຂົ້າ / ອອກ (prototype v2reg) */
export function LettersPage({ startNew, onStarted, meId, onOpen, toast }: { /** open the register form at once */ startNew: boolean; onStarted: () => void; meId: number; onOpen: (id: number) => void; toast: (m: string, bad?: boolean) => void }) {
  const [opts, setOpts] = useState<LetterOptions | null>(null);
  const [dir, setDir] = useState<LetterDir>(() => (sessionStorage.getItem('edoc.mail.dir') === 'out' ? 'out' : 'in'));
  const [q, setQ] = useState('');
  const [filter, setFilter] = useState<FilterValue>({});
  const [sort, setSort] = useState('desc');
  const [page, setPage] = useState(1);
  const [data, setData] = useState<{ rows: LetterRow[]; total: number } | null>(null);
  const [adding, setAdding] = useState(startNew);
  // once only: coming back to this page later shows the list
  useEffect(() => {
    if (startNew) onStarted();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => sessionStorage.setItem('edoc.mail.dir', dir), [dir]);
  useEffect(() => {
    api
      .letterOptions()
      .then(({ data }) => setOpts(data))
      .catch((e: ApiError) => toast(e.message, true));
  }, [toast]);
  const status = (filter.st ?? []).join(',');
  const urgency = (filter.ur ?? []).join(',');
  useEffect(() => {
    let alive = true;
    const t = setTimeout(() => {
      api
        .letters({ direction: dir, search: q.trim(), status, urgency, sort, page, limit: LIMIT })
        .then(({ data }) => alive && setData({ rows: data.items, total: data.pagination.total }))
        .catch((e: ApiError) => alive && toast(e.message, true));
    }, 200);
    return () => {
      alive = false;
      clearTimeout(t);
    };
  }, [dir, q, status, urgency, sort, page, toast]);
  const turn = (d: LetterDir) => {
    setDir(d);
    setFilter({});
    setPage(1);
    setData(null);
  };
  return (
    <div className="page adm">
      <h1>{L('ຈົດໝາຍເຂົ້າ / ອອກ')}</h1>
      <div className="stabs" role="tablist">
        {(['in', 'out'] as const).map((d) => (
          <button key={d} type="button" role="tab" aria-selected={dir === d} className={'stab' + (dir === d ? ' on' : '')} onClick={() => turn(d)}>
            {d === 'in' ? L('📥 ຂາເຂົ້າ') : L('📤 ຂາອອກ')}
          </button>
        ))}
        <select className="inp ltsort" value={sort} onChange={(e) => (setSort(e.target.value), setPage(1))} aria-label={L('ຈັດລຽງ')}>
          <option value="desc">{L('ອັບເດດຫຼ້າສຸດ')}</option>
          <option value="asc">{L('ເກົ່າສຸດກ່ອນ')}</option>
        </select>
      </div>
      <SearchBar
        q={q}
        onQ={(v) => (setQ(v), setPage(1))}
        placeholder={L('ຄົ້ນຫາ ຫົວເລື່ອງ / ເລກທີ / ໜ່ວຍງານ…')}
        value={filter}
        onChange={(v) => (setFilter(v), setPage(1))}
        resultLabel={L('ສະແດງ {0} ລາຍການ', data?.total ?? 0)}
        sections={[
          { key: 'st', label: L('ສະຖານະ'), options: STATUS[dir].map(([value, label]) => ({ value, label })) },
          { key: 'ur', label: L('ຄວາມເລັ່ງດ່ວນ'), options: Object.entries(URGENCY).map(([value, label]) => ({ value, label })) },
        ]}
      />
      {data ? (
        <LetterTable rows={data.rows} onOpen={onOpen} empty={q || status || urgency ? L('ບໍ່ພົບລາຍການ') : L('ຍັງບໍ່ມີຈົດໝາຍທີ່ກ່ຽວຂ້ອງກັບທ່ານ')} />
      ) : (
        <div className="dempty">{L('ກຳລັງໂຫຼດ…')}</div>
      )}
      <Pager page={page} total={data?.total ?? 0} limit={LIMIT} onPage={setPage} />
      {opts?.can_register && <Fab label={L('ລົງທະບຽນໃໝ່')} onClick={() => setAdding(true)} />}
      {adding && opts && <RegisterLetter opts={opts} dir={dir} meId={meId} toast={toast} onClose={() => setAdding(false)} onDone={onOpen} />}
    </div>
  );
}
