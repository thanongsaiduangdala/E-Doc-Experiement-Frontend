import { useState } from 'react';
import type { SignKey } from '../types';
import { L } from '../i18n';
import { Modal } from './AdminUi';

export interface SignLine {
  key: SignKey;
  title: string;
  name: string;
  tag: string;
}

/** ✍ ເພີ່ມລາຍເຊັນ (prototype sgOpen): whose signature block is printed. It does not change who approves. */
export function SignatureDialog({
  lines,
  off,
  onMore,
  onClose,
  onSave,
}: {
  lines: SignLine[];
  /** the ones not printed; everybody else is, also approvers added later */
  off: SignKey[];
  onMore: () => void;
  onClose: () => void;
  onSave: (off: SignKey[]) => void;
}) {
  const [hidden, setHidden] = useState(off);
  return (
    <Modal
      title={L('ເພີ່ມລາຍເຊັນ (ຕາມສາຍອະນຸມັດ)')}
      icon="✍"
      onClose={onClose}
      footer={
        <>
          <button type="button" className="btn sec" onClick={onClose}>
            {L('ຍົກເລີກ')}
          </button>
          <button type="button" className="btn" onClick={() => onSave(hidden.filter((k) => lines.some((x) => x.key === k)))}>
            {L('ເພີ່ມທີ່ເລືອກ')}
          </button>
        </>
      }
    >
      {lines.map((x) => (
        <label className="rpck" key={x.key}>
          <input type="checkbox" checked={!hidden.includes(x.key)} onChange={() => setHidden((h) => (h.includes(x.key) ? h.filter((k) => k !== x.key) : [...h, x.key]))} />
          <span>
            <b>{x.title}</b> {x.name && <span className="muted">({x.name})</span>} <span className="muted">· {x.tag}</span>
          </span>
        </label>
      ))}
      <button type="button" className="btn sm sec" style={{ marginTop: 8 }} onClick={onMore}>
        {L('＋ ເພີ່ມຜູ້ເຊັນ')}
      </button>
    </Modal>
  );
}
