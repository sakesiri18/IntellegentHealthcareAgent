import { useMemo, useState } from 'react';
import { CalendarPlus, Check, Search, X } from 'lucide-react';
import type { Appointment, AppointmentStatus, PatientRecord } from '../types';
import { DOCTORS, offsetDate } from '../data/seed';
import { AvatarImg } from './AvatarImg';
import { findSlotConflict, formatShortDate } from '../lib/validation';

interface AppointmentsViewProps {
  appointments: Appointment[];
  patients: PatientRecord[];
  prefillPatientName?: string | null;
  onClearPrefill?: () => void;
  onBookAppointment: (data: {
    patientName: string;
    doctorId: string;
    date: string;
    time: string;
    reason: string;
  }) => { ok: boolean; error?: string };
  onRescheduleAppointment: (
    appointmentId: string,
    newDate: string,
    newTime: string,
  ) => { ok: boolean; error?: string };
  onCancelAppointment: (appointmentId: string, reason: string) => void;
  onDraftReminder: (appointmentId: string) => void;
}

export function AppointmentsView({
  appointments,
  patients,
  prefillPatientName,
  onClearPrefill,
  onBookAppointment,
  onRescheduleAppointment,
  onCancelAppointment,
  onDraftReminder,
}: AppointmentsViewProps) {
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | AppointmentStatus>('all');

  const [bookingOpen, setBookingOpen] = useState(Boolean(prefillPatientName));
  const [bookingConfirm, setBookingConfirm] = useState(false);
  const [patientName, setPatientName] = useState(prefillPatientName ?? '');
  const [doctorId, setDoctorId] = useState(DOCTORS[0].id);
  const [date, setDate] = useState(offsetDate(1));
  const [time, setTime] = useState('');
  const [reason, setReason] = useState('');
  const [bookingError, setBookingError] = useState<string | null>(null);

  const [rescheduleTarget, setRescheduleTarget] = useState<Appointment | null>(null);
  const [rescheduleDate, setRescheduleDate] = useState('');
  const [rescheduleTime, setRescheduleTime] = useState('');
  const [rescheduleError, setRescheduleError] = useState<string | null>(null);

  const [cancelTarget, setCancelTarget] = useState<Appointment | null>(null);
  const [cancelReason, setCancelReason] = useState('');

  const selectedDoctor = DOCTORS.find((d) => d.id === doctorId) ?? DOCTORS[0];

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return appointments
      .filter((a) => {
        if (statusFilter !== 'all' && a.status !== statusFilter) return false;
        if (!q) return true;
        return (
          a.id.toLowerCase().includes(q) ||
          a.patientName.toLowerCase().includes(q) ||
          a.doctorName.toLowerCase().includes(q) ||
          a.department.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => `${a.date} ${a.time}`.localeCompare(`${b.date} ${b.time}`));
  }, [appointments, query, statusFilter]);

  function openBookingModal(preselectedDoctorId?: string) {
    setDoctorId(preselectedDoctorId ?? DOCTORS[0].id);
    setDate(offsetDate(1));
    setTime('');
    setReason('');
    setBookingError(null);
    setBookingConfirm(false);
    setBookingOpen(true);
  }

  function closeBookingModal() {
    setBookingOpen(false);
    setBookingConfirm(false);
    setBookingError(null);
    onClearPrefill?.();
  }

  function handleReviewBooking(e: React.FormEvent) {
    e.preventDefault();
    if (!patientName.trim()) {
      setBookingError('Enter the patient name.');
      return;
    }
    if (!date) {
      setBookingError('Choose an appointment date.');
      return;
    }
    if (!time) {
      setBookingError('Select an available time slot.');
      return;
    }
    const conflict = findSlotConflict(appointments, { doctorId, date, time });
    if (conflict) {
      setBookingError(
        `This slot is already booked for ${conflict.patientName}. Please choose another open time.`,
      );
      return;
    }
    setBookingError(null);
    setBookingConfirm(true);
  }

  function handleConfirmBooking() {
    const res = onBookAppointment({
      patientName: patientName.trim(),
      doctorId,
      date,
      time,
      reason: reason.trim() || 'General outpatient consultation',
    });
    if (!res.ok) {
      setBookingError(res.error || 'Could not confirm booking.');
      setBookingConfirm(false);
      return;
    }
    setPatientName('');
    closeBookingModal();
  }

  function openReschedule(apt: Appointment) {
    setRescheduleTarget(apt);
    setRescheduleDate(apt.date);
    setRescheduleTime('');
    setRescheduleError(null);
  }

  function handleConfirmReschedule() {
    if (!rescheduleTarget) return;
    if (!rescheduleDate || !rescheduleTime) {
      setRescheduleError('Select a new date and an open time slot.');
      return;
    }
    const res = onRescheduleAppointment(rescheduleTarget.id, rescheduleDate, rescheduleTime);
    if (!res.ok) {
      setRescheduleError(res.error || 'Could not reschedule appointment.');
      return;
    }
    setRescheduleTarget(null);
  }

  function handleConfirmCancel() {
    if (!cancelTarget) return;
    onCancelAppointment(cancelTarget.id, cancelReason.trim() || 'Requested by patient');
    setCancelTarget(null);
    setCancelReason('');
  }

  return (
    <div className="p-5 sm:p-7 max-w-[1280px] mx-auto space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-semibold text-[#0F1F2E]">Appointments &amp; Schedules</h2>
          <p className="text-sm text-[#435666] mt-0.5">
            Live availability checking prevents duplicate bookings. Confirm before saving or changing visits.
          </p>
        </div>
        <button
          type="button"
          onClick={() => openBookingModal()}
          className="inline-flex items-center justify-center gap-1.5 px-4 py-2 text-sm font-medium text-white bg-[#0E6F78] rounded-md hover:bg-[#0A5960] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <CalendarPlus className="h-4 w-4" aria-hidden="true" />
          Book Appointment
        </button>
      </div>

      {/* Doctor Directory Strip */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {DOCTORS.map((doc) => {
          const activeCount = appointments.filter(
            (a) => a.doctorId === doc.id && a.status !== 'Cancelled',
          ).length;
          return (
            <div
              key={doc.id}
              className="bg-white border border-[#DDE4E8] rounded-lg p-4 flex flex-col justify-between gap-4"
            >
              <div className="flex items-start gap-3">
                <AvatarImg
                  src={doc.avatarUrl}
                  alt={doc.name}
                  fallbackText={doc.name
                    .split(' ')
                    .slice(1)
                    .map((n) => n[0])
                    .join('')}
                  className="h-12 w-12"
                />
                <div className="min-w-0">
                  <div className="text-xs text-[#0E6F78] font-medium">{doc.department}</div>
                  <h3 className="text-sm font-semibold text-[#0F1F2E] truncate">{doc.name}</h3>
                  <div className="text-xs text-[#647786] mt-0.5">
                    {doc.availableDays} · {doc.room}
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-between pt-3 border-t border-[#DDE4E8] text-xs">
                <span className="text-[#435666] tabular-nums">
                  ${doc.consultationFee} visit · {activeCount} booked
                </span>
                <button
                  type="button"
                  onClick={() => openBookingModal(doc.id)}
                  className="font-medium text-[#0E6F78] hover:underline whitespace-nowrap cursor-pointer"
                >
                  Check Slots
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {/* Filter Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-[#DDE4E8]">
        <div className="relative w-full sm:w-80">
          <Search
            className="h-4 w-4 text-[#647786] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search ID, patient, doctor, or dept..."
            className="w-full pl-9 pr-3 py-2 text-sm bg-white border border-[#DDE4E8] rounded-md text-[#0F1F2E] placeholder:text-[#647786] focus:border-[#0E6F78] focus:outline-none"
          />
        </div>

        <div className="flex items-center gap-1 p-1 bg-[#EFF3F5] rounded-md w-fit">
          {(['all', 'Confirmed', 'Rescheduled', 'Cancelled'] as const).map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setStatusFilter(tab)}
              className={`px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                statusFilter === tab
                  ? 'bg-white text-[#0F1F2E] shadow-xs'
                  : 'text-[#435666] hover:text-[#0F1F2E]'
              }`}
            >
              {tab === 'all' ? 'All Visits' : tab}
            </button>
          ))}
        </div>
      </div>

      {/* Appointments Table */}
      <div className="bg-white border border-[#DDE4E8] rounded-lg overflow-x-auto">
        {filtered.length === 0 ? (
          <div className="py-12 px-6 text-center">
            <p className="text-sm font-medium text-[#0F1F2E]">No appointments match this filter</p>
            <p className="text-xs text-[#647786] mt-1">
              Select another status or schedule a new appointment.
            </p>
          </div>
        ) : (
          <table className="w-full text-left border-collapse min-w-[820px]">
            <thead>
              <tr className="border-b border-[#DDE4E8] text-xs font-medium text-[#647786] bg-[#FAFBFB]">
                <th className="py-2.5 px-4">ID</th>
                <th className="py-2.5 px-4">Patient</th>
                <th className="py-2.5 px-4">Doctor &amp; Dept</th>
                <th className="py-2.5 px-4">Date &amp; Time</th>
                <th className="py-2.5 px-4">Status</th>
                <th className="py-2.5 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#DDE4E8] text-sm">
              {filtered.map((apt) => (
                <tr key={apt.id} className="hover:bg-[#F8FAFB] transition-colors">
                  <td className="py-3 px-4 font-mono text-xs text-[#435666] whitespace-nowrap">
                    {apt.id}
                  </td>
                  <td className="py-3 px-4">
                    <div className="font-medium text-[#0F1F2E]">{apt.patientName}</div>
                    <div className="text-xs text-[#647786] truncate max-w-[200px]">{apt.reason}</div>
                  </td>
                  <td className="py-3 px-4 text-xs">
                    <div className="text-[#0F1F2E] font-medium">{apt.doctorName}</div>
                    <div className="text-[#647786]">{apt.department}</div>
                  </td>
                  <td className="py-3 px-4 text-xs text-[#0F1F2E] tabular-nums whitespace-nowrap">
                    <div>{formatShortDate(apt.date)}</div>
                    <div className="text-[#647786]">{apt.time}</div>
                  </td>
                  <td className="py-3 px-4 text-xs font-medium whitespace-nowrap">
                    <span
                      className={
                        apt.status === 'Confirmed'
                          ? 'text-[#15803D]'
                          : apt.status === 'Rescheduled'
                            ? 'text-[#B45309]'
                            : 'text-[#B91C1C]'
                      }
                    >
                      {apt.status}
                    </span>
                  </td>
                  <td className="py-3 px-4 text-right text-xs whitespace-nowrap space-x-3">
                    {apt.status !== 'Cancelled' && (
                      <>
                        <button
                          type="button"
                          onClick={() => onDraftReminder(apt.id)}
                          className="font-medium text-[#0E6F78] hover:underline cursor-pointer"
                        >
                          Remind
                        </button>
                        <button
                          type="button"
                          onClick={() => openReschedule(apt)}
                          className="font-medium text-[#435666] hover:text-[#0F1F2E] cursor-pointer"
                        >
                          Reschedule
                        </button>
                        <button
                          type="button"
                          onClick={() => setCancelTarget(apt)}
                          className="font-medium text-[#B91C1C] hover:underline cursor-pointer"
                        >
                          Cancel
                        </button>
                      </>
                    )}
                    {apt.status === 'Cancelled' && (
                      <span className="text-[#647786]">No actions</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {/* Book Appointment Modal */}
      {bookingOpen && (
        <div
          className="fixed inset-0 z-50 bg-[#0F1F2E]/35 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Book appointment"
        >
          <div className="w-full max-w-lg bg-white border border-[#DDE4E8] rounded-lg overflow-hidden">
            <div className="flex items-center justify-between px-6 py-4 border-b border-[#DDE4E8]">
              <div>
                <h3 className="text-base font-semibold text-[#0F1F2E]">
                  {bookingConfirm ? 'Confirm Appointment Booking' : 'Book an Appointment'}
                </h3>
                <p className="text-xs text-[#647786] mt-0.5">
                  Unavailable time slots are locked to prevent duplicate bookings.
                </p>
              </div>
              <button
                type="button"
                onClick={closeBookingModal}
                aria-label="Close booking modal"
                className="p-2 text-[#435666] hover:text-[#0F1F2E] rounded-md cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {!bookingConfirm ? (
              <form onSubmit={handleReviewBooking} className="p-6 space-y-4">
                {bookingError && (
                  <div className="px-3.5 py-2.5 text-xs text-[#B91C1C] bg-[#FEF2F2] border border-[#FECACA] rounded-md">
                    {bookingError}
                  </div>
                )}

                <div>
                  <label className="block text-xs font-medium text-[#435666] mb-1">
                    Patient Name *
                  </label>
                  <input
                    type="text"
                    list="mediadmin-patient-suggestions"
                    value={patientName}
                    onChange={(e) => setPatientName(e.target.value)}
                    placeholder="Select or enter patient name"
                    className="w-full px-3 py-2 text-sm border border-[#CBD5DC] rounded-md focus:border-[#0E6F78] focus:outline-none"
                  />
                  <datalist id="mediadmin-patient-suggestions">
                    {patients.map((p) => (
                      <option key={p.id} value={p.fullName} />
                    ))}
                  </datalist>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-medium text-[#435666] mb-1">
                      Preferred Doctor &amp; Dept *
                    </label>
                    <select
                      value={doctorId}
                      onChange={(e) => {
                        setDoctorId(e.target.value);
                        setTime('');
                      }}
                      className="w-full px-3 py-2 text-sm border border-[#CBD5DC] rounded-md bg-white focus:border-[#0E6F78] focus:outline-none"
                    >
                      {DOCTORS.map((doc) => (
                        <option key={doc.id} value={doc.id}>
                          {doc.name} — {doc.department}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#435666] mb-1">
                      Preferred Date *
                    </label>
                    <input
                      type="date"
                      value={date}
                      min={offsetDate(0)}
                      onChange={(e) => {
                        setDate(e.target.value);
                        setTime('');
                      }}
                      className="w-full px-3 py-2 text-sm border border-[#CBD5DC] rounded-md focus:border-[#0E6F78] focus:outline-none tabular-nums"
                    />
                  </div>
                </div>

                <div>
                  <span className="block text-xs font-medium text-[#435666] mb-2">
                    Available Time Slots *
                  </span>
                  <div className="grid grid-cols-3 gap-2">
                    {selectedDoctor.slots.map((slot) => {
                      const conflict = findSlotConflict(appointments, {
                        doctorId: selectedDoctor.id,
                        date,
                        time: slot,
                      });
                      const isSelected = time === slot;
                      return (
                        <button
                          key={slot}
                          type="button"
                          disabled={Boolean(conflict)}
                          onClick={() => setTime(slot)}
                          className={`py-2 px-2 text-xs font-medium rounded-md border transition-colors tabular-nums ${
                            conflict
                              ? 'bg-[#EFF3F5] border-[#DDE4E8] text-[#94A3B8] cursor-not-allowed'
                              : isSelected
                                ? 'bg-[#0E6F78] border-[#0E6F78] text-white cursor-pointer'
                                : 'bg-white border-[#CBD5DC] text-[#0F1F2E] hover:border-[#0E6F78] cursor-pointer'
                          }`}
                        >
                          {conflict ? `${slot} (Booked)` : slot}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#435666] mb-1">
                    Administrative Visit Reason
                  </label>
                  <input
                    type="text"
                    value={reason}
                    onChange={(e) => setReason(e.target.value)}
                    placeholder="e.g., Annual check-up, follow-up paperwork"
                    className="w-full px-3 py-2 text-sm border border-[#CBD5DC] rounded-md focus:border-[#0E6F78] focus:outline-none"
                  />
                </div>

                <div className="flex justify-end gap-2 pt-3 border-t border-[#DDE4E8]">
                  <button
                    type="button"
                    onClick={closeBookingModal}
                    className="px-4 py-2 text-xs font-medium text-[#435666] bg-white border border-[#DDE4E8] rounded-md hover:bg-[#EFF3F5] cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="px-4 py-2 text-xs font-medium text-white bg-[#0E6F78] rounded-md hover:bg-[#0A5960] cursor-pointer"
                  >
                    Review Booking
                  </button>
                </div>
              </form>
            ) : (
              <div className="p-6 space-y-5">
                <dl className="divide-y divide-[#DDE4E8] border-y border-[#DDE4E8] text-sm">
                  <div className="flex justify-between py-2.5">
                    <dt className="text-[#647786]">Patient</dt>
                    <dd className="font-medium text-[#0F1F2E]">{patientName}</dd>
                  </div>
                  <div className="flex justify-between py-2.5">
                    <dt className="text-[#647786]">Doctor &amp; Department</dt>
                    <dd className="font-medium text-[#0F1F2E]">
                      {selectedDoctor.name} ({selectedDoctor.department})
                    </dd>
                  </div>
                  <div className="flex justify-between py-2.5">
                    <dt className="text-[#647786]">Date &amp; Time</dt>
                    <dd className="font-medium text-[#0F1F2E] tabular-nums">
                      {formatShortDate(date)} at {time}
                    </dd>
                  </div>
                  <div className="flex justify-between py-2.5">
                    <dt className="text-[#647786]">Location</dt>
                    <dd className="text-[#0F1F2E]">{selectedDoctor.room}</dd>
                  </div>
                  <div className="flex justify-between py-2.5">
                    <dt className="text-[#647786]">Estimated Fee</dt>
                    <dd className="text-[#0F1F2E] font-mono tabular-nums">
                      ${selectedDoctor.consultationFee}.00
                    </dd>
                  </div>
                </dl>
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setBookingConfirm(false)}
                    className="px-4 py-2 text-xs font-medium text-[#435666] bg-white border border-[#DDE4E8] rounded-md hover:bg-[#EFF3F5] cursor-pointer"
                  >
                    Back to Edit
                  </button>
                  <button
                    type="button"
                    onClick={handleConfirmBooking}
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-[#0E6F78] rounded-md hover:bg-[#0A5960] cursor-pointer"
                  >
                    <Check className="h-3.5 w-3.5" aria-hidden="true" />
                    Confirm Appointment
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Reschedule Modal */}
      {rescheduleTarget && (
        <div
          className="fixed inset-0 z-50 bg-[#0F1F2E]/35 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Reschedule appointment"
        >
          <div className="w-full max-w-md bg-white border border-[#DDE4E8] rounded-lg overflow-hidden">
            <div className="flex items-center justify-between px-6 py-4 border-b border-[#DDE4E8]">
              <div>
                <h3 className="text-base font-semibold text-[#0F1F2E]">Reschedule Appointment</h3>
                <p className="text-xs text-[#647786] mt-0.5 tabular-nums">
                  Current: {rescheduleTarget.id} · {rescheduleTarget.patientName} ·{' '}
                  {formatShortDate(rescheduleTarget.date)} at {rescheduleTarget.time}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setRescheduleTarget(null)}
                aria-label="Close reschedule modal"
                className="p-2 text-[#435666] hover:text-[#0F1F2E] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="p-6 space-y-4">
              {rescheduleError && (
                <div className="px-3.5 py-2 text-xs text-[#B91C1C] bg-[#FEF2F2] border border-[#FECACA] rounded-md">
                  {rescheduleError}
                </div>
              )}
              <div>
                <label className="block text-xs font-medium text-[#435666] mb-1">New Date</label>
                <input
                  type="date"
                  min={offsetDate(0)}
                  value={rescheduleDate}
                  onChange={(e) => {
                    setRescheduleDate(e.target.value);
                    setRescheduleTime('');
                  }}
                  className="w-full px-3 py-2 text-sm border border-[#CBD5DC] rounded-md focus:border-[#0E6F78] focus:outline-none tabular-nums"
                />
              </div>
              <div>
                <span className="block text-xs font-medium text-[#435666] mb-2">
                  Select New Slot ({rescheduleTarget.doctorName})
                </span>
                <div className="grid grid-cols-3 gap-2">
                  {(DOCTORS.find((d) => d.id === rescheduleTarget.doctorId)?.slots ?? []).map(
                    (slot) => {
                      const conflict = findSlotConflict(appointments, {
                        doctorId: rescheduleTarget.doctorId,
                        date: rescheduleDate,
                        time: slot,
                        excludeAppointmentId: rescheduleTarget.id,
                      });
                      const isSelected = rescheduleTime === slot;
                      return (
                        <button
                          key={slot}
                          type="button"
                          disabled={Boolean(conflict)}
                          onClick={() => setRescheduleTime(slot)}
                          className={`py-2 px-2 text-xs font-medium rounded-md border tabular-nums ${
                            conflict
                              ? 'bg-[#EFF3F5] border-[#DDE4E8] text-[#94A3B8] cursor-not-allowed'
                              : isSelected
                                ? 'bg-[#0E6F78] border-[#0E6F78] text-white cursor-pointer'
                                : 'bg-white border-[#CBD5DC] text-[#0F1F2E] hover:border-[#0E6F78] cursor-pointer'
                          }`}
                        >
                          {conflict ? 'Booked' : slot}
                        </button>
                      );
                    },
                  )}
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-3 border-t border-[#DDE4E8]">
                <button
                  type="button"
                  onClick={() => setRescheduleTarget(null)}
                  className="px-4 py-2 text-xs font-medium text-[#435666] border border-[#DDE4E8] rounded-md cursor-pointer"
                >
                  Keep Current
                </button>
                <button
                  type="button"
                  onClick={handleConfirmReschedule}
                  className="px-4 py-2 text-xs font-medium text-white bg-[#0E6F78] rounded-md hover:bg-[#0A5960] cursor-pointer"
                >
                  Confirm Change
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Cancel Appointment Confirmation Modal */}
      {cancelTarget && (
        <div
          className="fixed inset-0 z-50 bg-[#0F1F2E]/35 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Cancel appointment"
        >
          <div className="w-full max-w-md bg-white border border-[#DDE4E8] rounded-lg overflow-hidden">
            <div className="px-6 py-4 border-b border-[#DDE4E8]">
              <h3 className="text-base font-semibold text-[#0F1F2E]">Confirm Cancellation</h3>
              <p className="text-xs text-[#647786] mt-0.5 tabular-nums">
                {cancelTarget.id} · {cancelTarget.patientName} · {cancelTarget.doctorName}
              </p>
            </div>
            <div className="p-6 space-y-4">
              <p className="text-sm text-[#435666]">
                Are you sure you want to cancel this appointment scheduled for{' '}
                <strong className="text-[#0F1F2E] tabular-nums">
                  {formatShortDate(cancelTarget.date)} at {cancelTarget.time}
                </strong>
                ? The slot will be released immediately.
              </p>
              <div>
                <label className="block text-xs font-medium text-[#435666] mb-1">
                  Cancellation Reason (optional)
                </label>
                <input
                  type="text"
                  value={cancelReason}
                  onChange={(e) => setCancelReason(e.target.value)}
                  placeholder="e.g., Schedule conflict"
                  className="w-full px-3 py-2 text-sm border border-[#CBD5DC] rounded-md focus:border-[#0E6F78] focus:outline-none"
                />
              </div>
              <div className="flex justify-end gap-2 pt-3 border-t border-[#DDE4E8]">
                <button
                  type="button"
                  onClick={() => setCancelTarget(null)}
                  className="px-4 py-2 text-xs font-medium text-[#435666] border border-[#DDE4E8] rounded-md cursor-pointer"
                >
                  Keep Appointment
                </button>
                <button
                  type="button"
                  onClick={handleConfirmCancel}
                  className="px-4 py-2 text-xs font-medium text-white bg-[#B91C1C] rounded-md hover:bg-[#991B1B] cursor-pointer"
                >
                  Confirm Cancellation
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
