import { useMemo, useState } from 'react';
import { Check, Plus, Search, X } from 'lucide-react';
import type { Appointment, InsuranceRecord, PatientRecord } from '../types';
import { formatShortDate, validatePatientInput } from '../lib/validation';

interface PatientsViewProps {
  patients: PatientRecord[];
  appointments: Appointment[];
  insurance: InsuranceRecord[];
  onRegisterPatient: (data: {
    fullName: string;
    age: number;
    dob: string;
    phone: string;
    email: string;
    address: string;
    emergencyContact: string;
  }) => void;
  onBookForPatient: (patientName: string) => void;
}

const EMPTY_FORM = {
  fullName: '',
  age: '',
  dob: '',
  phone: '',
  email: '',
  address: '',
  emergencyContact: '',
};

export function PatientsView({
  patients,
  appointments,
  insurance,
  onRegisterPatient,
  onBookForPatient,
}: PatientsViewProps) {
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'Verified' | 'Pending Review'>('all');
  const [showModal, setShowModal] = useState(false);
  const [confirmStep, setConfirmStep] = useState(false);
  const [form, setForm] = useState(EMPTY_FORM);
  const [errors, setErrors] = useState<string[]>([]);
  const [selectedPatient, setSelectedPatient] = useState<PatientRecord | null>(null);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return patients.filter((p) => {
      if (statusFilter !== 'all' && p.verificationStatus !== statusFilter) return false;
      if (!q) return true;
      return (
        p.fullName.toLowerCase().includes(q) ||
        p.mrn.toLowerCase().includes(q) ||
        p.email.toLowerCase().includes(q) ||
        p.phone.toLowerCase().includes(q)
      );
    });
  }, [patients, query, statusFilter]);

  function openNewModal() {
    setForm(EMPTY_FORM);
    setErrors([]);
    setConfirmStep(false);
    setShowModal(true);
  }

  function handleValidateAndReview(e: React.FormEvent) {
    e.preventDefault();
    const validationErrors = validatePatientInput(form);
    if (validationErrors.length > 0) {
      setErrors(validationErrors);
      return;
    }
    setErrors([]);
    setConfirmStep(true);
  }

  function handleConfirmSave() {
    onRegisterPatient({
      fullName: form.fullName.trim(),
      age: Number(form.age),
      dob: form.dob.trim(),
      phone: form.phone.trim(),
      email: form.email.trim(),
      address: form.address.trim(),
      emergencyContact: form.emergencyContact.trim(),
    });
    setShowModal(false);
    setConfirmStep(false);
    setForm(EMPTY_FORM);
  }

  return (
    <div className="p-5 sm:p-7 max-w-[1280px] mx-auto space-y-6">
      {/* Header Row */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-semibold text-[#0F1F2E]">Patient Directory</h2>
          <p className="text-sm text-[#435666] mt-0.5">
            Register new patients with field validation and confirmation before saving records.
          </p>
        </div>
        <button
          type="button"
          onClick={openNewModal}
          className="inline-flex items-center justify-center gap-1.5 px-4 py-2 text-sm font-medium text-white bg-[#0E6F78] rounded-md hover:bg-[#0A5960] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          Register Patient
        </button>
      </div>

      {/* Filter Toolbar */}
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
            placeholder="Search name, MRN, phone, or email..."
            className="w-full pl-9 pr-3 py-2 text-sm bg-white border border-[#DDE4E8] rounded-md text-[#0F1F2E] placeholder:text-[#647786] focus:border-[#0E6F78] focus:outline-none"
          />
        </div>

        <div className="flex items-center gap-1 p-1 bg-[#EFF3F5] rounded-md w-fit">
          {(['all', 'Verified', 'Pending Review'] as const).map((tab) => (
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
              {tab === 'all' ? 'All Patients' : tab}
            </button>
          ))}
        </div>
      </div>

      {/* Patient Table */}
      <div className="bg-white border border-[#DDE4E8] rounded-lg overflow-x-auto">
        {filtered.length === 0 ? (
          <div className="py-12 px-6 text-center">
            <p className="text-sm font-medium text-[#0F1F2E]">No matching patients found</p>
            <p className="text-xs text-[#647786] mt-1">
              Try adjusting your search or register a new patient record.
            </p>
            <button
              type="button"
              onClick={openNewModal}
              className="mt-4 px-4 py-2 text-xs font-medium text-white bg-[#0E6F78] rounded-md hover:bg-[#0A5960] transition-colors cursor-pointer"
            >
              Register First Patient
            </button>
          </div>
        ) : (
          <table className="w-full text-left border-collapse min-w-[760px]">
            <thead>
              <tr className="border-b border-[#DDE4E8] text-xs font-medium text-[#647786] bg-[#FAFBFB]">
                <th className="py-2.5 px-4">MRN</th>
                <th className="py-2.5 px-4">Patient Name</th>
                <th className="py-2.5 px-4">Age</th>
                <th className="py-2.5 px-4">Contact</th>
                <th className="py-2.5 px-4">Insurance</th>
                <th className="py-2.5 px-4">Status</th>
                <th className="py-2.5 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#DDE4E8] text-sm">
              {filtered.map((patient) => {
                const ins = insurance.find(
                  (i) =>
                    i.patientId === patient.id ||
                    i.patientName.toLowerCase() === patient.fullName.toLowerCase(),
                );
                return (
                  <tr
                    key={patient.id}
                    className="hover:bg-[#F8FAFB] transition-colors"
                  >
                    <td className="py-3 px-4 font-mono text-xs text-[#435666] tabular-nums whitespace-nowrap">
                      {patient.mrn}
                    </td>
                    <td className="py-3 px-4">
                      <button
                        type="button"
                        onClick={() => setSelectedPatient(patient)}
                        className="font-medium text-[#0F1F2E] hover:text-[#0E6F78] text-left cursor-pointer"
                      >
                        {patient.fullName}
                      </button>
                      <div className="text-xs text-[#647786]">
                        Registered {formatShortDate(patient.createdAt)}
                      </div>
                    </td>
                    <td className="py-3 px-4 text-[#435666] tabular-nums">{patient.age}</td>
                    <td className="py-3 px-4 text-xs text-[#435666]">
                      <div className="tabular-nums">{patient.phone}</div>
                      <div className="text-[#647786]">{patient.email}</div>
                    </td>
                    <td className="py-3 px-4 text-xs text-[#435666]">
                      {ins ? (
                        <div>
                          <span className="text-[#0F1F2E]">{ins.providerName}</span>
                          {ins.status !== 'Complete' && (
                            <span className="text-[#B45309]"> · Missing details</span>
                          )}
                        </div>
                      ) : (
                        <span className="text-[#647786]">Not on file</span>
                      )}
                    </td>
                    <td className="py-3 px-4 text-xs font-medium whitespace-nowrap">
                      <span
                        className={
                          patient.verificationStatus === 'Verified'
                            ? 'text-[#15803D]'
                            : 'text-[#B45309]'
                        }
                      >
                        {patient.verificationStatus}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => setSelectedPatient(patient)}
                        className="text-xs font-medium text-[#0E6F78] hover:underline mr-3 cursor-pointer"
                      >
                        Details
                      </button>
                      <button
                        type="button"
                        onClick={() => onBookForPatient(patient.fullName)}
                        className="text-xs font-medium text-[#435666] hover:text-[#0F1F2E] cursor-pointer"
                      >
                        Book Visit
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>

      {/* Patient Detail Drawer */}
      {selectedPatient && (
        <div
          className="fixed inset-0 z-50 bg-[#0F1F2E]/30 flex justify-end"
          role="dialog"
          aria-modal="true"
          aria-label="Patient details"
        >
          <div className="w-full max-w-md bg-white h-full border-l border-[#DDE4E8] flex flex-col">
            <div className="flex items-center justify-between px-6 py-4 border-b border-[#DDE4E8]">
              <div>
                <div className="font-mono text-xs text-[#647786]">{selectedPatient.mrn}</div>
                <h3 className="text-base font-semibold text-[#0F1F2E]">
                  {selectedPatient.fullName}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setSelectedPatient(null)}
                aria-label="Close patient details"
                className="p-2 text-[#435666] hover:text-[#0F1F2E] rounded-md cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-6 space-y-6 text-sm">
              <dl className="divide-y divide-[#DDE4E8] border-y border-[#DDE4E8]">
                <div className="flex justify-between py-2.5">
                  <dt className="text-[#647786]">Age</dt>
                  <dd className="text-[#0F1F2E] tabular-nums">{selectedPatient.age}</dd>
                </div>
                <div className="flex justify-between py-2.5">
                  <dt className="text-[#647786]">Date of Birth</dt>
                  <dd className="text-[#0F1F2E] tabular-nums">
                    {selectedPatient.dob || 'Not provided'}
                  </dd>
                </div>
                <div className="flex justify-between py-2.5">
                  <dt className="text-[#647786]">Phone</dt>
                  <dd className="text-[#0F1F2E] tabular-nums">{selectedPatient.phone}</dd>
                </div>
                <div className="flex justify-between py-2.5">
                  <dt className="text-[#647786]">Email</dt>
                  <dd className="text-[#0F1F2E]">{selectedPatient.email}</dd>
                </div>
                <div className="py-2.5">
                  <dt className="text-[#647786] mb-1">Address</dt>
                  <dd className="text-[#0F1F2E]">
                    {selectedPatient.address || 'Not provided'}
                  </dd>
                </div>
                <div className="py-2.5">
                  <dt className="text-[#647786] mb-1">Emergency Contact</dt>
                  <dd className="text-[#0F1F2E]">
                    {selectedPatient.emergencyContact || 'Not provided'}
                  </dd>
                </div>
              </dl>

              <div>
                <h4 className="text-xs font-semibold text-[#0F1F2E] mb-2">
                  Linked Appointments
                </h4>
                {(() => {
                  const linked = appointments.filter(
                    (a) =>
                      a.patientId === selectedPatient.id ||
                      a.patientName.toLowerCase() === selectedPatient.fullName.toLowerCase(),
                  );
                  if (linked.length === 0) {
                    return <p className="text-xs text-[#647786]">No appointments on file.</p>;
                  }
                  return (
                    <div className="divide-y divide-[#DDE4E8] border-y border-[#DDE4E8]">
                      {linked.map((apt) => (
                        <div key={apt.id} className="py-2.5 text-xs">
                          <div className="flex justify-between font-medium text-[#0F1F2E]">
                            <span>{apt.doctorName}</span>
                            <span>{apt.status}</span>
                          </div>
                          <div className="text-[#647786] mt-0.5 tabular-nums">
                            {apt.department} · {formatShortDate(apt.date)} at {apt.time}
                          </div>
                        </div>
                      ))}
                    </div>
                  );
                })()}
              </div>
            </div>
            <div className="px-6 py-4 border-t border-[#DDE4E8] flex justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  const name = selectedPatient.fullName;
                  setSelectedPatient(null);
                  onBookForPatient(name);
                }}
                className="px-4 py-2 text-xs font-medium text-white bg-[#0E6F78] rounded-md hover:bg-[#0A5960] transition-colors cursor-pointer"
              >
                Book Appointment
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Registration Modal with Confirmation Step */}
      {showModal && (
        <div
          className="fixed inset-0 z-50 bg-[#0F1F2E]/35 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Register new patient"
        >
          <div className="w-full max-w-lg bg-white border border-[#DDE4E8] rounded-lg overflow-hidden">
            <div className="flex items-center justify-between px-6 py-4 border-b border-[#DDE4E8]">
              <div>
                <h3 className="text-base font-semibold text-[#0F1F2E]">
                  {confirmStep ? 'Confirm Patient Registration' : 'New Patient Registration'}
                </h3>
                <p className="text-xs text-[#647786] mt-0.5">
                  {confirmStep
                    ? 'Review all validated details before saving this record.'
                    : 'Collect essential contact details only. Do not request passwords or OTPs.'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowModal(false)}
                aria-label="Close registration modal"
                className="p-2 text-[#435666] hover:text-[#0F1F2E] rounded-md cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {!confirmStep ? (
              <form onSubmit={handleValidateAndReview} className="p-6 space-y-4">
                {errors.length > 0 && (
                  <div className="px-3.5 py-2.5 text-xs text-[#B91C1C] bg-[#FEF2F2] border border-[#FECACA] rounded-md space-y-1">
                    {errors.map((err) => (
                      <div key={err}>{err}</div>
                    ))}
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-medium text-[#435666] mb-1">
                      Full Name *
                    </label>
                    <input
                      type="text"
                      value={form.fullName}
                      onChange={(e) => setForm({ ...form, fullName: e.target.value })}
                      placeholder="e.g., Jordan Rivera"
                      className="w-full px-3 py-2 text-sm border border-[#CBD5DC] rounded-md focus:border-[#0E6F78] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#435666] mb-1">Age *</label>
                    <input
                      type="number"
                      min={0}
                      max={120}
                      value={form.age}
                      onChange={(e) => setForm({ ...form, age: e.target.value })}
                      placeholder="36"
                      className="w-full px-3 py-2 text-sm border border-[#CBD5DC] rounded-md focus:border-[#0E6F78] focus:outline-none tabular-nums"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-medium text-[#435666] mb-1">
                      Contact Number *
                    </label>
                    <input
                      type="tel"
                      value={form.phone}
                      onChange={(e) => setForm({ ...form, phone: e.target.value })}
                      placeholder="(555) 201-4432"
                      className="w-full px-3 py-2 text-sm border border-[#CBD5DC] rounded-md focus:border-[#0E6F78] focus:outline-none tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#435666] mb-1">
                      Email Address *
                    </label>
                    <input
                      type="email"
                      value={form.email}
                      onChange={(e) => setForm({ ...form, email: e.target.value })}
                      placeholder="jordan@example.com"
                      className="w-full px-3 py-2 text-sm border border-[#CBD5DC] rounded-md focus:border-[#0E6F78] focus:outline-none"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-medium text-[#435666] mb-1">
                      Date of Birth
                    </label>
                    <input
                      type="date"
                      value={form.dob}
                      onChange={(e) => setForm({ ...form, dob: e.target.value })}
                      className="w-full px-3 py-2 text-sm border border-[#CBD5DC] rounded-md focus:border-[#0E6F78] focus:outline-none tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#435666] mb-1">
                      Emergency Contact
                    </label>
                    <input
                      type="text"
                      value={form.emergencyContact}
                      onChange={(e) => setForm({ ...form, emergencyContact: e.target.value })}
                      placeholder="Name · Phone"
                      className="w-full px-3 py-2 text-sm border border-[#CBD5DC] rounded-md focus:border-[#0E6F78] focus:outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#435666] mb-1">
                    Mailing Address
                  </label>
                  <input
                    type="text"
                    value={form.address}
                    onChange={(e) => setForm({ ...form, address: e.target.value })}
                    placeholder="Street address, apartment, city"
                    className="w-full px-3 py-2 text-sm border border-[#CBD5DC] rounded-md focus:border-[#0E6F78] focus:outline-none"
                  />
                </div>

                <div className="flex justify-end gap-2 pt-3 border-t border-[#DDE4E8]">
                  <button
                    type="button"
                    onClick={() => setShowModal(false)}
                    className="px-4 py-2 text-xs font-medium text-[#435666] bg-white border border-[#DDE4E8] rounded-md hover:bg-[#EFF3F5] cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="px-4 py-2 text-xs font-medium text-white bg-[#0E6F78] rounded-md hover:bg-[#0A5960] cursor-pointer"
                  >
                    Review &amp; Confirm
                  </button>
                </div>
              </form>
            ) : (
              <div className="p-6 space-y-5">
                <dl className="divide-y divide-[#DDE4E8] border-y border-[#DDE4E8] text-sm">
                  <div className="flex justify-between py-2.5">
                    <dt className="text-[#647786]">Full Name</dt>
                    <dd className="font-medium text-[#0F1F2E]">{form.fullName}</dd>
                  </div>
                  <div className="flex justify-between py-2.5">
                    <dt className="text-[#647786]">Age</dt>
                    <dd className="font-medium text-[#0F1F2E] tabular-nums">{form.age}</dd>
                  </div>
                  <div className="flex justify-between py-2.5">
                    <dt className="text-[#647786]">Phone</dt>
                    <dd className="font-medium text-[#0F1F2E] tabular-nums">{form.phone}</dd>
                  </div>
                  <div className="flex justify-between py-2.5">
                    <dt className="text-[#647786]">Email</dt>
                    <dd className="font-medium text-[#0F1F2E]">{form.email}</dd>
                  </div>
                  {form.dob && (
                    <div className="flex justify-between py-2.5">
                      <dt className="text-[#647786]">Date of Birth</dt>
                      <dd className="text-[#0F1F2E] tabular-nums">{form.dob}</dd>
                    </div>
                  )}
                  {form.address && (
                    <div className="flex justify-between py-2.5 gap-4">
                      <dt className="text-[#647786] shrink-0">Address</dt>
                      <dd className="text-[#0F1F2E] text-right">{form.address}</dd>
                    </div>
                  )}
                  {form.emergencyContact && (
                    <div className="flex justify-between py-2.5 gap-4">
                      <dt className="text-[#647786] shrink-0">Emergency Contact</dt>
                      <dd className="text-[#0F1F2E] text-right">{form.emergencyContact}</dd>
                    </div>
                  )}
                </dl>

                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setConfirmStep(false)}
                    className="px-4 py-2 text-xs font-medium text-[#435666] bg-white border border-[#DDE4E8] rounded-md hover:bg-[#EFF3F5] cursor-pointer"
                  >
                    Back to Edit
                  </button>
                  <button
                    type="button"
                    onClick={handleConfirmSave}
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-[#0E6F78] rounded-md hover:bg-[#0A5960] cursor-pointer"
                  >
                    <Check className="h-3.5 w-3.5" aria-hidden="true" />
                    Confirm &amp; Save Record
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
