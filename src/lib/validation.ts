import type { Appointment, InsuranceRecord } from '../types';

export function generateId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 7).toUpperCase();
  const stamp = Date.now().toString(36).slice(-4).toUpperCase();
  return `${prefix}-${stamp}${rand}`;
}

export function generateMrn(existingCount: number): string {
  const num = 4100 + existingCount + 1;
  return `HV-${num}`;
}

export function formatCurrency(amount: number): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 2,
  }).format(Number.isFinite(amount) ? amount : 0);
}

export function formatShortDate(iso: string): string {
  if (!iso) return '—';
  const parsed = new Date(iso.length === 10 ? `${iso}T12:00:00` : iso);
  if (Number.isNaN(parsed.getTime())) return iso;
  return parsed.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export function formatTimestamp(iso: string): string {
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return '';
  return parsed.toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

export function validateEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim());
}

export function validatePhone(phone: string): boolean {
  const digits = phone.replace(/\D/g, '');
  return digits.length >= 10 && digits.length <= 15;
}

export function validatePatientInput(input: {
  fullName: string;
  age: string | number;
  phone: string;
  email: string;
}): string[] {
  const errors: string[] = [];
  if (input.fullName.trim().length < 2) {
    errors.push('Enter the patient’s full name.');
  }
  const ageNum = Number(input.age);
  if (!Number.isFinite(ageNum) || ageNum < 0 || ageNum > 120 || input.age === '') {
    errors.push('Enter a valid age between 0 and 120.');
  }
  if (!validatePhone(input.phone)) {
    errors.push('Enter a valid contact phone number (at least 10 digits).');
  }
  if (!validateEmail(input.email)) {
    errors.push('Enter a valid email address.');
  }
  return errors;
}

export function findSlotConflict(
  appointments: Appointment[],
  params: {
    doctorId?: string;
    doctorName?: string;
    date: string;
    time: string;
    excludeAppointmentId?: string;
  },
): Appointment | undefined {
  const normTime = params.time.trim().toLowerCase();
  const normDoctor = (params.doctorName ?? '').trim().toLowerCase();
  return appointments.find((apt) => {
    if (apt.status === 'Cancelled') return false;
    if (params.excludeAppointmentId && apt.id === params.excludeAppointmentId) return false;
    const doctorMatch = params.doctorId
      ? apt.doctorId === params.doctorId
      : apt.doctorName.trim().toLowerCase() === normDoctor;
    return doctorMatch && apt.date === params.date && apt.time.trim().toLowerCase() === normTime;
  });
}

export function computeInsuranceCompleteness(input: Partial<InsuranceRecord>): {
  status: 'Complete' | 'Missing Details';
  missingFields: string[];
} {
  const missingFields: string[] = [];
  if (!input.patientName?.trim()) missingFields.push('Patient name');
  if (!input.providerName?.trim()) missingFields.push('Insurance provider');
  if (!input.policyNumber?.trim()) missingFields.push('Policy number');
  if (!input.groupNumber?.trim()) missingFields.push('Group number');
  if (!input.subscriberName?.trim()) missingFields.push('Subscriber name');
  return {
    status: missingFields.length === 0 ? 'Complete' : 'Missing Details',
    missingFields,
  };
}

export function normalizeSlotTime(raw: string): string {
  const cleaned = raw.trim().toUpperCase();
  if (/^\d{1,2}:\d{2}\s?(AM|PM)$/.test(cleaned)) {
    const match = cleaned.match(/^(\d{1,2}):(\d{2})\s?(AM|PM)$/);
    if (!match) return raw.trim();
    const hour = match[1].padStart(2, '0');
    return `${hour}:${match[2]} ${match[3]}`;
  }
  const match24 = cleaned.match(/^(\d{1,2}):(\d{2})$/);
  if (match24) {
    let h = Number(match24[1]);
    const m = match24[2];
    const suffix = h >= 12 ? 'PM' : 'AM';
    if (h === 0) h = 12;
    else if (h > 12) h -= 12;
    return `${String(h).padStart(2, '0')}:${m} ${suffix}`;
  }
  return raw.trim();
}
