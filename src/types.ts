export type NavSection =
  | 'assistant'
  | 'patients'
  | 'appointments'
  | 'reminders'
  | 'insurance'
  | 'billing'
  | 'documents'
  | 'approvals';

export interface Doctor {
  id: string;
  name: string;
  department: string;
  title: string;
  availableDays: string;
  room: string;
  consultationFee: number;
  slots: string[];
  avatarUrl: string;
}

export interface PatientRecord {
  id: string;
  mrn: string;
  fullName: string;
  age: number;
  dob: string;
  phone: string;
  email: string;
  address: string;
  emergencyContact: string;
  createdAt: string;
  verificationStatus: 'Verified' | 'Pending Review';
}

export type AppointmentStatus = 'Confirmed' | 'Rescheduled' | 'Cancelled';

export interface Appointment {
  id: string;
  patientName: string;
  patientId?: string;
  department: string;
  doctorId: string;
  doctorName: string;
  date: string; // YYYY-MM-DD
  time: string; // e.g., 09:30 AM
  reason: string;
  status: AppointmentStatus;
  notes?: string;
  updatedAt: string;
}

export type ReminderChannel = 'SMS' | 'Email' | 'Phone Script';
export type ReminderDeliveryStatus =
  | 'Draft — Not Sent'
  | 'Queued for Approved Delivery';

export interface ReminderDraft {
  id: string;
  appointmentId: string;
  patientName: string;
  doctorName: string;
  department: string;
  date: string;
  time: string;
  channel: ReminderChannel;
  subject: string;
  message: string;
  prepChecklist: string[];
  deliveryStatus: ReminderDeliveryStatus;
  createdAt: string;
}

export interface InsuranceRecord {
  id: string;
  patientName: string;
  patientId?: string;
  providerName: string;
  policyNumber: string;
  groupNumber: string;
  subscriberName: string;
  relationship: string;
  effectiveDate: string;
  copayEstimate: string;
  status: 'Complete' | 'Missing Details' | 'Pending Staff Review';
  missingFields: string[];
  updatedAt: string;
}

export type InvoiceStatus = 'Paid' | 'Balance Due' | 'Overdue' | 'Dispute Review';

export interface InvoiceLineItem {
  code: string;
  description: string;
  amount: number;
}

export interface BillingInvoice {
  id: string;
  invoiceNumber: string;
  patientName: string;
  serviceDate: string;
  dueDate: string;
  description: string;
  amount: number;
  insuranceCovered: number;
  patientPaid: number;
  balanceDue: number;
  status: InvoiceStatus;
  lineItems: InvoiceLineItem[];
  notes?: string;
}

export interface ExtractedField {
  label: string;
  value: string;
  confidence: 'high' | 'medium' | 'low';
}

export type AdminDocumentType =
  | 'registration_form'
  | 'insurance_card'
  | 'billing_invoice'
  | 'other_admin';

export interface AdminDocumentRecord {
  id: string;
  fileName: string;
  documentType: AdminDocumentType;
  documentTitle: string;
  summary: string;
  extractedFields: ExtractedField[];
  missingOrIncomplete: string[];
  verificationNotes: string;
  status: 'Pending Human Verification' | 'Verified & Saved' | 'Flagged Incomplete';
  reviewerNote?: string;
  uploadedAt: string;
  linkedPatientName?: string;
}

export interface EscalationTicket {
  id: string;
  category: 'Insurance' | 'Billing Dispute' | 'Record Verification' | 'General Admin';
  priority: 'Standard' | 'High';
  patientName: string;
  subject: string;
  details: string;
  status: 'Open — Awaiting Staff Review' | 'Resolved';
  resolutionNote?: string;
  createdAt: string;
}

export interface ActivityLogEntry {
  id: string;
  timestamp: string;
  category:
    | 'Patient'
    | 'Appointment'
    | 'Reminder'
    | 'Insurance'
    | 'Billing'
    | 'Document'
    | 'Escalation';
  action: string;
  detail: string;
}

export type ProposedActionType =
  | 'none'
  | 'register_patient'
  | 'book_appointment'
  | 'reschedule_appointment'
  | 'cancel_appointment'
  | 'draft_reminder'
  | 'save_insurance'
  | 'create_escalation';

export interface ProposedAction {
  type: ProposedActionType;
  title: string;
  summary: string;
  patientName?: string;
  age?: string;
  phone?: string;
  email?: string;
  dob?: string;
  address?: string;
  emergencyContact?: string;
  appointmentId?: string;
  department?: string;
  doctorName?: string;
  date?: string;
  time?: string;
  reason?: string;
  channel?: string;
  insuranceProvider?: string;
  policyNumber?: string;
  groupNumber?: string;
  subscriberName?: string;
  escalationCategory?: string;
  escalationPriority?: string;
  notes?: string;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  timestamp: string;
  intent?: string;
  stepSummary?: string;
  missingFields?: string[];
  quickReplies?: string[];
  requiresConfirmation?: boolean;
  proposedAction?: ProposedAction;
  actionState?: 'pending' | 'confirmed' | 'cancelled';
  actionOutcomeNote?: string;
}

export interface ClinicWorkspaceState {
  patients: PatientRecord[];
  appointments: Appointment[];
  reminders: ReminderDraft[];
  insurance: InsuranceRecord[];
  invoices: BillingInvoice[];
  documents: AdminDocumentRecord[];
  escalations: EscalationTicket[];
  activityLog: ActivityLogEntry[];
  chatMessages: ChatMessage[];
}
