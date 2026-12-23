import { useEffect, useState } from 'react';
import {
  Bell,
  CalendarClock,
  ClipboardCheck,
  FileText,
  Menu,
  MessageSquare,
  Receipt,
  RotateCcw,
  Shield,
  Users,
  X,
} from 'lucide-react';
import type {
  ActivityLogEntry,
  AdminDocumentRecord,
  Appointment,
  ChatMessage,
  ClinicWorkspaceState,
  ExtractedField,
  NavSection,
  ProposedAction,
  ReminderChannel,
  ReminderDraft,
} from './types';
import {
  DOCTORS,
  HOSPITAL_INFO,
  createInitialChatMessage,
  createSeedState,
} from './data/seed';
import {
  computeInsuranceCompleteness,
  findSlotConflict,
  generateId,
  generateMrn,
  normalizeSlotTime,
  validatePatientInput,
} from './lib/validation';
import { AssistantView } from './components/AssistantView';
import { PatientsView } from './components/PatientsView';
import { AppointmentsView } from './components/AppointmentsView';
import { RemindersView } from './components/RemindersView';
import { InsuranceView } from './components/InsuranceView';
import { BillingView } from './components/BillingView';
import { DocumentsView } from './components/DocumentsView';
import { ApprovalsView } from './components/ApprovalsView';

const STORAGE_KEY = 'mediadmin_ai_workspace_v1';

const NAV_ITEMS: Array<{
  id: NavSection;
  label: string;
  icon: typeof MessageSquare;
}> = [
  { id: 'assistant', label: 'Assistant Desk', icon: MessageSquare },
  { id: 'patients', label: 'Patients', icon: Users },
  { id: 'appointments', label: 'Appointments', icon: CalendarClock },
  { id: 'reminders', label: 'Reminders', icon: Bell },
  { id: 'insurance', label: 'Insurance', icon: Shield },
  { id: 'billing', label: 'Billing', icon: Receipt },
  { id: 'documents', label: 'Documents', icon: FileText },
  { id: 'approvals', label: 'Review Queue', icon: ClipboardCheck },
];

const SECTION_LABELS: Record<NavSection, string> = {
  assistant: 'Assistant Desk',
  patients: 'Patients',
  appointments: 'Appointments',
  reminders: 'Reminders',
  insurance: 'Insurance',
  billing: 'Billing',
  documents: 'Documents',
  approvals: 'Review Queue',
};

function loadInitialState(): ClinicWorkspaceState {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return createSeedState();
    const parsed = JSON.parse(raw) as ClinicWorkspaceState;
    if (!parsed || !Array.isArray(parsed.patients) || !Array.isArray(parsed.appointments)) {
      return createSeedState();
    }
    return parsed;
  } catch {
    return createSeedState();
  }
}

export default function App() {
  const [workspace, setWorkspace] = useState<ClinicWorkspaceState>(loadInitialState);
  const [activeSection, setActiveSection] = useState<NavSection>('assistant');
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [prefillBookingPatient, setPrefillBookingPatient] = useState<string | null>(null);
  const [preselectedReminderApt, setPreselectedReminderApt] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(workspace));
    } catch {
      // Storage quota exceeded or unavailable; keep in-memory state working
    }
  }, [workspace]);

  function notify(message: string) {
    setToast(message);
    window.setTimeout(() => {
      setToast((prev) => (prev === message ? null : prev));
    }, 3800);
  }

  function makeLog(
    category: ActivityLogEntry['category'],
    action: string,
    detail: string,
  ): ActivityLogEntry {
    return {
      id: generateId('ACT'),
      timestamp: new Date().toISOString(),
      category,
      action,
      detail,
    };
  }

  const pendingReviewCount =
    workspace.documents.filter((d) => d.status === 'Pending Human Verification').length +
    workspace.escalations.filter((e) => e.status === 'Open — Awaiting Staff Review').length;

  // --- Patient Handlers ---
  function handleRegisterPatient(data: {
    fullName: string;
    age: number;
    dob: string;
    phone: string;
    email: string;
    address: string;
    emergencyContact: string;
  }) {
    setWorkspace((prev) => {
      const mrn = generateMrn(prev.patients.length);
      const newPatient = {
        id: generateId('pat'),
        mrn,
        ...data,
        createdAt: new Date().toISOString().slice(0, 10),
        verificationStatus: 'Verified' as const,
      };
      return {
        ...prev,
        patients: [newPatient, ...prev.patients],
        activityLog: [
          makeLog('Patient', 'Patient registered', `${data.fullName} assigned ${mrn}.`),
          ...prev.activityLog,
        ],
      };
    });
    notify(`Registered ${data.fullName}.`);
  }

  // --- Appointment Handlers ---
  function handleBookAppointment(data: {
    patientName: string;
    doctorId: string;
    date: string;
    time: string;
    reason: string;
  }): { ok: boolean; error?: string } {
    const doctor = DOCTORS.find((d) => d.id === data.doctorId) ?? DOCTORS[0];
    const normTime = normalizeSlotTime(data.time);
    const conflict = findSlotConflict(workspace.appointments, {
      doctorId: doctor.id,
      date: data.date,
      time: normTime,
    });
    if (conflict) {
      return {
        ok: false,
        error: `${doctor.name} is already booked on ${data.date} at ${normTime} (${conflict.patientName}).`,
      };
    }

    const aptId = generateId('APT');
    setWorkspace((prev) => {
      const matchedPatient = prev.patients.find(
        (p) => p.fullName.toLowerCase() === data.patientName.toLowerCase(),
      );
      const newApt: Appointment = {
        id: aptId,
        patientId: matchedPatient?.id,
        patientName: data.patientName,
        department: doctor.department,
        doctorId: doctor.id,
        doctorName: doctor.name,
        date: data.date,
        time: normTime,
        reason: data.reason,
        status: 'Confirmed',
        updatedAt: new Date().toISOString(),
      };
      return {
        ...prev,
        appointments: [newApt, ...prev.appointments],
        activityLog: [
          makeLog(
            'Appointment',
            'Appointment booked',
            `${aptId}: ${data.patientName} with ${doctor.name} on ${data.date} at ${normTime}.`,
          ),
          ...prev.activityLog,
        ],
      };
    });
    notify(`Appointment ${aptId} confirmed.`);
    return { ok: true };
  }

  function handleRescheduleAppointment(
    appointmentId: string,
    newDate: string,
    newTime: string,
  ): { ok: boolean; error?: string } {
    const target = workspace.appointments.find((a) => a.id === appointmentId);
    if (!target) return { ok: false, error: 'Appointment not found.' };

    const normTime = normalizeSlotTime(newTime);
    const conflict = findSlotConflict(workspace.appointments, {
      doctorId: target.doctorId,
      date: newDate,
      time: normTime,
      excludeAppointmentId: target.id,
    });
    if (conflict) {
      return {
        ok: false,
        error: `${target.doctorName} already has a booking on ${newDate} at ${normTime}.`,
      };
    }

    setWorkspace((prev) => ({
      ...prev,
      appointments: prev.appointments.map((apt) =>
        apt.id === appointmentId
          ? {
              ...apt,
              date: newDate,
              time: normTime,
              status: 'Rescheduled',
              updatedAt: new Date().toISOString(),
            }
          : apt,
      ),
      activityLog: [
        makeLog(
          'Appointment',
          'Appointment rescheduled',
          `${appointmentId} moved to ${newDate} at ${normTime}.`,
        ),
        ...prev.activityLog,
      ],
    }));
    notify(`Appointment ${appointmentId} rescheduled.`);
    return { ok: true };
  }

  function handleCancelAppointment(appointmentId: string, reason: string) {
    setWorkspace((prev) => ({
      ...prev,
      appointments: prev.appointments.map((apt) =>
        apt.id === appointmentId
          ? {
              ...apt,
              status: 'Cancelled',
              notes: reason,
              updatedAt: new Date().toISOString(),
            }
          : apt,
      ),
      activityLog: [
        makeLog('Appointment', 'Appointment cancelled', `${appointmentId} cancelled (${reason}).`),
        ...prev.activityLog,
      ],
    }));
    notify(`Appointment ${appointmentId} cancelled.`);
  }

  // --- Reminder Handlers ---
  function handleSaveReminderDraft(
    draft: Omit<ReminderDraft, 'id' | 'createdAt' | 'deliveryStatus'>,
  ) {
    const newDraft: ReminderDraft = {
      ...draft,
      id: generateId('REM'),
      deliveryStatus: 'Draft — Not Sent',
      createdAt: new Date().toISOString(),
    };
    setWorkspace((prev) => ({
      ...prev,
      reminders: [newDraft, ...prev.reminders],
      activityLog: [
        makeLog(
          'Reminder',
          'Reminder draft prepared',
          `${newDraft.channel} draft created for ${draft.patientName} (${draft.appointmentId}). Not sent.`,
        ),
        ...prev.activityLog,
      ],
    }));
    notify('Reminder draft saved (not sent).');
  }

  function handleQueueReminder(reminderId: string) {
    setWorkspace((prev) => ({
      ...prev,
      reminders: prev.reminders.map((r) =>
        r.id === reminderId
          ? { ...r, deliveryStatus: 'Queued for Approved Delivery' }
          : r,
      ),
      activityLog: [
        makeLog(
          'Reminder',
          'Reminder queued for delivery',
          `${reminderId} placed in queue awaiting approved notification gateway confirmation.`,
        ),
        ...prev.activityLog,
      ],
    }));
    notify('Queued for approved delivery system.');
  }

  // --- Insurance Handlers ---
  function handleSaveInsurance(data: {
    id?: string;
    patientName: string;
    providerName: string;
    policyNumber: string;
    groupNumber: string;
    subscriberName: string;
    relationship: string;
    effectiveDate: string;
    copayEstimate: string;
  }) {
    const completeness = computeInsuranceCompleteness(data);
    setWorkspace((prev) => {
      const matchedPatient = prev.patients.find(
        (p) => p.fullName.toLowerCase() === data.patientName.toLowerCase(),
      );
      if (data.id) {
        return {
          ...prev,
          insurance: prev.insurance.map((rec) =>
            rec.id === data.id
              ? {
                  ...rec,
                  ...data,
                  patientId: matchedPatient?.id ?? rec.patientId,
                  status: completeness.status,
                  missingFields: completeness.missingFields,
                  updatedAt: new Date().toISOString(),
                }
              : rec,
          ),
          activityLog: [
            makeLog(
              'Insurance',
              'Insurance record updated',
              `${data.patientName} — ${data.providerName || 'Pending provider'} (${completeness.status}).`,
            ),
            ...prev.activityLog,
          ],
        };
      }
      const newRecord = {
        id: generateId('INS'),
        patientId: matchedPatient?.id,
        patientName: data.patientName,
        providerName: data.providerName,
        policyNumber: data.policyNumber,
        groupNumber: data.groupNumber,
        subscriberName: data.subscriberName,
        relationship: data.relationship,
        effectiveDate: data.effectiveDate,
        copayEstimate: data.copayEstimate,
        status: completeness.status,
        missingFields: completeness.missingFields,
        updatedAt: new Date().toISOString(),
      };
      return {
        ...prev,
        insurance: [newRecord, ...prev.insurance],
        activityLog: [
          makeLog(
            'Insurance',
            'Insurance information collected',
            `${data.patientName} — ${data.providerName || 'Pending provider'} (${completeness.status}).`,
          ),
          ...prev.activityLog,
        ],
      };
    });
    notify(`Saved insurance record for ${data.patientName}.`);
  }

  // --- Escalation & Billing Handlers ---
  function handleCreateEscalation(data: {
    category: 'Insurance' | 'Billing Dispute' | 'Record Verification' | 'General Admin';
    priority: 'Standard' | 'High';
    patientName: string;
    subject: string;
    details: string;
  }) {
    const ticketId = generateId('ESC');
    setWorkspace((prev) => ({
      ...prev,
      escalations: [
        {
          id: ticketId,
          ...data,
          status: 'Open — Awaiting Staff Review',
          createdAt: new Date().toISOString(),
        },
        ...prev.escalations,
      ],
      activityLog: [
        makeLog('Escalation', 'Submitted for staff review', `${ticketId}: ${data.subject}`),
        ...prev.activityLog,
      ],
    }));
    notify(`Escalated to staff review (${ticketId}).`);
  }

  function handleRecordPayment(invoiceId: string, amount: number) {
    setWorkspace((prev) => ({
      ...prev,
      invoices: prev.invoices.map((inv) => {
        if (inv.id !== invoiceId) return inv;
        const paid = Math.max(0, Math.min(amount, inv.balanceDue));
        const newBalance = Math.max(0, Number((inv.balanceDue - paid).toFixed(2)));
        return {
          ...inv,
          patientPaid: Number((inv.patientPaid + paid).toFixed(2)),
          balanceDue: newBalance,
          status: newBalance === 0 ? 'Paid' : inv.status,
        };
      }),
      activityLog: [
        makeLog(
          'Billing',
          'Authorized payment recorded',
          `Recorded $${amount.toFixed(2)} for invoice ${invoiceId}.`,
        ),
        ...prev.activityLog,
      ],
    }));
    notify('Payment entry confirmed.');
  }

  function handleDisputeInvoice(invoiceId: string, details: string) {
    const target = workspace.invoices.find((i) => i.id === invoiceId);
    if (!target) return;
    setWorkspace((prev) => ({
      ...prev,
      invoices: prev.invoices.map((inv) =>
        inv.id === invoiceId ? { ...inv, status: 'Dispute Review' } : inv,
      ),
      escalations: [
        {
          id: generateId('ESC'),
          category: 'Billing Dispute',
          priority: 'High',
          patientName: target.patientName,
          subject: `Billing dispute on ${target.invoiceNumber}`,
          details,
          status: 'Open — Awaiting Staff Review',
          createdAt: new Date().toISOString(),
        },
        ...prev.escalations,
      ],
      activityLog: [
        makeLog(
          'Billing',
          'Payment dispute escalated',
          `${target.invoiceNumber} routed to billing staff for review.`,
        ),
        ...prev.activityLog,
      ],
    }));
    notify(`Dispute opened for ${target.invoiceNumber}.`);
  }

  // --- Document Handlers ---
  function handleAddDocument(doc: Omit<AdminDocumentRecord, 'id' | 'uploadedAt' | 'status'>) {
    const newDoc: AdminDocumentRecord = {
      ...doc,
      id: generateId('DOC'),
      status: 'Pending Human Verification',
      uploadedAt: new Date().toISOString(),
    };
    setWorkspace((prev) => ({
      ...prev,
      documents: [newDoc, ...prev.documents],
      activityLog: [
        makeLog(
          'Document',
          'Document extracted',
          `${doc.fileName} queued for human verification (${doc.missingOrIncomplete.length} missing).`,
        ),
        ...prev.activityLog,
      ],
    }));
    notify('Document extracted — awaiting verification.');
  }

  function handleVerifyDocument(docId: string, updatedFields: ExtractedField[], note: string) {
    const target = workspace.documents.find((d) => d.id === docId);
    if (!target) return;

    const findVal = (keywords: string[]) =>
      updatedFields
        .find((f) => keywords.some((k) => f.label.toLowerCase().includes(k)))
        ?.value?.trim() ?? '';

    const extractedName = findVal(['full name', 'patient name', 'name']);

    setWorkspace((prev) => {
      let nextPatients = prev.patients;
      let nextInsurance = prev.insurance;

      if (target.documentType === 'registration_form' && extractedName) {
        const exists = prev.patients.some(
          (p) => p.fullName.toLowerCase() === extractedName.toLowerCase(),
        );
        if (!exists) {
          const ageNum = Number(findVal(['age'])) || 0;
          const phone = findVal(['phone', 'contact']) || 'Pending';
          const email = findVal(['email']) || 'pending@example.com';
          nextPatients = [
            {
              id: generateId('pat'),
              mrn: generateMrn(prev.patients.length),
              fullName: extractedName,
              age: ageNum,
              dob: findVal(['birth', 'dob']),
              phone,
              email,
              address: findVal(['address']),
              emergencyContact: findVal(['emergency']),
              createdAt: new Date().toISOString().slice(0, 10),
              verificationStatus: 'Verified',
            },
            ...prev.patients,
          ];
        }
      }

      if (
        (target.documentType === 'insurance_card' || target.documentType === 'registration_form') &&
        extractedName
      ) {
        const provider = findVal(['provider', 'carrier', 'insurer']);
        const policy = findVal(['policy']);
        if (provider || policy) {
          const group = findVal(['group']);
          const subscriber = findVal(['subscriber']) || extractedName;
          const completeness = computeInsuranceCompleteness({
            patientName: extractedName,
            providerName: provider,
            policyNumber: policy,
            groupNumber: group,
            subscriberName: subscriber,
          });
          nextInsurance = [
            {
              id: generateId('INS'),
              patientName: extractedName,
              providerName: provider,
              policyNumber: policy,
              groupNumber: group,
              subscriberName: subscriber,
              relationship: 'Self',
              effectiveDate: findVal(['effective']),
              copayEstimate: 'Pending verification',
              status: completeness.status,
              missingFields: completeness.missingFields,
              updatedAt: new Date().toISOString(),
            },
            ...prev.insurance,
          ];
        }
      }

      return {
        ...prev,
        patients: nextPatients,
        insurance: nextInsurance,
        documents: prev.documents.map((d) =>
          d.id === docId
            ? {
                ...d,
                extractedFields: updatedFields,
                status: 'Verified & Saved',
                reviewerNote: note.trim() || 'Verified by staff.',
              }
            : d,
        ),
        activityLog: [
          makeLog(
            'Document',
            'Document verified & saved',
            `${target.documentTitle} verified and synced to local records.`,
          ),
          ...prev.activityLog,
        ],
      };
    });
    notify('Document verified and saved.');
  }

  function handleFlagDocument(docId: string, note: string) {
    setWorkspace((prev) => ({
      ...prev,
      documents: prev.documents.map((d) =>
        d.id === docId
          ? {
              ...d,
              status: 'Flagged Incomplete',
              reviewerNote: note.trim() || 'Missing required details.',
            }
          : d,
      ),
      activityLog: [
        makeLog('Document', 'Document flagged incomplete', `${docId} requires follow-up.`),
        ...prev.activityLog,
      ],
    }));
    notify('Document flagged as incomplete.');
  }

  function handleResolveEscalation(ticketId: string, resolutionNote: string) {
    setWorkspace((prev) => ({
      ...prev,
      escalations: prev.escalations.map((e) =>
        e.id === ticketId ? { ...e, status: 'Resolved', resolutionNote } : e,
      ),
      activityLog: [
        makeLog('Escalation', 'Escalation resolved', `${ticketId}: ${resolutionNote}`),
        ...prev.activityLog,
      ],
    }));
    notify('Escalation marked resolved.');
  }

  // --- Assistant Chat Handlers ---
  function handleAppendMessage(msg: ChatMessage) {
    setWorkspace((prev) => ({
      ...prev,
      chatMessages: [...prev.chatMessages, msg],
    }));
  }

  function handleResetChat() {
    setWorkspace((prev) => ({
      ...prev,
      chatMessages: [createInitialChatMessage()],
    }));
  }

  function handleDeclineProposedAction(messageId: string) {
    setWorkspace((prev) => ({
      ...prev,
      chatMessages: prev.chatMessages.map((m) =>
        m.id === messageId
          ? {
              ...m,
              actionState: 'cancelled',
              actionOutcomeNote: 'Cancelled by user. No changes were made.',
            }
          : m,
      ),
    }));
  }

  function handleConfirmProposedAction(
    messageId: string,
    action: ProposedAction,
  ): { ok: boolean; note: string } {
    let ok = true;
    let note = 'Confirmed and saved.';

    switch (action.type) {
      case 'register_patient': {
        const errs = validatePatientInput({
          fullName: action.patientName ?? '',
          age: action.age ?? '',
          phone: action.phone ?? '',
          email: action.email ?? '',
        });
        if (errs.length > 0) {
          ok = false;
          note = errs[0];
        } else {
          handleRegisterPatient({
            fullName: action.patientName!.trim(),
            age: Number(action.age),
            dob: action.dob?.trim() ?? '',
            phone: action.phone!.trim(),
            email: action.email!.trim(),
            address: action.address?.trim() ?? '',
            emergencyContact: action.emergencyContact?.trim() ?? '',
          });
          note = `Patient record created for ${action.patientName}.`;
        }
        break;
      }

      case 'book_appointment': {
        const doctor =
          DOCTORS.find((d) =>
            d.name.toLowerCase().includes((action.doctorName ?? '').toLowerCase()),
          ) ??
          DOCTORS.find((d) =>
            d.department.toLowerCase().includes((action.department ?? '').toLowerCase()),
          ) ??
          DOCTORS[0];
        const res = handleBookAppointment({
          patientName: action.patientName?.trim() || 'Patient',
          doctorId: doctor.id,
          date: action.date?.trim() || new Date().toISOString().slice(0, 10),
          time: action.time?.trim() || doctor.slots[0],
          reason: action.reason?.trim() || 'Scheduled via MediAdmin AI',
        });
        ok = res.ok;
        note = res.ok
          ? `Confirmed with ${doctor.name} on ${action.date} at ${normalizeSlotTime(action.time || doctor.slots[0])}.`
          : res.error || 'Time slot conflict detected.';
        break;
      }

      case 'reschedule_appointment': {
        const apt =
          workspace.appointments.find((a) => a.id === action.appointmentId) ??
          workspace.appointments.find(
            (a) =>
              a.status !== 'Cancelled' &&
              action.patientName &&
              a.patientName.toLowerCase() === action.patientName.toLowerCase(),
          );
        if (!apt || !action.date || !action.time) {
          ok = false;
          note = 'Could not locate the appointment or new date/time.';
        } else {
          const res = handleRescheduleAppointment(apt.id, action.date, action.time);
          ok = res.ok;
          note = res.ok
            ? `Appointment ${apt.id} updated to ${action.date} at ${normalizeSlotTime(action.time)}.`
            : res.error || 'Requested slot is unavailable.';
        }
        break;
      }

      case 'cancel_appointment': {
        const apt =
          workspace.appointments.find((a) => a.id === action.appointmentId) ??
          workspace.appointments.find(
            (a) =>
              a.status !== 'Cancelled' &&
              action.patientName &&
              a.patientName.toLowerCase() === action.patientName.toLowerCase(),
          );
        if (!apt) {
          ok = false;
          note = 'Could not find an active matching appointment to cancel.';
        } else {
          handleCancelAppointment(apt.id, action.reason || 'Cancelled via MediAdmin AI');
          note = `Appointment ${apt.id} has been cancelled and the slot released.`;
        }
        break;
      }

      case 'draft_reminder': {
        const apt =
          workspace.appointments.find((a) => a.id === action.appointmentId) ??
          workspace.appointments.find((a) => a.status !== 'Cancelled');
        if (!apt) {
          ok = false;
          note = 'No active appointment found for this reminder.';
        } else {
          const ch: ReminderChannel =
            action.channel === 'Email' || action.channel === 'Phone Script'
              ? action.channel
              : 'SMS';
          handleSaveReminderDraft({
            appointmentId: apt.id,
            patientName: apt.patientName,
            doctorName: apt.doctorName,
            department: apt.department,
            date: apt.date,
            time: apt.time,
            channel: ch,
            subject: `Appointment Reminder — ${apt.department}`,
            message: `Reminder from ${HOSPITAL_INFO.name}: ${apt.patientName}, your appointment with ${apt.doctorName} is scheduled for ${apt.date} at ${apt.time} at ${HOSPITAL_INFO.address}. Please arrive 15 minutes early with photo ID and your insurance card. Call ${HOSPITAL_INFO.phone} to make changes.`,
            prepChecklist: [
              'Arrive 15 minutes early',
              'Bring photo ID',
              'Bring current insurance card',
            ],
          });
          note = `${ch} reminder saved as a draft (not yet sent). View it in Reminders.`;
        }
        break;
      }

      case 'save_insurance': {
        if (!action.patientName?.trim()) {
          ok = false;
          note = 'Patient name is required to save insurance information.';
        } else {
          handleSaveInsurance({
            patientName: action.patientName.trim(),
            providerName: action.insuranceProvider?.trim() ?? '',
            policyNumber: action.policyNumber?.trim() ?? '',
            groupNumber: action.groupNumber?.trim() ?? '',
            subscriberName: action.subscriberName?.trim() ?? '',
            relationship: 'Self',
            effectiveDate: '',
            copayEstimate: 'Pending verification',
          });
          note = `Insurance information saved for ${action.patientName}.`;
        }
        break;
      }

      case 'create_escalation': {
        const category =
          action.escalationCategory === 'Billing Dispute' ||
          action.escalationCategory === 'Insurance' ||
          action.escalationCategory === 'Record Verification'
            ? action.escalationCategory
            : 'General Admin';
        handleCreateEscalation({
          category,
          priority: action.escalationPriority === 'High' ? 'High' : 'Standard',
          patientName: action.patientName?.trim() || 'Unspecified',
          subject: action.title || 'Staff review requested',
          details: action.notes || action.summary,
        });
        note = 'Escalation submitted to the Human Review Queue.';
        break;
      }

      default:
        ok = false;
        note = 'No action to execute.';
    }

    setWorkspace((prev) => ({
      ...prev,
      chatMessages: prev.chatMessages.map((m) =>
        m.id === messageId
          ? {
              ...m,
              actionState: ok ? 'confirmed' : 'pending',
              actionOutcomeNote: note,
            }
          : m,
      ),
    }));

    return { ok, note };
  }

  function handleResetSampleData() {
    if (!confirmReset) {
      setConfirmReset(true);
      window.setTimeout(() => setConfirmReset(false), 4000);
      return;
    }
    const fresh = createSeedState();
    setWorkspace(fresh);
    setConfirmReset(false);
    notify('Workspace reset to illustrative sample data.');
  }

  return (
    <div className="h-screen flex bg-[#F5F7F8] text-[#0F1F2E] overflow-hidden">
      {/* Mobile Sidebar Backdrop */}
      {mobileNavOpen && (
        <div
          className="fixed inset-0 z-40 bg-[#0F1F2E]/35 lg:hidden"
          onClick={() => setMobileNavOpen(false)}
        />
      )}

      {/* Left Navigation Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-50 w-[248px] bg-white border-r border-[#DDE4E8] flex flex-col transition-transform duration-200 lg:static lg:translate-x-0 ${
          mobileNavOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="h-14 px-5 flex items-center justify-between border-b border-[#DDE4E8] shrink-0">
          <span className="font-display text-[17px] font-bold tracking-tight text-[#0F1F2E] whitespace-nowrap">
            MediAdmin AI
          </span>
          <button
            type="button"
            onClick={() => setMobileNavOpen(false)}
            aria-label="Close navigation"
            className="lg:hidden p-1.5 text-[#435666] hover:text-[#0F1F2E] cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1" aria-label="Workspace sections">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeSection === item.id;
            const count = item.id === 'approvals' ? pendingReviewCount : 0;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setActiveSection(item.id);
                  setMobileNavOpen(false);
                }}
                className={`w-full flex items-center justify-between gap-2.5 px-3 py-2 text-[13.5px] font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                  isActive
                    ? 'bg-[#E9F3F4] text-[#0E6F78]'
                    : 'text-[#435666] hover:bg-[#F5F7F8] hover:text-[#0F1F2E]'
                }`}
              >
                <span className="flex items-center gap-2.5 min-w-0">
                  <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span className="truncate">{item.label}</span>
                </span>
                {count > 0 && (
                  <span className="font-mono text-[11px] font-medium text-[#B45309] tabular-nums">
                    {count}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-[#DDE4E8] space-y-3 shrink-0">
          <div className="text-[11px] text-[#647786] leading-relaxed">
            <div className="font-medium text-[#435666]">{HOSPITAL_INFO.name}</div>
            <div>Local browser storage</div>
          </div>
          <button
            type="button"
            onClick={handleResetSampleData}
            className="w-full flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#435666] border border-[#DDE4E8] rounded-md hover:bg-[#F5F7F8] hover:text-[#0F1F2E] transition-colors cursor-pointer"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            {confirmReset ? 'Click again to reset' : 'Reset Sample Data'}
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0 min-h-0">
        {/* Top Bar Contract: Breadcrumb on left, 1 primary action on right */}
        <header className="h-14 px-5 sm:px-7 bg-white border-b border-[#DDE4E8] flex items-center justify-between gap-4 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              aria-label="Open navigation"
              className="lg:hidden p-1.5 text-[#435666] hover:text-[#0F1F2E] cursor-pointer"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="flex items-center gap-2 text-sm min-w-0 truncate">
              <span className="text-[#647786] hidden sm:inline truncate">
                {HOSPITAL_INFO.name}
              </span>
              <span className="text-[#CBD5DC] hidden sm:inline" aria-hidden="true">
                /
              </span>
              <h1 className="font-semibold text-[#0F1F2E] whitespace-nowrap truncate">
                {SECTION_LABELS[activeSection]}
              </h1>
            </div>
          </div>

          <button
            type="button"
            onClick={() =>
              activeSection === 'assistant'
                ? setActiveSection('appointments')
                : setActiveSection('assistant')
            }
            className="px-4 py-1.5 text-xs font-medium text-white bg-[#0E6F78] rounded-md hover:bg-[#0A5960] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {activeSection === 'assistant' ? 'View Schedule' : 'Ask Assistant'}
          </button>
        </header>

        {/* Workspace Viewport */}
        <main
          className={`flex-1 min-h-0 ${
            activeSection === 'assistant' ? 'overflow-hidden' : 'overflow-y-auto'
          }`}
        >
          {activeSection === 'assistant' && (
            <AssistantView
              workspace={workspace}
              onAppendMessage={handleAppendMessage}
              onConfirmAction={handleConfirmProposedAction}
              onDeclineAction={handleDeclineProposedAction}
              onResetChat={handleResetChat}
              onNavigate={setActiveSection}
            />
          )}

          {activeSection === 'patients' && (
            <PatientsView
              patients={workspace.patients}
              appointments={workspace.appointments}
              insurance={workspace.insurance}
              onRegisterPatient={handleRegisterPatient}
              onBookForPatient={(name) => {
                setPrefillBookingPatient(name);
                setActiveSection('appointments');
              }}
            />
          )}

          {activeSection === 'appointments' && (
            <AppointmentsView
              appointments={workspace.appointments}
              patients={workspace.patients}
              prefillPatientName={prefillBookingPatient}
              onClearPrefill={() => setPrefillBookingPatient(null)}
              onBookAppointment={handleBookAppointment}
              onRescheduleAppointment={handleRescheduleAppointment}
              onCancelAppointment={handleCancelAppointment}
              onDraftReminder={(aptId) => {
                setPreselectedReminderApt(aptId);
                setActiveSection('reminders');
              }}
            />
          )}

          {activeSection === 'reminders' && (
            <RemindersView
              appointments={workspace.appointments}
              reminders={workspace.reminders}
              preselectedAppointmentId={preselectedReminderApt}
              onSaveReminderDraft={handleSaveReminderDraft}
              onQueueReminder={handleQueueReminder}
            />
          )}

          {activeSection === 'insurance' && (
            <InsuranceView
              insurance={workspace.insurance}
              patients={workspace.patients}
              onSaveInsurance={handleSaveInsurance}
              onCreateEscalation={handleCreateEscalation}
            />
          )}

          {activeSection === 'billing' && (
            <BillingView
              invoices={workspace.invoices}
              onRecordPayment={handleRecordPayment}
              onDisputeInvoice={handleDisputeInvoice}
            />
          )}

          {activeSection === 'documents' && (
            <DocumentsView
              documents={workspace.documents}
              onAddDocument={handleAddDocument}
              onVerifyDocument={handleVerifyDocument}
              onFlagDocument={handleFlagDocument}
            />
          )}

          {activeSection === 'approvals' && (
            <ApprovalsView
              escalations={workspace.escalations}
              documents={workspace.documents}
              activityLog={workspace.activityLog}
              onResolveEscalation={handleResolveEscalation}
              onNavigate={setActiveSection}
            />
          )}
        </main>
      </div>

      {/* Inline Toast Feedback */}
      {toast && (
        <div
          role="status"
          className="fixed bottom-5 right-5 z-50 px-4 py-2.5 text-xs font-medium text-white bg-[#0F1F2E] rounded-md shadow-md"
        >
          {toast}
        </div>
      )}
    </div>
  );
}
