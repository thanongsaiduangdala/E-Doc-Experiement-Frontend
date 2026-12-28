import { useEffect, useState } from 'react';
import { api, ApiError } from '../api';
import { forgetWatermark, WatermarkLayer } from '../components/Watermark';
import type { Watermark, WatermarkInfo } from '../types';
import { L } from '../i18n';

/** ລາຍນ້ຳ (Watermark) */
export function WatermarkPage({ name, can, toast }: { name: string; can: (p: string) => boolean; toast: (m: string, bad?: boolean) => void }) {
  const [info, setInfo] = useState<WatermarkInfo | null>(null);
  const [w, setW] = useState<Watermark | null>(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    api
      .watermark()
      .then(({ data }) => (setInfo(data), setW(data.settings)))
      .catch((e: ApiError) => toast(e.message, true));
  }, [toast]);
  const edit = can('system:update');
  if (!info || !w)
    return (
      <div className="page adm">
        <h1>{L('ລາຍນ້ຳ (Watermark)')}</h1>
        <div className="dempty">{L('ກຳລັງໂຫຼດ…')}</div>
      </div>
    );
  const set = <K extends keyof Watermark>(k: K, v: Watermark[K]) => setW({ ...w, [k]: v });
  const changed = (Object.keys(w) as (keyof Watermark)[]).some((k) => w[k] !== info.settings[k]);
  const check = (k: 'on' | 'name' | 'ip' | 'time' | 'text', label: string) => (
    <label className="rpck">
      <input type="checkbox" checked={w[k]} onChange={(e) => set(k, e.target.checked)} />
      <span>{k === 'on' ? <b>{label}</b> : label}</span>
    </label>
  );
  async function save() {
    setBusy(true);
    try {
      const { data, message } = await api.setWatermark({ ...w!, text_value: w!.text_value.trim() });
      setInfo(data);
      setW(data.settings);
      forgetWatermark();
      toast('✓ ' + message);
    } catch (e) {
      toast((e as ApiError).message, true);
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="page adm">
      <h1>{L('ລາຍນ້ຳ (Watermark)')}</h1>
      <section className="dbcard">
        <fieldset className="wmgrid" disabled={!edit || busy}>
          <div>
            <h3>{L('1. ອົງປະກອບລາຍນ້ຳ')}</h3>
            {check('on', L('ເປີດລາຍນ້ຳ (Master)'))}
            {check('name', L('ຊື່ຜູ້ເບິ່ງເອກະສານ (User Name)'))}
            {check('ip', L('ໝາຍເລກ IP Address'))}
            {check('time', L('ວັນທີ-ເວລາ (Real-time Timestamp)'))}
            {check('text', L('ຂໍ້ຄວາມຄວາມລັບ'))}
            <label className="field" style={{ marginTop: 8 }}>
              <span>{L('ຂໍ້ຄວາມ')}</span>
              <input value={w.text_value} maxLength={60} onChange={(e) => set('text_value', e.target.value)} />
            </label>
          </div>
          <div>
            <h3>{L('2. ຮູບແບບການສະແດງຜົນ')}</h3>
            <label className="field">
              <span>
                {L('ຄວາມໂປ່ງໃສ (Opacity):')} <b>{w.opacity}%</b>
              </span>
              <input type="range" min={5} max={80} value={w.opacity} onChange={(e) => set('opacity', Number(e.target.value))} />
            </label>
            <label className="field" style={{ marginTop: 8 }}>
              <span>
                {L('ມຸມອຽງ (Rotation):')} <b>{w.angle}°</b>
              </span>
              <input type="range" min={-90} max={90} value={w.angle} onChange={(e) => set('angle', Number(e.target.value))} />
            </label>
            <div className="field" style={{ marginTop: 8 }}>
              <span>{L('ຕຳແໜ່ງການຈັດວາງ (Pattern Layout)')}</span>
              {(
                [
                  ['tile', L('ກະຈາຍທົ່ວໜ້າ (Tiled Repeat)')],
                  ['center', L('ຢູ່ເຄິ່ງກາງໜ້າ (Single Center)')],
                ] as const
              ).map(([v, t]) => (
                <label className="rpck" key={v}>
                  <input type="radio" name="wm-layout" checked={w.layout === v} onChange={() => set('layout', v)} />
                  <span>{t}</span>
                </label>
              ))}
            </div>
          </div>
        </fieldset>
        <div className="wmprev">
          <p>{L('ຕົວຢ່າງເອກະສານ')}</p>
          <p>{L('ລາຍນ້ຳນີ້ສະແດງເທິງທຸກເອກະສານທີ່ເປີດເບິ່ງ ໂດຍໃຊ້ຊື່ ແລະ IP ຂອງຜູ້ທີ່ກຳລັງເບິ່ງ.')}</p>
          <WatermarkLayer w={w} viewer={name} ip={info.viewer_ip} />
        </div>
        {edit && (
          <div className="formft">
            <button type="button" className="btn sec" disabled={busy} onClick={() => setW(info.defaults)}>
              {L('ຄືນຄ່າເລີ່ມຕົ້ນ')}
            </button>
            <button type="button" className="btn" disabled={busy || !changed} onClick={save}>
              {L('💾 ບັນທຶກ')}
            </button>
          </div>
        )}
      </section>
    </div>
  );
}
