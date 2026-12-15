export type Role = 'admin' | 'cuidador' | 'visualizador';
export type MemberColor = 'green' | 'lavender' | 'coral' | 'gold' | 'sky';
export type TaskCategory = 'medicacion' | 'comida' | 'actividad' | 'cita' | 'higiene';
export type ShiftKind = 'turno' | 'medicacion' | 'paseo' | 'cita' | 'comida';
export type ExpenseCategory = 'medicamentos' | 'alimentacion' | 'consultas' | 'transporte';
export type DependentStatus = 'bien' | 'en_camino' | 'atencion' | 'descansando';

export interface Family {
  id: string;
  name: string;
  invite_code: string;
}

export interface Member {
  id: string;
  family_id: string;
  user_id: string;
  name: string;
  relation: string;
  role: Role;
  color: MemberColor;
  phone: string;
  last_read_at: string;
}

export interface EmergencyContact {
  name: string;
  phone: string;
  relation: string;
}

export interface Dependent {
  id: string;
  name: string;
  age: number | null;
  photo: string | null;
  status: DependentStatus;
  location: string;
  status_at: string;
  allergies: string;
  medications: string;
  medical_notes: string;
  contacts: EmergencyContact[];
}

export interface Task {
  id: string;
  date: string | null;
  time: string;
  category: TaskCategory;
  title: string;
  detail: string;
  for_name: string;
  place: string;
  assignee_id: string | null;
  done_by: string | null;
  done_at: string | null;
}

export interface DayNote {
  text: string;
  member_id: string | null;
  updated_at: string;
}

export interface Shift {
  id: string;
  date: string;
  start: string;
  end: string;
  title: string;
  kind: ShiftKind;
  note: string;
  for_name: string;
  caregiver_id: string | null;
}

/** Author of the app's automatic chat notices, such as a medication left unmarked. */
export const SYSTEM_MEMBER = 'sistema';

export interface Message {
  id: string;
  member_id: string;
  text: string;
  urgent: number;
  reactions: Record<string, string[]>;
  created_at: string;
}

export interface Expense {
  id: string;
  member_id: string;
  amount_cents: number;
  category: ExpenseCategory;
  concept: string;
  place: string;
  date: string;
  receipt_key: string | null;
  created_at: string;
}

export interface FamilyPayload {
  family: Family | null;
  me?: Member;
  members?: Member[];
  dependents?: Dependent[];
  unread?: number;
}
