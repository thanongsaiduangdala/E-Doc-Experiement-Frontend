// Shapes returned by the E-Doc API (edoc-api/src/modules/document/document.service.ts)

export interface ApiEnvelope<T> {
  success: boolean;
  message: string;
  data: T;
  statusCode: number;
}

export interface UnitRef {
  id: number;
  code: string;
  name_lo: string;
  name_en: string | null;
  kind?: string;
}

export interface Holder {
  user_id: number;
  full_name: string | null;
  display_name: string | null;
  is_acting: boolean;
}

export interface TemplateField {
  key: string;
  label: string;
  kind: 'merge' | 'input';
}

export interface DocType {
  id: number;
  code: string;
  name_lo: string;
  name_en: string | null;
  secrecy: Secrecy;
  amount_mode: 'yes' | 'no' | 'sometimes';
  requires_approval: boolean;
  sla_days: number;
  number_format: string;
  template: { id: number; version: number; body: string; fields: TemplateField[] } | null;
}

export type Secrecy = 'public' | 'internal' | 'confidential' | 'strictly_secret' | 'board_only';

export interface SeatOption {
  id: number;
  code: string;
  title: string;
  level: number;
  is_primary: boolean;
  is_acting: boolean;
  org_unit: UnitRef;
  can_pick_unit: boolean;
}

export interface Candidate {
  position_id: number;
  code: string;
  title: string;
  level: number;
  level_label: string | null;
  is_c_level: boolean;
  org_unit: UnitRef;
  holders: Holder[];
  vacant: boolean;
}

export interface Folder {
  id: number;
  parent_id: number | null;
  name_lo: string;
  name_en: string | null;
  shared: boolean;
}

export interface CreateOptions {
  author: {
    id: number;
    full_name: string;
    display_name: string | null;
    role_code: string | null;
    clearance: number;
    default_position_id: number | null;
  };
  positions: SeatOption[];
  org_units: UnitRef[];
  document_types: DocType[];
  secrecy_levels: { value: Secrecy; label: string; rank: number; needs_access_code: boolean; allowed: boolean }[];
  doc_levels: { value: number; label: string }[];
  currencies: string[];
  folders: Folder[];
  approver_candidates: Candidate[];
  merge_fields: string[];
}

export interface Preview {
  doc_number_preview: string;
  doc_number_note: string;
  merge_values: Record<string, string>;
  body: string;
}

export interface RouteSeat {
  step_id: number;
  position_id: number;
  code: string;
  title: string;
  level: number;
  org_unit: UnitRef;
  status: string;
  holders: Holder[];
}

export interface DocumentView {
  id: number;
  doc_number: string | null;
  title: string;
  status: string;
  status_label: string;
  secrecy: Secrecy;
  secrecy_label: string;
  has_access_code: boolean;
  doc_level: number;
  is_urgent: boolean;
  amount: number | null;
  currency: string | null;
  form_data: Record<string, unknown> | null;
  document_type: { id: number; code: string; name_lo: string; name_en: string | null } | null;
  org_unit: UnitRef | null;
  created_position: { id: number; code: string; title: string; level: number } | null;
  creator: { id: number; full_name?: string; display_name?: string | null };
  folder: { id: number; name_lo: string } | null;
  current_version: {
    id: number;
    version_no: number;
    version_label: string;
    change_note: string | null;
    created_at: string;
    content?: string;
  } | null;
  route?: { step_order: number; mode: string; seats: RouteSeat[] }[];
  versions?: { id: number; version_label: string; change_note: string | null; created_at: string }[];
  submitted_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface Paginated<T> {
  items: T[];
  pagination: { page: number; limit: number; total: number; totalPages: number };
}

/** What the create wizard edits (prototype: ui.nd) */
export interface Draft {
  id?: number;
  document_type_id: number;
  position_id: number | null;
  org_unit_id: number | null;
  title: string;
  secrecy: Secrecy;
  access_code: string;
  doc_level: number;
  is_urgent: boolean;
  amount: string;
  currency: string;
  folder_id: number | null;
  content: string;
  /** each inner array = one step; several seats = they sign at the same time */
  route: number[][];
  /** page settings from the ຮູບແບບໜ້າ tab, kept in form_data.layout */
  layout: { font: 'phet' | 'sans' | 'serif' | 'tnr' | 'phtn'; lh: number };
}
