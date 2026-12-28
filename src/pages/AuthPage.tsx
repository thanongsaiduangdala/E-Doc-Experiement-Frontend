import { useState, type FormEvent } from 'react';
import { api, ApiError, auth } from '../api';
import { CLEARANCE, PermChips } from '../components/AdminUi';
import type { Me } from '../types';
import { L, nm } from '../i18n';

/** ການຢືນຢັນຕົວຕົນ: who you are to the system, and your password */
export function AuthPage({ me, toast }: { me: Me; toast: (m: string, bad?: boolean) => void }) {
  const seat = me.positions.find((p) => p.is_primary) ?? me.positions[0];
  const [old, setOld] = useState('');
  const [next, setNext] = useState('');
  const [again, setAgain] = useState('');
  const [busy, setBusy] = useState(false);
  const differs = !!again && next !== again;
  async function change(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      // every other session of this person ends; this one goes on with the new token
      auth.token = (await api.changePassword(old, next)).data.accessToken;
      setOld('');
      setNext('');
      setAgain('');
      toast(L('✓ ປ່ຽນລະຫັດຜ່ານແລ້ວ'));
    } catch (x) {
      toast((x as ApiError).message, true);
    } finally {
      setBusy(false);
    }
  }
  const field = (label: string, value: string, set: (v: string) => void, complete: string, bad?: string) => (
    <label className={'field' + (bad ? ' bad' : '')}>
      <span>{label}</span>
      <input type="password" value={value} autoComplete={complete} onChange={(e) => set(e.target.value)} />
      <div className="ndslot">{bad}</div>
    </label>
  );
  return (
    <div className="page adm">
      <h1>{L('ການຢືນຢັນຕົວຕົນ')}</h1>
      <div className="cols2">
        <section className="dbcard">
          <h3>{L('ການຢືນຢັນຕົວຕົນ')}</h3>
          <p>
            {L('ຕົວຕົນ:')} <b>{me.full_name}</b>
            {seat && ` · ${seat.title}`}
            <br />
            <span className="muted">
              {me.email}
              {seat && (
                <>
                  {' '}
                  · {nm(seat.org_unit)} · <span className="mono">{seat.code}</span>
                </>
              )}
            </span>
          </p>
          <form onSubmit={change}>
            {field(L('ລະຫັດຜ່ານປັດຈຸບັນ'), old, setOld, 'current-password')}
            {field(L('ລະຫັດຜ່ານໃໝ່ (8 ຕົວຂຶ້ນໄປ ມີ A-Z, a-z ແລະ 0-9)'), next, setNext, 'new-password')}
            {field(L('ລະຫັດຜ່ານໃໝ່ ອີກຄັ້ງ'), again, setAgain, 'new-password', differs ? L('ລະຫັດຜ່ານບໍ່ກົງກັນ') : undefined)}
            <button className="btn" disabled={busy || !old || !/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d).{8,128}$/.test(next) || next !== again}>
              {L('ປ່ຽນລະຫັດຜ່ານ')}
            </button>
          </form>
        </section>
        <section className="dbcard">
          <h3>{L('ບົດບາດ ແລະ ສິດຂອງຂ້ອຍ')}</h3>
          <p>{me.role ? <span className="pill ok">{L(me.role.name)}</span> : <span className="muted">{L('ບໍ່ມີບົດບາດ')}</span>}</p>
          <PermChips permissions={me.permissions} />
          <p>
            {L('ຊັ້ນຄວາມລັບທີ່ເບິ່ງໄດ້:')}{' '}
            {CLEARANCE.slice(0, (me.role?.clearance ?? 0) + 1).map((c) => (
              <span className="pill warn" key={c} style={{ marginRight: 4 }}>
                {c}
              </span>
            ))}
          </p>
          <p className="muted" style={{ marginBottom: 0 }}>
            {L('ນອກຈາກນີ້ ຜູ້ສ້າງ, ຜູ້ຢູ່ໃນສາຍອະນຸມັດ ແລະ ພະແນກທີ່ໄດ້ຮັບ ເບິ່ງເອກະສານນັ້ນໄດ້ສະເໝີ (ABAC).')}
          </p>
        </section>
      </div>
    </div>
  );
}
