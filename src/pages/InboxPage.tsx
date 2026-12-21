import { useEffect, useState } from 'react';
import { api, ApiError } from '../api';
import { DocTable } from '../components/DocTable';
import type { Inbox, InboxTab } from '../types';

const TABS: [InboxTab, string, string][] = [
  ['waiting', 'ລໍຖ້າຂ້ອຍອະນຸມັດ', 'ບໍ່ມີເອກະສານຄ້າງ'],
  ['opinions', 'ຂໍຄວາມເຫັນຈາກຂ້ອຍ', 'ບໍ່ມີເອກະສານທີ່ຂໍຄວາມເຫັນ'],
  ['returned', 'ສົ່ງກັບໃຫ້ຂ້ອຍແກ້ໄຂ', 'ບໍ່ມີເອກະສານທີ່ຖືກສົ່ງກັບ'],
  ['upcoming', 'ຂັ້ນຕໍ່ໄປຂອງຂ້ອຍ', 'ບໍ່ມີເອກະສານທີ່ລໍຖ້າຂັ້ນຂອງທ່ານ'],
  ['decided', 'ຂ້ອຍພິຈາລະນາແລ້ວ', 'ຍັງບໍ່ມີ'],
];

/** ກ່ອງເຂົ້າ (prototype v3inbox) */
export function InboxPage({ reloadKey, onOpen, toast }: { reloadKey: number; onOpen: (id: number) => void; toast: (m: string, bad?: boolean) => void }) {
  const [data, setData] = useState<Inbox | null>(null);
  const [tab, setTab] = useState<InboxTab | null>(null);
  useEffect(() => {
    let alive = true;
    api
      .inbox()
      .then(({ data }) => alive && setData(data))
      .catch((e: ApiError) => alive && toast(e.message, true));
    return () => {
      alive = false;
    };
  }, [reloadKey, toast]);
  // open on the first tab that has something to do
  const cur = tab ?? TABS.find(([k]) => k !== 'decided' && data?.[k].length)?.[0] ?? 'waiting';
  return (
    <div className="page adm">
      <h1>ກ່ອງເຂົ້າ</h1>
      <div className="stabs" role="tablist">
        {TABS.map(([k, label]) => (
          <button key={k} type="button" role="tab" aria-selected={cur === k} className={'stab' + (cur === k ? ' on' : '')} onClick={() => setTab(k)}>
            {label}
            {(k === 'waiting' || k === 'opinions' || k === 'returned') && !!data?.[k].length && <span className="nbadge">{data[k].length}</span>}
          </button>
        ))}
      </div>
      {data ? <DocTable rows={data[cur]} onOpen={onOpen} empty={TABS.find((t) => t[0] === cur)![2]} /> : <div className="dempty">ກຳລັງໂຫຼດ…</div>}
    </div>
  );
}
