import { useEffect, useRef, useState, type ReactNode } from 'react';
import { api, ApiError } from '../api';
import { BumpTabs } from '../components/BumpTabs';
import { DocTable } from '../components/DocTable';
import { LetterTable } from '../components/LetterTable';
import type { Inbox, InboxTab, LetterRow } from '../types';
import { L } from '../i18n';

const TABS: [InboxTab | 'letters', string, string][] = [
  ['waiting', L('ລໍຖ້າຂ້ອຍອະນຸມັດ'), L('ບໍ່ມີເອກະສານຄ້າງ')],
  ['opinions', L('ຂໍຄວາມເຫັນຈາກຂ້ອຍ'), L('ບໍ່ມີເອກະສານທີ່ຂໍຄວາມເຫັນ')],
  ['returned', L('ສົ່ງກັບໃຫ້ຂ້ອຍແກ້ໄຂ'), L('ບໍ່ມີເອກະສານທີ່ຖືກສົ່ງກັບ')],
  ['letters', L('ຈົດໝາຍເຂົ້າ-ອອກ'), L('ບໍ່ມີຈົດໝາຍທີ່ລໍຖ້າທ່ານ')],
  ['to_send', L('ລໍຖ້າກອງເລຂາສົ່ງ'), L('ບໍ່ມີເອກະສານລໍຖ້າສົ່ງ')],
  ['to_ack', L('ລໍຖ້າຮັບຊາບ'), L('ບໍ່ມີເອກະສານລໍຖ້າຮັບຊາບ')],
  ['shared', L('ແບ່ງປັນໃຫ້ຂ້ອຍ'), L('ຍັງບໍ່ມີເອກະສານທີ່ແບ່ງປັນໃຫ້ທ່ານ')],
  ['upcoming', L('ຂັ້ນຕໍ່ໄປຂອງຂ້ອຍ'), L('ບໍ່ມີເອກະສານທີ່ລໍຖ້າຂັ້ນຂອງທ່ານ')],
  ['decided', L('ຂ້ອຍພິຈາລະນາແລ້ວ'), L('ຍັງບໍ່ມີ')],
];

const ICONS: Record<InboxTab | 'letters', ReactNode> = {
  waiting: <path d="M6 3h12M6 21h12M7 3v3.500c0 2.500 5 4 5 5.500s-5 3-5 5.500V21M17 3v3.500c0 2.500-5 4-5 5.500s5 3 5 5.500V21" />,
  opinions: <path d="M21 11.500a8.400 8.400 0 0 1-9 8.300 9 9 0 0 1-3.800-.8L3 20.500l1.500-4.700A8.300 8.300 0 1 1 21 11.500z" />,
  returned: <path d="M9 14 4 9l5-5M4 9h10.500a5.500 5.500 0 0 1 0 11H11" />,
  letters: <path d="M3 5h18v14H3zM3 6.500l9 6.500 9-6.500" />,
  to_send: <path d="M22 2 11 13M22 2l-7 20-4-9-9-4z" />,
  to_ack: <path d="M22 11v1a10 10 0 1 1-6-9.150M22 4 12 14l-3-3" />,
  shared: <path d="M8.600 13.500l6.800 4M15.400 6.500l-6.800 4M21 5a3 3 0 1 1-6 0 3 3 0 0 1 6 0zM9 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0zM21 19a3 3 0 1 1-6 0 3 3 0 0 1 6 0z" />,
  upcoming: <path d="M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0zM12 7v5l3.500 2" />,
  decided: <path d="M9 3h6v4H9zM9 5H5v16h14V5h-4M8.500 14l2.500 2.500 4.500-5" />,
};

/** ກ່ອງເຂົ້າ (prototype v3inbox) */
/** tabs with something to do, with a number on them */
const TODO: string[] = ['waiting', 'opinions', 'returned', 'letters', 'to_send', 'to_ack'];

export function InboxPage({ reloadKey, onOpen, onLetter, toast }: { reloadKey: number; onOpen: (id: number) => void; onLetter: (id: number) => void; toast: (m: string, bad?: boolean) => void }) {
  const [data, setData] = useState<(Inbox & { letters: LetterRow[] }) | null>(null);
  const [tab, setTab] = useState<InboxTab | 'letters' | null>(null);
  useEffect(() => {
    let alive = true;
    Promise.all([api.inbox(), api.myLetters()])
      .then(([docs, letters]) => alive && setData({ ...docs.data, letters: letters.data }))
      .catch((e: ApiError) => alive && toast(e.message, true));
    return () => {
      alive = false;
    };
  }, [reloadKey, toast]);
  // open on the first tab that has something to do
  const cur = tab ?? TABS.find(([k]) => k !== 'decided' && data?.[k].length)?.[0] ?? 'waiting';
  // on a narrow window the bar scrolls sideways: keep the chosen tab in sight
  const bar = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = bar.current!;
    const b = el.querySelector<HTMLElement>('[aria-selected="true"]');
    if (b) el.scrollTo({ left: b.offsetLeft + b.offsetWidth / 2 - el.clientWidth / 2, behavior: 'smooth' });
  }, [cur]);
  return (
    <div className="page adm">
      <h1>{L('ກ່ອງເຂົ້າ')}</h1>
      <div className="bumpbar" ref={bar}>
        <BumpTabs value={cur} onChange={setTab} tabs={TABS.map(([id, label]) => ({ id, label, icon: ICONS[id], count: TODO.includes(id) ? data?.[id].length : undefined }))} />
      </div>
      {data && cur === 'letters' ? (
        <LetterTable rows={data.letters} onOpen={onLetter} empty={TABS.find((t) => t[0] === cur)![2]} />
      ) : data ? (
        <DocTable deadlines={cur === 'waiting'} rows={data[cur as InboxTab]} onOpen={onOpen} empty={TABS.find((t) => t[0] === cur)![2]} />
      ) : (
        <div className="dempty">{L('ກຳລັງໂຫຼດ…')}</div>
      )}
    </div>
  );
}
