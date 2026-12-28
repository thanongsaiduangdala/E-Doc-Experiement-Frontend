import type { DocRow, EventKind } from '../types';
import { L } from '../i18n';

export const STATUS_PILL: Record<string, string> = {
  draft: 'gray',
  in_approval: 'sent',
  approved: 'ok',
  registered: 'ok',
  returned: 'warn',
  rejected: 'bad',
  cancelled: 'gray',
};

export const fmt = (s: string | null, time = true) =>
  s
    ? new Date(s).toLocaleString('en-GB', { day: '2-digit', month: '2-digit', year: 'numeric', ...(time ? { hour: '2-digit', minute: '2-digit' } : {}) })
    : '';

/** what each history line says, with the colour of its dot */
export const EVENTS: Record<EventKind, [label: string, tone: string]> = {
  submit: [L('ສົ່ງອະນຸມັດ¦ev'), 'sent'],
  approve: [L('ອະນຸມັດ¦ev'), 'ok'],
  reject: [L('ປະຕິເສດ¦ev'), 'bad'],
  return: [L('ສົ່ງກັບໃຫ້ແກ້ໄຂ¦ev'), 'warn'],
  step_back: [L('ສົ່ງຄືນຂັ້ນກ່ອນ¦ev'), 'warn'],
  reassign: [L('ສົ່ງຕໍ່ໃຫ້ຜູ້ອື່ນອະນຸມັດ¦ev'), 'sent'],
  comment: [L('ຄຳເຫັນ¦ev'), 'gray'],
  opinion_ask: [L('ຂໍຄວາມເຫັນຈາກ¦ev'), 'sent'],
  opinion: [L('ໃຫ້ຄວາມເຫັນ¦ev'), 'ok'],
  share: [L('ແບ່ງປັນ¦ev'), 'sent'],
  send: [L('ກອງເລຂາສົ່ງໄປ¦ev'), 'sent'],
  ack: [L('ຮັບຊາບ¦ev'), 'ok'],
};

/** One look for every list of documents (prototype .rgtbl) */
export function DocTable({ rows, onOpen, empty, amounts }: { rows: DocRow[]; onOpen: (id: number) => void; empty: string; /** show the ງົບ column */ amounts?: boolean }) {
  if (!rows.length) return <div className="dempty">{empty}</div>;
  return (
    <div className="rgtcard">
      <table className="rgtbl">
        <thead>
          <tr>
            <th>{L('ເລກທີ')}</th>
            <th>{L('ຫົວເລື່ອງ')}</th>
            <th>{L('ປະເພດ')}</th>
            {amounts && <th className="num">{L('ງົບ')}</th>}
            <th>{L('ສະຖານະ')}</th>
            <th>{L('ຢູ່ກັບ')}</th>
            <th>{L('ຄ້າງ')}</th>
            <th />
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.id} className="go" onClick={() => onOpen(r.id)}>
              <td className="mono" style={{ whiteSpace: 'nowrap' }}>
                {r.doc_number ?? L('(ຍັງບໍ່ມີເລກທີ)')}
              </td>
              <td>
                <b>
                  {r.is_urgent && '⚡ '}
                  {r.title}
                </b>
                <small>
                  {r.creator} · {r.org_unit}
                </small>
              </td>
              <td>{r.document_type}</td>
              {amounts && <td className="num">{r.amount === null ? '—' : `${r.amount.toLocaleString('en-US')} ${r.currency}`}</td>}
              <td>
                <span className={'pill dot ' + (STATUS_PILL[r.status] ?? 'gray')}>{r.status_label}</span>
              </td>
              <td>
                {r.with.join(' / ') || '—'}
                {r.step && (
                  <small>
                    {L('ຂັ້ນ {0}/{1}', r.step, r.step_count)}
                  </small>
                )}
              </td>
              <td style={{ whiteSpace: 'nowrap' }}>{r.status === 'in_approval' && r.age_days !== null ? L('{0} ວັນ', r.age_days) : '—'}</td>
              <td className="rpact">
                <button
                  type="button"
                  className="btn sm sec"
                  onClick={(e) => {
                    e.stopPropagation();
                    onOpen(r.id);
                  }}
                >
                  {L('ເປີດ')}
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
