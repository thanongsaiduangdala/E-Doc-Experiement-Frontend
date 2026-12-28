import type { ReactNode } from 'react';
import { L } from '../i18n';
import { fmt } from './DocTable';

export interface VersionItem {
  id: number;
  version_label: string;
  created_at: string;
}

/**
 * The bar above a document (prototype verBar): which version is shown, with buttons on the right.
 * Give `children` more buttons for tools that work on versions, such as comparing.
 */
export function VersionBar({ versions, currentId, shownId, onShow, children }: { /** newest first */ versions: VersionItem[]; currentId: number; shownId: number; onShow: (id: number) => void; children?: ReactNode }) {
  const label = (v: VersionItem) => `${v.version_label} · ${fmt(v.created_at, false)}`;
  const shown = versions.find((v) => v.id === shownId);
  return (
    <div className="verb">
      <b id="verb-l">{L('ເວີຊັນ')}</b>
      {versions.length > 1 ? (
        <select value={shownId} onChange={(e) => onShow(Number(e.target.value))} aria-labelledby="verb-l">
          {versions.map((v) => (
            <option key={v.id} value={v.id}>
              {label(v)}
            </option>
          ))}
        </select>
      ) : (
        shown && <span className="verb1">{label(shown)}</span>
      )}
      {shownId !== currentId && <span className="pill warn">{L('ເວີຊັນເກົ່າ')}</span>}
      <span className="verba">{children}</span>
    </div>
  );
}
