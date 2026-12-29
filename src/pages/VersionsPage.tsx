import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { api, ApiError } from '../api';
import { DocSelect, useMyDocs } from '../components/DocPicker';
import { fmt } from '../components/DocTable';
import { diffLines, htmlLines } from '../diff';
import type { VersionText } from '../types';
import { L } from '../i18n';

type Toast = (m: string, bad?: boolean) => void;

/** ເວີຊັນ ແລະ ປຽບທຽບ (prototype v2ver) */
export function VersionsPage({ id, onPick, toast }: { id: number | null; onPick: (id: number) => void; toast: Toast }) {
  const docs = useMyDocs(toast);
  const cur = id ?? docs?.[0]?.id ?? null;
  const [data, setData] = useState<{ id: number; locked: boolean; versions: VersionText[] } | null>(null);
  const [err, setErr] = useState('');
  const [code, setCode] = useState('');
  const [codeErr, setCodeErr] = useState('');
  const [pair, setPair] = useState<[number, number]>([0, 0]);

  const show = (docId: number, d: { locked: boolean; versions: VersionText[] }) => {
    setData({ id: docId, ...d });
    setPair([Math.max(0, d.versions.length - 2), Math.max(0, d.versions.length - 1)]);
  };
  useEffect(() => {
    if (!cur) return;
    let alive = true;
    setErr('');
    setData(null);
    setCode('');
    setCodeErr('');
    api
      .versions(cur)
      .then(({ data }) => alive && show(cur, data))
      .catch((e: ApiError) => alive && setErr(e.message));
    return () => {
      alive = false;
    };
  }, [cur]);

  async function unlock(e: FormEvent) {
    e.preventDefault();
    try {
      show(cur!, (await api.versions(cur!, code)).data);
    } catch (x) {
      setCodeErr((x as ApiError).status === 403 ? L('ລະຫັດບໍ່ຖືກຕ້ອງ') : (x as ApiError).message);
    }
  }

  const [a, b] = [data?.versions[pair[0]], data?.versions[pair[1]]];
  const rows = useMemo(() => (a && b && a !== b ? diffLines([a.title, ...htmlLines(a.content)], [b.title, ...htmlLines(b.content)]) : null), [a, b]);
  const pick = (which: 0 | 1, label: string) => (
    <label className="field" style={{ flex: '1 1 200px' }}>
      <span>{label}</span>
      <select value={pair[which]} onChange={(e) => setPair((p) => (which ? [p[0], Number(e.target.value)] : [Number(e.target.value), p[1]]))}>
        {data!.versions.map((v, i) => (
          <option key={v.id} value={i}>
            {v.version_label} · {fmt(v.created_at, false)} · {v.edited_by_name}
          </option>
        ))}
      </select>
    </label>
  );
  return (
    <div className="page adm">
      <h1>{L('ເວີຊັນ ແລະ ປຽບທຽບ')}</h1>
      {!docs ? (
        <div className="dempty">{L('ກຳລັງໂຫຼດ…')}</div>
      ) : !cur ? (
        <div className="dempty">{L('ບໍ່ມີເອກະສານທີ່ເບິ່ງໄດ້')}</div>
      ) : (
        <section className="dbcard">
          <div className="row">
            <DocSelect docs={docs} value={cur} onPick={onPick} />
            {!!data && data.versions.length > 1 && (
              <>
                {pick(0, L('ຕົ້ນສະບັບ'))}
                {pick(1, L('ປຽບທຽບກັບ'))}
              </>
            )}
          </div>
          {err && (
            <div className="note" style={{ marginTop: 12 }}>
              {err}
            </div>
          )}
          {!err && !data && <div className="dempty">{L('ກຳລັງໂຫຼດ…')}</div>}
          {data?.locked && (
            <form className="lockbox" style={{ margin: '20px auto' }} onSubmit={unlock}>
              <b>{L('🔑 ເອກະສານນີ້ມີລະຫັດເປີດ')}</b>
              <label className={'field' + (codeErr ? ' bad' : '')}>
                <span>{L('ລະຫັດເປີດເອກະສານ')}</span>
                <input value={code} maxLength={12} autoComplete="off" onChange={(e) => (setCode(e.target.value), setCodeErr(''))} />
                <div className="ndslot">{codeErr}</div>
              </label>
              <button className="btn" disabled={!code}>
                {L('ເປີດ')}
              </button>
            </form>
          )}
          {data && !data.locked && data.versions.length < 2 && (
            <p className="muted" style={{ marginBottom: 0 }}>
              {L('ມີເວີຊັນດຽວ ({0}) · ເວີຊັນໃໝ່ຈະເກີດຂຶ້ນ ເມື່ອເອກະສານຖືກສົ່ງກັບ ແລະ ແກ້ໄຂ', data.versions[0]?.version_label)}
            </p>
          )}
          {a && b && data!.versions.length > 1 && (
            <>
              {b.change_note && (
                <div className="note" style={{ marginTop: 12 }}>
                  <b>{b.version_label}</b> · {b.change_note}
                </div>
              )}
              {!rows ? (
                <p className="muted">{L('ເລືອກ 2 ເວີຊັນທີ່ຕ່າງກັນ')}</p>
              ) : (
                <div className="cmp" role="table" aria-label={L('ເວີຊັນ ແລະ ປຽບທຽບ')}>
                  <b role="columnheader">{a.version_label}</b>
                  <b role="columnheader">{b.version_label}</b>
                  {rows.map((r, i) => (
                    <div role="row" key={i} style={{ display: 'contents' }}>
                      <span role="cell" className={r.same ? '' : r.left !== null ? 'del' : 'gap'}>
                        {r.left || '\u00a0'}
                      </span>
                      <span role="cell" className={r.same ? '' : r.right !== null ? 'add' : 'gap'}>
                        {r.right || '\u00a0'}
                      </span>
                    </div>
                  ))}
                </div>
              )}
              {rows?.every((r) => r.same) && <p className="muted">{L('ເນື້ອໃນຄືກັນ')}</p>}
            </>
          )}
        </section>
      )}
    </div>
  );
}
