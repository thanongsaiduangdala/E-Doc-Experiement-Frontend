import type { DocRow, EventKind } from '../types';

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
  submit: ['ສົ່ງອະນຸມັດ', 'sent'],
  approve: ['ອະນຸມັດ', 'ok'],
  reject: ['ປະຕິເສດ', 'bad'],
  return: ['ສົ່ງກັບໃຫ້ແກ້ໄຂ', 'warn'],
  step_back: ['ສົ່ງຄືນຂັ້ນກ່ອນ', 'warn'],
  reassign: ['ສົ່ງຕໍ່ໃຫ້ຜູ້ອື່ນອະນຸມັດ', 'sent'],
  comment: ['ຄຳເຫັນ', 'gray'],
  opinion_ask: ['ຂໍຄວາມເຫັນຈາກ', 'sent'],
  opinion: ['ໃຫ້ຄວາມເຫັນ', 'ok'],
};

/** One look for every list of documents (prototype .rgtbl) */
export function DocTable({ rows, onOpen, empty }: { rows: DocRow[]; onOpen: (id: number) => void; empty: string }) {
  if (!rows.length) return <div className="dempty">{empty}</div>;
  return (
    <div className="rgtcard">
      <table className="rgtbl">
        <thead>
          <tr>
            <th>ເລກທີ</th>
            <th>ຫົວເລື່ອງ</th>
            <th>ປະເພດ</th>
            <th>ສະຖານະ</th>
            <th>ຢູ່ກັບ</th>
            <th>ຄ້າງ</th>
            <th />
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.id} className="go" onClick={() => onOpen(r.id)}>
              <td className="mono" style={{ whiteSpace: 'nowrap' }}>
                {r.doc_number ?? '(ຍັງບໍ່ມີເລກທີ)'}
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
              <td>
                <span className={'pill dot ' + (STATUS_PILL[r.status] ?? 'gray')}>{r.status_label}</span>
              </td>
              <td>
                {r.with.join(' / ') || '—'}
                {r.step && (
                  <small>
                    ຂັ້ນ {r.step}/{r.step_count}
                  </small>
                )}
              </td>
              <td style={{ whiteSpace: 'nowrap' }}>{r.status === 'in_approval' && r.age_days !== null ? `${r.age_days} ວັນ` : '—'}</td>
              <td className="rpact">
                <button
                  type="button"
                  className="btn sm sec"
                  onClick={(e) => {
                    e.stopPropagation();
                    onOpen(r.id);
                  }}
                >
                  ເປີດ
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
