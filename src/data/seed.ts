import type { ChatMessage, ClinicWorkspaceState, Doctor } from '../types';

export const HOSPITAL_INFO = {
  name: 'Harborview Medical Center',
  address: '420 Meridian Avenue, Suite 100',
  phone: '(555) 234-8900',
  hours: 'Mon–Fri, 8:00 AM – 6:00 PM',
  bannerImage: '/src/assets/images/clinic_reception_banner_1798032323259.jpg',
  coordinatorAvatar: '/src/assets/images/avatar_coordinator_1798032322114.jpg',
  coordinatorName: 'Sarah Jenkins',
  coordinatorRole: 'Lead Administrative Coordinator',
};

export const DOCTORS: Doctor[] = [
  {
    id: 'doc-patel',
    name: 'Dr. Arjun Patel',
    department: 'Cardiology',
    title: 'Senior Cardiologist',
    availableDays: 'Mon, Wed, Fri',
    room: 'Wing B · Suite 214',
    consultationFee: 240,
    slots: ['09:00 AM', '10:00 AM', '11:30 AM', '02:00 PM', '03:30 PM', '04:30 PM'],
    avatarUrl: '/src/assets/images/doctor_cardiology_1798032320970.jpg',
  },
  {
    id: 'doc-lee',
    name: 'Dr. Samantha Lee',
    department: 'Pediatrics',
    title: 'Attending Pediatrician',
    availableDays: 'Mon–Fri',
    room: 'Wing A · Suite 108',
    consultationFee: 165,
    slots: ['08:30 AM', '09:30 AM', '11:00 AM', '01:30 PM', '03:00 PM', '04:00 PM'],
    avatarUrl: '/src/assets/images/doctor_pediatrics_1798032320448.jpg',
  },
  {
    id: 'doc-adebanjo',
    name: 'Dr. Samuel Adebanjo',
    department: 'Orthopedics',
    title: 'Orthopedic Specialist',
    availableDays: 'Tue, Thu, Fri',
    room: 'Wing C · Suite 305',
    consultationFee: 220,
    slots: ['09:00 AM', '10:30 AM', '01:00 PM', '02:30 PM', '04:00 PM'],
    avatarUrl: '/src/assets/images/doctor_orthopedics_1798032321147.jpg',
  },
];

export const WELCOME_MESSAGE_TEXT = `Hello! Welcome to MediAdmin AI – Your Intelligent Healthcare Administrative Assistant.

I can help you with:
1. Patient Registration
2. Book an Appointment
3. Reschedule an Appointment
4. Cancel an Appointment
5. Appointment Reminders
6. Insurance Information
7. Billing Assistance
8. Administrative Documents

How may I assist you today?`;

export function offsetDate(daysFromToday: number): string {
  const date = new Date();
  date.setDate(date.getDate() + daysFromToday);
  return date.toISOString().slice(0, 10);
}

export function createInitialChatMessage(): ChatMessage {
  return {
    id: 'msg-welcome',
    role: 'assistant',
    text: WELCOME_MESSAGE_TEXT,
    timestamp: new Date().toISOString(),
    intent: 'general',
    stepSummary: 'Ready to assist with administrative requests',
    quickReplies: [
      'Register a new patient',
      'Book an appointment',
      'Check billing balance',
      'Add insurance details',
    ],
  };
}

export function createSeedState(): ClinicWorkspaceState {
  const now = new Date().toISOString();
  const d1 = offsetDate(1);
  const d2 = offsetDate(2);
  const d4 = offsetDate(4);
  const dMinus14 = offsetDate(-14);
  const dMinus3 = offsetDate(-3);
  const dDueSoon = offsetDate(12);
  const dOverdue = offsetDate(-5);

  return {
    patients: [
      {
        id: 'pat-101',
        mrn: 'HV-4101',
        fullName: 'Maya Lin',
        age: 34,
        dob: '1992-04-18',
        phone: '(555) 312-4489',
        email: 'maya.lin@example.com',
        address: '118 Cedar Street, Apt 4B',
        emergencyContact: 'David Lin · (555) 312-4490',
        createdAt: dMinus14,
        verificationStatus: 'Verified',
      },
      {
        id: 'pat-102',
        mrn: 'HV-4102',
        fullName: 'Carlos Mendez',
        age: 52,
        dob: '1974-09-03',
        phone: '(555) 608-2214',
        email: 'carlos.mendez@example.com',
        address: '742 Harbor Lane',
        emergencyContact: 'Elena Mendez · (555) 608-2215',
        createdAt: dMinus14,
        verificationStatus: 'Verified',
      },
      {
        id: 'pat-103',
        mrn: 'HV-4103',
        fullName: 'Hannah Brooks',
        age: 29,
        dob: '1997-01-25',
        phone: '(555) 791-8830',
        email: 'hannah.brooks@example.com',
        address: '295 Oakridge Ave',
        emergencyContact: 'Claire Brooks · (555) 791-8831',
        createdAt: dMinus3,
        verificationStatus: 'Verified',
      },
      {
        id: 'pat-104',
        mrn: 'HV-4104',
        fullName: 'Noah Patel',
        age: 8,
        dob: '2018-07-11',
        phone: '(555) 442-1903',
        email: 'priya.patel@example.com',
        address: '510 Willow Court',
        emergencyContact: 'Priya Patel (Parent) · (555) 442-1903',
        createdAt: dMinus3,
        verificationStatus: 'Pending Review',
      },
    ],
    appointments: [
      {
        id: 'APT-2041',
        patientId: 'pat-102',
        patientName: 'Carlos Mendez',
        department: 'Cardiology',
        doctorId: 'doc-patel',
        doctorName: 'Dr. Arjun Patel',
        date: d1,
        time: '10:00 AM',
        reason: 'Annual cardiology follow-up',
        status: 'Confirmed',
        updatedAt: now,
      },
      {
        id: 'APT-2042',
        patientId: 'pat-104',
        patientName: 'Noah Patel',
        department: 'Pediatrics',
        doctorId: 'doc-lee',
        doctorName: 'Dr. Samantha Lee',
        date: d1,
        time: '01:30 PM',
        reason: 'School physical & routine paperwork',
        status: 'Confirmed',
        updatedAt: now,
      },
      {
        id: 'APT-2043',
        patientId: 'pat-103',
        patientName: 'Hannah Brooks',
        department: 'Orthopedics',
        doctorId: 'doc-adebanjo',
        doctorName: 'Dr. Samuel Adebanjo',
        date: d2,
        time: '02:30 PM',
        reason: 'Follow-up consultation for knee imaging',
        status: 'Rescheduled',
        notes: 'Moved from previous Tuesday slot at patient request.',
        updatedAt: now,
      },
      {
        id: 'APT-2044',
        patientId: 'pat-101',
        patientName: 'Maya Lin',
        department: 'Cardiology',
        doctorId: 'doc-patel',
        doctorName: 'Dr. Arjun Patel',
        date: d4,
        time: '09:00 AM',
        reason: 'Preventive wellness screening',
        status: 'Confirmed',
        updatedAt: now,
      },
    ],
    reminders: [
      {
        id: 'REM-301',
        appointmentId: 'APT-2041',
        patientName: 'Carlos Mendez',
        doctorName: 'Dr. Arjun Patel',
        department: 'Cardiology',
        date: d1,
        time: '10:00 AM',
        channel: 'SMS',
        subject: 'Appointment Reminder — Cardiology',
        message: `Reminder from ${HOSPITAL_INFO.name}: Carlos Mendez, your visit with Dr. Arjun Patel (Cardiology) is scheduled for ${d1} at 10:00 AM at ${HOSPITAL_INFO.address}. Please arrive 15 minutes early with photo ID and your insurance card. Call ${HOSPITAL_INFO.phone} to reschedule.`,
        prepChecklist: [
          'Arrive 15 minutes early for check-in',
          'Bring a valid government photo ID',
          'Bring your current insurance card',
        ],
        deliveryStatus: 'Draft — Not Sent',
        createdAt: now,
      },
    ],
    insurance: [
      {
        id: 'INS-501',
        patientId: 'pat-102',
        patientName: 'Carlos Mendez',
        providerName: 'BlueCross Shield',
        policyNumber: 'BCS-88412093',
        groupNumber: 'GRP-44021',
        subscriberName: 'Carlos Mendez',
        relationship: 'Self',
        effectiveDate: '2026-01-01',
        copayEstimate: '$35 specialist',
        status: 'Complete',
        missingFields: [],
        updatedAt: now,
      },
      {
        id: 'INS-502',
        patientId: 'pat-101',
        patientName: 'Maya Lin',
        providerName: 'Aetna Choice POS',
        policyNumber: 'AET-51904428',
        groupNumber: 'GRP-78210',
        subscriberName: 'Maya Lin',
        relationship: 'Self',
        effectiveDate: '2026-01-01',
        copayEstimate: '$30 specialist',
        status: 'Complete',
        missingFields: [],
        updatedAt: now,
      },
      {
        id: 'INS-503',
        patientId: 'pat-103',
        patientName: 'Hannah Brooks',
        providerName: 'UnitedHealth PPO',
        policyNumber: 'UHC-99204',
        groupNumber: '',
        subscriberName: '',
        relationship: 'Self',
        effectiveDate: '2026-03-01',
        copayEstimate: 'Pending verification',
        status: 'Missing Details',
        missingFields: ['Group number', 'Subscriber name'],
        updatedAt: now,
      },
    ],
    invoices: [
      {
        id: 'inv-1',
        invoiceNumber: 'INV-2026-1042',
        patientName: 'Carlos Mendez',
        serviceDate: dMinus14,
        dueDate: dDueSoon,
        description: 'Cardiology outpatient consultation',
        amount: 240.0,
        insuranceCovered: 205.0,
        patientPaid: 0.0,
        balanceDue: 35.0,
        status: 'Balance Due',
        lineItems: [
          { code: '99214', description: 'Specialist outpatient office visit', amount: 185.0 },
          { code: '93000', description: 'Standard diagnostic administrative fee', amount: 55.0 },
        ],
        notes: 'Standard specialist copay remaining after BlueCross Shield adjustment.',
      },
      {
        id: 'inv-2',
        invoiceNumber: 'INV-2026-1045',
        patientName: 'Hannah Brooks',
        serviceDate: dMinus14,
        dueDate: dOverdue,
        description: 'Orthopedic imaging & evaluation',
        amount: 320.0,
        insuranceCovered: 180.0,
        patientPaid: 0.0,
        balanceDue: 140.0,
        status: 'Overdue',
        lineItems: [
          { code: '99213', description: 'Orthopedic consultation', amount: 220.0 },
          { code: '73560', description: 'Facility imaging processing fee', amount: 100.0 },
        ],
        notes: 'Pending updated insurance group number for secondary adjustment review.',
      },
      {
        id: 'inv-3',
        invoiceNumber: 'INV-2026-1039',
        patientName: 'Maya Lin',
        serviceDate: dMinus14,
        dueDate: dMinus3,
        description: 'Preventive wellness screening',
        amount: 165.0,
        insuranceCovered: 135.0,
        patientPaid: 30.0,
        balanceDue: 0.0,
        status: 'Paid',
        lineItems: [{ code: '99213', description: 'Outpatient office visit', amount: 165.0 }],
        notes: 'Paid in full at front desk.',
      },
    ],
    documents: [
      {
        id: 'DOC-801',
        fileName: 'hannah_brooks_insurance_note.txt',
        documentType: 'insurance_card',
        documentTitle: 'UnitedHealth PPO Member Summary',
        summary: 'Submitted insurance summary missing employer group number and primary subscriber name.',
        extractedFields: [
          { label: 'Patient Name', value: 'Hannah Brooks', confidence: 'high' },
          { label: 'Insurance Provider', value: 'UnitedHealth PPO', confidence: 'high' },
          { label: 'Policy Number', value: 'UHC-99204', confidence: 'medium' },
          { label: 'Effective Date', value: '2026-03-01', confidence: 'high' },
        ],
        missingOrIncomplete: ['Group number', 'Primary subscriber name', 'Member services phone'],
        verificationNotes:
          'Confirm full policy number on front of physical card and enter employer group number before updating official billing file.',
        status: 'Pending Human Verification',
        uploadedAt: now,
        linkedPatientName: 'Hannah Brooks',
      },
    ],
    escalations: [
      {
        id: 'ESC-901',
        category: 'Insurance',
        priority: 'High',
        patientName: 'Hannah Brooks',
        subject: 'Incomplete group number impacting INV-2026-1045',
        details:
          'Patient uploaded a partial insurance card summary. Billing team should verify group number and confirm whether secondary adjustment applies before late fee.',
        status: 'Open — Awaiting Staff Review',
        createdAt: now,
      },
    ],
    activityLog: [
      {
        id: 'ACT-1',
        timestamp: now,
        category: 'Document',
        action: 'Document queued for verification',
        detail: 'hannah_brooks_insurance_note.txt flagged 3 missing fields awaiting staff check.',
      },
      {
        id: 'ACT-2',
        timestamp: now,
        category: 'Reminder',
        action: 'Reminder draft prepared',
        detail: 'Draft SMS created for Carlos Mendez (APT-2041). Not yet sent.',
      },
      {
        id: 'ACT-3',
        timestamp: now,
        category: 'Appointment',
        action: 'Appointment rescheduled',
        detail: 'APT-2043 (Hannah Brooks) updated with Dr. Samuel Adebanjo.',
      },
    ],
    chatMessages: [createInitialChatMessage()],
  };
}

export const SAMPLE_EXTRACTION_TEXT = `HARBORVIEW MEDICAL CENTER — PATIENT REGISTRATION FORM
Full Name: Daniel Ortiz
Date of Birth: 1986-11-04
Age: 40
Phone: (555) 834-2190
Email: daniel.ortiz@example.com
Street Address: 604 Bayview Terrace
Insurance Provider: Cigna Open Access Plus
Policy Number: CIG-77319044
Group Number: GRP-2190
Emergency Contact: [Left Blank]
Signature Date: 2026-12-23`;
