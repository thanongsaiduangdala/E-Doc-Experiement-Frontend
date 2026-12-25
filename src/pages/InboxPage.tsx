import { useEffect, useState } from 'react';
import { api, ApiError } from '../api';
import { DocTable } from '../components/DocTable';
import type { Inbox, InboxTab } from '../types';
import { L } from '../i18n';

const TABS: [InboxTab, string, string][] = [
  ['waiting', L('ລໍຖ້າຂ້ອຍອະນຸມັດ'), L('ບໍ່ມີເອກະສານຄ້າງ')],
  ['opinions', L('ຂໍຄວາມເຫັນຈາກຂ້ອຍ'), L('ບໍ່ມີເອກະສານທີ່ຂໍຄວາມເຫັນ')],
  ['returned', L('ສົ່ງກັບໃຫ້ຂ້ອຍແກ້ໄຂ'), L('ບໍ່ມີເອກະສານທີ່ຖືກສົ່ງກັບ')],
  ['shared', L('ແບ່ງປັນໃຫ້ຂ້ອຍ'), L('ຍັງບໍ່ມີເອກະສານທີ່ແບ່ງປັນໃຫ້ທ່ານ')],
  ['upcoming', L('ຂັ້ນຕໍ່ໄປຂອງຂ້ອຍ'), L('ບໍ່ມີເອກະສານທີ່ລໍຖ້າຂັ້ນຂອງທ່ານ')],
  ['decided', L('ຂ້ອຍພິຈາລະນາແລ້ວ'), L('ຍັງບໍ່ມີ')],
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
      <h1>{L('ກ່ອງເຂົ້າ')}</h1>
      <div className="stabs" role="tablist">
        {TABS.map(([k, label]) => (
          <button key={k} type="button" role="tab" aria-selected={cur === k} className={'stab' + (cur === k ? ' on' : '')} onClick={() => setTab(k)}>
            {label}
            {(k === 'waiting' || k === 'opinions' || k === 'returned') && !!data?.[k].length && <span className="nbadge">{data[k].length}</span>}
          </button>
        ))}
      </div>
      {data ? <DocTable rows={data[cur]} onOpen={onOpen} empty={TABS.find((t) => t[0] === cur)![2]} /> : <div className="dempty">{L('ກຳລັງໂຫຼດ…')}</div>}
    </div>
  );
}
