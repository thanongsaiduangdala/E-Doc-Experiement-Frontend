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

export type Secrecy = 'public' | 'internal' | 'confidential' | 'strictly_secret';

export interface SharePerson {
  user_id: number;
  full_name: string;
  display_name: string | null;
  title: string | null;
  level: number | null;
  org_unit: string | null;
}
/** A person the document is shared with */
export type Share = SharePerson & { permission: 'view' | 'comment' };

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
  secrecy_levels: { value: Secrecy; label: string; rank: number; needs_access_code: boolean }[];
  doc_levels: { value: number; label: string }[];
  currencies: string[];
  folders: Folder[];
  approver_candidates: Candidate[];
  share_candidates: SharePerson[];
  merge_fields: string[];
}

export interface Preview {
  /** Default approval chain of the form for this author: one list of seats per step */
  suggested_route: number[][];
  route_skipped: string[];
  has_default_chain: boolean;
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
  acted_by: string | null;
  acted_at: string | null;
  comment: string | null;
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
  /** everyone it is shared with; empty for people who are only shared with */
  shares?: Share[];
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
  folder_id: number | null;
  content: string;
  /** each inner array = one step; several seats = they sign at the same time */
  route: number[][];
  shares: Share[];
  /** page settings from the ຮູບແບບໜ້າ tab, kept in form_data.layout */
  layout: { font: 'phet' | 'sans' | 'serif' | 'tnr' | 'phtn'; lh: number };
}

// ---------- users, roles and permissions (edoc-api: user-ref, role, permission, position) ----------

/** GET /auth/me: the signed-in person with the permissions of their role */
export type Me = AdminUser & { permissions: string[] };

export interface AdminUser {
  id: number;
  employee_code: string | null;
  full_name: string;
  display_name: string | null;
  email: string | null;
  phone: string | null;
  status: 'active' | 'inactive' | 'locked';
  /** the person's own role; null = the role comes from their position */
  role_id: number | null;
  /** the role in effect */
  role: { id: number; code: string; name: string; clearance: number; mfa_required: boolean } | null;
  role_from: 'user' | 'position' | null;
  positions: {
    user_position_id: number;
    position_id: number;
    code: string;
    title: string;
    level: number;
    org_unit: UnitRef | null;
    start_date: string;
    is_primary: boolean;
    is_acting: boolean;
  }[];
}

export interface UserInput {
  full_name: string;
  display_name?: string | null;
  email: string;
  phone?: string | null;
  employee_code?: string | null;
}

export interface OrgUnitRow extends UnitRef {
  is_active: boolean;
}

export interface PositionRow {
  id: number;
  code: string;
  title: string;
  level: number;
  is_active: boolean;
  org_unit_id: number;
  role: { id: number; code: string; name: string } | null;
  holders: { user_id: number; full_name: string | null }[];
}

export interface Role {
  id: number;
  code: string;
  name: string;
  description: string | null;
  clearance: number;
  mfa_required: boolean;
  is_system: boolean;
  permissions: string[];
  user_count: number;
  position_count: number;
}

export type RoleInput = Pick<Role, 'name' | 'clearance' | 'mfa_required' | 'permissions'> & { description: string };

export interface PermissionRow {
  id: number;
  key: string;
  module: string;
  action: string;
  module_name_lo: string;
  module_name_en: string;
  action_name_lo: string;
  action_name_en: string;
  is_system: boolean;
}

// ---------- approvals and dashboard (edoc-api: approval, dashboard) ----------

export interface DocRow {
  id: number;
  doc_number: string | null;
  title: string;
  status: string;
  status_label: string;
  secrecy_label: string;
  is_urgent: boolean;
  document_type: string;
  org_unit: string;
  creator: string | null;
  submitted_at: string | null;
  updated_at: string;
  age_days: number | null;
  step: number | null;
  step_count: number;
  with: string[];
}

export type InboxTab = 'waiting' | 'opinions' | 'returned' | 'shared' | 'upcoming' | 'decided';
export type Inbox = Record<InboxTab, DocRow[]>;
export interface Counts {
  waiting: number;
  opinions: number;
  returned: number;
  total: number;
}

export type EventKind = 'submit' | 'approve' | 'reject' | 'return' | 'step_back' | 'reassign' | 'comment' | 'opinion_ask' | 'opinion' | 'share';
export interface DocEvent {
  id: number;
  kind: EventKind;
  version_label: string | null;
  user_id: number;
  user_name: string;
  position_title: string | null;
  target: string | null;
  text: string | null;
  created_at: string;
}

export interface Opinion {
  id: number;
  user_id: number;
  full_name: string | null;
  asked_by_name: string;
  question: string | null;
  answer: string | null;
  answered_at: string | null;
  created_at: string;
}

export interface ApprovalView extends DocumentView {
  /** the text needs the access code first */
  locked: boolean;
  events: DocEvent[];
  opinions: Opinion[];
  can: { decide: boolean; step_back: boolean; reassign: boolean; ask: boolean; answer: boolean; comment: boolean; share: boolean };
}

export type Decision = 'approve' | 'reject' | 'return' | 'step_back';

export interface Adviser {
  user_id: number;
  full_name: string;
  display_name: string | null;
  title: string | null;
  org_unit: string | null;
}

export interface DashboardData {
  scope: 'own' | 'unit' | 'all';
  me: Counts & { in_progress: number; drafts: number; approved: number };
  units: { id: number; name_lo: string; pending: number; approved: number; over_7: number; avg_age: number; aging: number[] }[];
  recent: { id: number; kind: EventKind; user_name: string; target: string | null; created_at: string; document_id: number; title: string; doc_number: string | null }[];
}

// ---------- ແບບຟອມ & ສາຍອະນຸມັດ ----------

export type FormAccessMode = 'all' | 'dept' | 'self';

/** One step of a form's default chain: the head of the creator's own unit, or named seats (several = a group, any one approves) */
export interface ChainStep {
  own_level?: number | null;
  position_ids?: number[];
}

export interface ChainStepView {
  own_level: number | null;
  label: string | null;
  positions: { id: number; code: string | null; title: string | null; level: number | null; org_unit: string | null; is_active: boolean }[];
}

export interface FormRow {
  id: number;
  code: string;
  name_lo: string;
  name_en: string | null;
  category: string | null;
  retention_years: number | null;
  is_active: boolean;
  access: { mode: FormAccessMode; org_unit_ids: number[]; user_ids: number[] };
  chain: ChainStepView[];
  template: { id: number; version: number; body: string } | null;
  version_count: number;
  document_count: number;
  rule_count: number;
}

export interface FormInput {
  name_lo: string;
  retention_years: number;
  is_active: boolean;
  body: string;
  chain: ChainStep[];
  access: { mode: FormAccessMode; org_unit_ids: number[] };
}
