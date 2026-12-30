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
  /** documents this one refers to; only sent to its creator */
  references?: number[];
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

/** A referenced document that is not in E-Doc (ເອກະສານທີ່ບໍ່ຢູ່ໃນລະບົບ) */
export interface OutsideRef {
  name: string;
  number: string;
  /** 2026-12-30, or empty */
  date: string;
}
/** whose signature block: the author's, or that of a seat in the route */
export type SignKey = 'creator' | number;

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
  /** ids of documents this one refers to (ເອກະສານອ້າງອີງ) */
  references: number[];
  /** the printed line of each of them; this and the next two are kept in form_data */
  ref_texts: { id: number; text: string }[];
  outside_refs: OutsideRef[];
  /** signature blocks left off the page */
  signs_off: SignKey[];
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
  full_name_en: string | null;
  display_name: string | null;
  display_name_en: string | null;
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
  /** Lao */
  full_name: string;
  full_name_en: string;
  display_name?: string | null;
  display_name_en?: string | null;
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
  amount: number | null;
  currency: string | null;
  document_type: string;
  org_unit: string;
  creator: string | null;
  submitted_at: string | null;
  updated_at: string;
  age_days: number | null;
  /** when the current step must be decided */
  due_at: string | null;
  step: number | null;
  step_count: number;
  with: string[];
}

export type InboxTab = 'waiting' | 'opinions' | 'returned' | 'to_send' | 'to_ack' | 'shared' | 'upcoming' | 'decided';
export type Inbox = Record<InboxTab, DocRow[]>;
export interface Counts {
  waiting: number;
  opinions: number;
  returned: number;
  to_send: number;
  to_ack: number;
  letters: number;
  total: number;
}

export type EventKind = 'submit' | 'approve' | 'reject' | 'return' | 'step_back' | 'reassign' | 'comment' | 'opinion_ask' | 'opinion' | 'opinion_remove' | 'share' | 'send' | 'ack';
export interface DocEvent {
  id: number;
  kind: EventKind;
  version_label: string | null;
  user_id: number;
  user_name: string;
  position_title: string | null;
  target: string | null;
  text: string | null;
  /** a comment on a piece of the document: its words, and where they are */
  quote: string | null;
  anchors: NoteAnchor[] | null;
  /** sent back: the comments that have to be dealt with */
  comment_ids: number[] | null;
  /** the comment this one answers */
  reply_to: number | null;
  /** ids of the versions it is shown with in the comments; none = history only */
  on: number[];
  can_reply: boolean;
  created_at: string;
}

/** Selected text of the title or body: offset, the text, and up to 24 characters on each side */
export interface NoteAnchor {
  k: 'title' | 'body';
  s: number;
  t: string;
  pre: string;
  suf: string;
}

export interface Opinion {
  id: number;
  user_id: number;
  full_name: string | null;
  asked_by_name: string;
  /** of the document when it was asked */
  version_label: string | null;
  can_remove: boolean;
  question: string | null;
  answer: string | null;
  answered_at: string | null;
  created_at: string;
}

export interface ApprovalView extends DocumentView {
  /** the text needs the access code first */
  locked: boolean;
  /** full = you are part of it; the others were shared with, or it is open to everyone */
  access: 'full' | 'comment' | 'view';
  events: DocEvent[];
  opinions: Opinion[];
  delivery: Delivery;
  /** you decide for a seat you act for (ຮັກສາການແທນ) */
  acting: boolean;
  can: { decide: boolean; step_back: boolean; reassign: boolean; ask: boolean; answer: boolean; /** the box to write in */ comment: boolean; /** comments on selected text */ mark: boolean; share: boolean };
}

export type Decision = 'approve' | 'reject' | 'return' | 'step_back';

/** One person in the developer login list */
export interface DevUser {
  id: number;
  full_name: string;
  email: string | null;
  positions: { title: string; level: number; org_unit: UnitRef | null }[];
}

export interface Adviser {
  user_id: number;
  full_name: string;
  display_name: string | null;
  title: string | null;
  level: number | null;
  org_unit: string | null;
}

/** A card under ຕິດຕາມເອກະສານ: a document you are part of and the last thing that happened to it */
export interface FollowCard {
  document: DocumentView & { locked: boolean };
  /** ລັບ and above: no title or text on the card */
  secret: boolean;
  at: string;
  event: { kind: EventKind; user_name: string; target: string | null } | null;
  /** what is expected of you */
  todo: 'approve' | 'opinion' | 'fix' | null;
}

export interface DashboardData {
  scope: 'own' | 'unit' | 'all';
  me: Counts & { in_progress: number; drafts: number; approved: number };
  units: { id: number; name_lo: string; pending: number; approved: number; over_7: number; avg_age: number; aging: number[] }[];
  follow: FollowCard[];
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

// ---------- ການສົ່ງເອກະສານ (delivery to departments) ----------

export interface Delivery {
  recipients: { id: number; org_unit: UnitRef; sent_at: string | null; acknowledged_at: string | null; acknowledged_name: string | null; can_ack: boolean }[];
  can_choose: boolean;
  can_send: boolean;
}

// ---------- ເອກະສານເຊື່ອມໂຍງ, ເວີຊັນ ----------

export interface LinkNode {
  id: number;
  /** null: you may not open this one */
  title: string | null;
  doc_number: string | null;
  document_type: string | null;
  status: string | null;
  status_label: string | null;
  date: string | null;
  children: LinkNode[];
}
export interface VersionText {
  id: number;
  version_label: string;
  change_note: string | null;
  edited_by_name: string | null;
  created_at: string;
  /** of this version */
  title: string;
  content: string;
}

// ---------- ມອບສິດ / ຮັກສາການແທນ ----------

export interface DelegationRow {
  id: number;
  position: { id: number; code: string; title: string };
  org_unit: string;
  holder: string | null;
  to_user: { id: number; full_name: string | null };
  start_date: string;
  end_date: string;
  reason: string | null;
  document_types: { id: number; name_lo: string; name_en: string | null }[];
  state: 'on' | 'future' | 'ended';
  can_end: boolean;
}
export interface DelegationOptions {
  may: boolean;
  seats: Candidate[];
  people: { user_id: number; full_name: string; title: string; org_unit: string }[];
  document_types: { id: number; name_lo: string; name_en: string | null }[];
}
export interface DelegationInput {
  from_position_id: number;
  to_user_id: number;
  start_date: string;
  end_date: string;
  reason?: string;
  document_type_ids?: number[];
}

// ---------- ລາຍນ້ຳ, ບັນທຶກການເຂົ້າລະບົບ ----------

export interface Watermark {
  on: boolean;
  name: boolean;
  ip: boolean;
  time: boolean;
  text: boolean;
  text_value: string;
  opacity: number;
  angle: number;
  layout: 'tile' | 'center';
}
export interface WatermarkInfo {
  settings: Watermark;
  defaults: Watermark;
  viewer_ip: string;
}
export interface LoginRow {
  id: number;
  at: string;
  email: string | null;
  full_name: string | null;
  result: 'ok' | 'failed' | 'locked';
  detail: string | null;
  ip: string | null;
  user_agent: string | null;
}

// ---------- ຄົ້ນຫາ ແລະ ຈັດເກັບ ----------

export interface ArchiveDoc {
  id: number;
  title: string;
  doc_number: string | null;
  document_type: string;
  status: string;
  status_label: string;
  approved_at: string | null;
  retention_until: string | null;
}
export interface Cabinet {
  document_type_id: number;
  name_lo: string;
  name_en: string | null;
  retention_years: number | null;
  year: number;
  count: number;
}
export interface ArchiveOverview {
  expiring: ArchiveDoc[];
  cabinets: Cabinet[];
  years: number[];
}
export interface ArchiveResult {
  limit: number;
  documents: (ArchiveDoc & { snippet: string | null })[];
  letters: (LetterRow & { snippet: string | null })[];
}

// ---------- ຈົດໝາຍເຂົ້າ / ອອກ ----------

export type LetterDir = 'in' | 'out';
export type LetterAction = 'submit' | 'pass' | 'return' | 'return_source' | 'approve' | 'decide' | 'dispatch' | 'check' | 'dept_reply' | 'finish' | 'send' | 'comment';
export interface LetterRow {
  id: number;
  direction: LetterDir;
  track_no: string;
  doc_number: string | null;
  /** above your clearance: subject, text and files are left out */
  hidden: boolean;
  external_ref_no: string | null;
  party: string;
  subject: string | null;
  letter_date: string;
  received_date: string;
  urgency: string;
  secrecy_label: string;
  status: string;
  status_label: string;
  final: boolean;
  due_date: string;
  days_left: number;
  coordinator: { id: number; full_name: string | null };
  waiting_for: string | null;
  my_turn: boolean;
  updated_at: string;
}
export interface LetterPerson {
  user_id: number;
  full_name: string;
  title: string;
  level: number;
  org_unit_id: number;
  org_unit: string;
  clearance: number;
}
export interface LetterFile {
  id: number;
  file_name: string;
  mime_type: string;
  size_bytes: number;
  sha256: string;
}
export interface Letter extends LetterRow {
  body: string;
  letter_type: string;
  form: string;
  delivery: string;
  secrecy: Secrecy;
  registrar: { id: number; full_name: string | null };
  approvers: { user_id: number; name: string; done_at: string | null }[];
  targets: { org_unit_id: number; name_lo: string; name_en: string | null; checked_by: string | null; checked_at: string | null; can_check: boolean }[];
  dispatch_kind: 'exec' | 'notice' | null;
  linked: { id: number; track_no: string; direction: LetterDir; status: string; status_label: string }[];
  events: { id: number; tone: string; user_name: string; action: string; text: string | null; created_at: string }[];
  files: LetterFile[];
  actions: LetterAction[];
  can_edit: boolean;
  approver_candidates: LetterPerson[];
}
export interface LetterOptions {
  can_register: boolean;
  types: string[];
  forms: string[];
  deliveries: string[];
  urgencies: { value: string; days: number }[];
  secrecy_levels: { value: Secrecy; label: string; rank: number }[];
  org_units: UnitRef[];
  people: LetterPerson[];
}
export interface LetterInput {
  direction: LetterDir;
  external_ref_no?: string;
  party: string;
  subject: string;
  body?: string;
  letter_date: string;
  received_date: string;
  letter_type: string;
  form: string;
  delivery: string;
  urgency: string;
  secrecy: Secrecy;
  coordinator_user_id: number;
}
export interface LetterMove {
  action: LetterAction;
  note?: string;
  approver_ids?: number[];
  needs_reply?: boolean;
  coordinator_user_id?: number;
  org_unit_ids?: number[];
  kind?: 'exec' | 'notice';
  org_unit_id?: number;
}
