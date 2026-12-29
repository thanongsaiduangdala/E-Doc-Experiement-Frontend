import { L, lang } from '../i18n';
import { pageOf } from '../pages/MyDocuments';
import type { CreateOptions, FollowCard } from '../types';
import { ScaledA4 } from './A4Page';
import { EVENTS } from './DocTable';

const ICON = { width: 14, height: 14, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 2.2, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true } as const;
const MONTHS = ['ມັງກອນ', 'ກຸມພາ', 'ມີນາ', 'ເມສາ', 'ພຶດສະພາ', 'ມິຖຸນາ', 'ກໍລະກົດ', 'ສິງຫາ', 'ກັນຍາ', 'ຕຸລາ', 'ພະຈິກ', 'ທັນວາ'];
const TODO = { approve: L('ລໍຖ້າທ່ານອະນຸມັດ'), opinion: L('ລໍຖ້າຄວາມເຫັນຂອງທ່ານ'), fix: L('ຖືກສົ່ງກັບ · ລໍຖ້າທ່ານແກ້ໄຂ') };

/** ຕິດຕາມເອກະສານ: the documents you are part of, newest activity first (prototype fuCard) */
export function FollowCards({ cards, opts, onOpen, onEdit }: { cards: FollowCard[]; opts: CreateOptions | null; onOpen: (id: number) => void; onEdit: (id: number) => void }) {
  return (
    <div className="fugrid">
      {cards.map(({ document: d, secret, at, event, todo }) => {
        const t = new Date(at);
        const draft = d.status === 'draft';
        const title = secret ? L('ຊັ້ນຄວາມລັບ: {0}', d.secrecy_label) : d.title;
        const approved = d.status === 'approved';
        return (
          <button type="button" key={d.id} aria-label={[title, d.doc_number, todo ? TODO[todo] : d.status_label].filter(Boolean).join(' · ')} className={'dcard fucard' + (todo ? ' act' : '') + (approved ? ' dapr' : '')} onClick={() => (draft ? onEdit(d.id) : onOpen(d.id))}>
            <span className="dthumb">
              {secret || d.locked ? (
                <svg className="fulock" viewBox="0 0 24 24" fill="currentColor" role="img" aria-label={L('ເອກະສານມີການປ້ອງກັນ')}>
                  <path
                    fillRule="evenodd"
                    d="M12 1.5a5.5 5.5 0 0 0-5.5 5.5v3H5.8A1.8 1.8 0 0 0 4 11.8v9.4A1.8 1.8 0 0 0 5.8 23h12.4a1.8 1.8 0 0 0 1.8-1.8v-9.4a1.8 1.8 0 0 0-1.8-1.8h-.7V7A5.5 5.5 0 0 0 12 1.5Zm-3 5.5a3 3 0 0 1 6 0v3H9V7Zm3 6.3a2 2 0 0 1 1.1 3.7v2.2a1.1 1.1 0 1 1-2.2 0V17A2 2 0 0 1 12 13.3Z"
                  />
                </svg>
              ) : (
                <ScaledA4 v={pageOf(d, opts)} />
              )}
              <span className="fudate">
                <b>{t.getDate()}</b>
                <small>{lang === 'en' ? t.toLocaleString('en-GB', { month: 'short' }) : MONTHS[t.getMonth()]}</small>
              </span>
              <span className="futime">{t.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}</span>
              {approved && (
                <span className="daprb">
                  {d.status_label}
                  <svg {...ICON}>
                    <circle cx="12" cy="12" r="9" />
                    <path d="m8 12 3 3 5-6" />
                  </svg>
                </span>
              )}
            </span>
            {todo ? (
              <span className="dpend futodo">
                {TODO[todo]}
                <svg {...ICON}>
                  <path d="M13 2 4 14h7l-1 8 9-12h-7z" />
                </svg>
              </span>
            ) : (
              !approved && <span className="dpend">{draft ? L('ແກ້ໄຂຮ່າງ') : d.status_label}</span>
            )}
            <span className="dcap">
              <b className="dttl" title={title}>
                {d.is_urgent && '⚡ '}
                {title}
              </b>
              <span className="dno">{d.doc_number ?? L('ຮ່າງ')}</span>
              <span className="fuev">
                {event ? (
                  <>
                    {event.user_name} <b>{EVENTS[event.kind][0]}</b>
                    {(event.kind === 'opinion_ask' || event.kind === 'opinion_remove') && ` ${event.target}`}
                  </>
                ) : (
                  L('ຍັງບໍ່ມີປະຫວັດ')
                )}
              </span>
            </span>
          </button>
        );
      })}
    </div>
  );
}
