import { useEffect, useState } from 'react';
import { api, ApiError } from '../api';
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
  return (
    <div className="page adm">
      <h1>{L('ກ່ອງເຂົ້າ')}</h1>
      <div className="stabs" role="tablist">
        {TABS.map(([k, label]) => (
          <button key={k} type="button" role="tab" aria-selected={cur === k} className={'stab' + (cur === k ? ' on' : '')} onClick={() => setTab(k)}>
            {label}
            {TODO.includes(k) && !!data?.[k].length && <span className="nbadge">{data[k].length}</span>}
          </button>
        ))}
      </div>
      {data && cur === 'letters' ? (
        <LetterTable rows={data.letters} onOpen={onLetter} empty={TABS.find((t) => t[0] === cur)![2]} />
      ) : data ? (
        <DocTable rows={data[cur as InboxTab]} onOpen={onOpen} empty={TABS.find((t) => t[0] === cur)![2]} />
      ) : (
        <div className="dempty">{L('ກຳລັງໂຫຼດ…')}</div>
      )}
    </div>
  );
}
