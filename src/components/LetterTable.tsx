import type { LetterRow } from '../types';
import { L } from '../i18n';
import { dmy } from '../dates';

export const LT_PILL: Record<string, string> = {
  draft: 'gray', verify: 'warn', fix: 'warn', mgmt: 'sent', appr: 'ok', reply: 'warn', disp: 'warn', chk: 'warn', exec: 'warn', notice: 'sent', ready: 'ok', done: 'ok', sent: 'ok', retsrc: 'bad',
};
export const subjectOf = (l: { subject: string | null }) => l.subject ?? L('ຊັ້ນຄວາມລັບ (ບໍ່ສະແດງຫົວເລື່ອງ)');
export const slaText = (l: LetterRow) => (l.days_left < 0 ? L('ເກີນກຳນົດ {0} ມື້', -l.days_left) : l.days_left === 0 ? L('ຄົບກຳນົດມື້ນີ້') : L('ເຫຼືອ {0} ມື້', l.days_left));

export function LetterTable({ rows, onOpen, empty }: { rows: LetterRow[]; onOpen: (id: number) => void; empty: string }) {
  if (!rows.length) return <div className="dempty">{empty}</div>;
  return (
    <div className="rgtcard">
      <table className="rgtbl">
        <thead>
          <tr>
            <th>{L('ເລກທີ')}</th>
            <th>{L('ຫົວເລື່ອງ')}</th>
            <th>{L('ຈາກ / ເຖິງ')}</th>
            <th>{L('ວັນທີ')}</th>
            <th>{L('ຊັ້ນ')}</th>
            <th>{L('ສະຖານະ')}</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((l) => (
            <tr key={l.id} className="go" tabIndex={0} onClick={() => onOpen(l.id)} onKeyDown={(e) => e.key === 'Enter' && onOpen(l.id)}>
              <td className="mono" style={{ whiteSpace: 'nowrap' }}>
                {l.doc_number ?? l.track_no}
                {l.doc_number && <small>{l.track_no}</small>}
              </td>
              <td>
                <b className={l.hidden ? 'muted' : ''}>{subjectOf(l)}</b>
                {l.my_turn && <small className="ltmine">{L('ຢູ່ໃນຄິວຂອງທ່ານ')}</small>}
              </td>
              <td>{l.party}</td>
              <td style={{ whiteSpace: 'nowrap' }}>
                {dmy(l.letter_date)}
                {!l.final && <small className={l.days_left < 0 ? 'ltlate' : ''}>{slaText(l)}</small>}
              </td>
              <td>{l.secrecy_label}</td>
              <td>
                <span className={'pill dot ' + LT_PILL[l.status]}>{l.status_label}</span>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
