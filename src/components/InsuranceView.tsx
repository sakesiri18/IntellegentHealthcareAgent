import { useState } from 'react';
import { Check, Plus, ShieldAlert, X } from 'lucide-react';
import type { InsuranceRecord, PatientRecord } from '../types';
import { computeInsuranceCompleteness } from '../lib/validation';

interface InsuranceViewProps {
  insurance: InsuranceRecord[];
  patients: PatientRecord[];
  onSaveInsurance: (record: {
    id?: string;
    patientName: string;
    providerName: string;
    policyNumber: string;
    groupNumber: string;
    subscriberName: string;
    relationship: string;
    effectiveDate: string;
    copayEstimate: string;
  }) => void;
  onCreateEscalation: (data: {
    category: 'Insurance';
    priority: 'Standard' | 'High';
    patientName: string;
    subject: string;
    details: string;
  }) => void;
}

const EMPTY_INSURANCE = {
  id: '',
  patientName: '',
  providerName: '',
  policyNumber: '',
  groupNumber: '',
  subscriberName: '',
  relationship: 'Self',
  effectiveDate: '',
  copayEstimate: '',
};

export function InsuranceView({
  insurance,
  patients,
  onSaveInsurance,
  onCreateEscalation,
}: InsuranceViewProps) {
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState(EMPTY_INSURANCE);
  const [escalateTarget, setEscalateTarget] = useState<InsuranceRecord | null>(null);
  const [escalateQuestion, setEscalateQuestion] = useState('');

  const completeness = computeInsuranceCompleteness(form);

  function openNew() {
    setForm(EMPTY_INSURANCE);
    setModalOpen(true);
  }

  function openEdit(rec: InsuranceRecord) {
    setForm({
      id: rec.id,
      patientName: rec.patientName,
      providerName: rec.providerName,
      policyNumber: rec.policyNumber,
      groupNumber: rec.groupNumber,
      subscriberName: rec.subscriberName,
      relationship: rec.relationship,
      effectiveDate: rec.effectiveDate,
      copayEstimate: rec.copayEstimate,
    });
    setModalOpen(true);
  }

  function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (!form.patientName.trim()) return;
    onSaveInsurance({
      id: form.id || undefined,
      patientName: form.patientName.trim(),
      providerName: form.providerName.trim(),
      policyNumber: form.policyNumber.trim(),
      groupNumber: form.groupNumber.trim(),
      subscriberName: form.subscriberName.trim(),
      relationship: form.relationship,
      effectiveDate: form.effectiveDate,
      copayEstimate: form.copayEstimate.trim() || 'Pending verification',
    });
    setModalOpen(false);
  }

  function handleEscalateSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!escalateTarget || !escalateQuestion.trim()) return;
    onCreateEscalation({
      category: 'Insurance',
      priority: 'High',
      patientName: escalateTarget.patientName,
      subject: `Insurance inquiry — ${escalateTarget.providerName} (${escalateTarget.policyNumber || 'No policy'})`,
      details: escalateQuestion.trim(),
    });
    setEscalateTarget(null);
    setEscalateQuestion('');
  }

  return (
    <div className="p-5 sm:p-7 max-w-[1280px] mx-auto space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-semibold text-[#0F1F2E]">Insurance Records</h2>
          <p className="text-sm text-[#435666] mt-0.5">
            Collect policy details, identify missing required fields, and route complex coverage questions to hospital staff.
          </p>
        </div>
        <button
          type="button"
          onClick={openNew}
          className="inline-flex items-center justify-center gap-1.5 px-4 py-2 text-sm font-medium text-white bg-[#0E6F78] rounded-md hover:bg-[#0A5960] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          Add Insurance
        </button>
      </div>

      {/* Checklist Guidance Strip */}
      <div className="bg-white border border-[#DDE4E8] rounded-lg px-5 py-4 flex flex-col md:flex-row md:items-center justify-between gap-3 text-xs">
        <div className="text-[#435666]">
          <span className="font-semibold text-[#0F1F2E]">Standard administrative requirements: </span>
          Insurance provider · Policy number · Employer group number · Primary subscriber name · Photo ID at check-in
        </div>
        <div className="text-[#647786] shrink-0">
          Prior authorizations and denials are handled by staff.
        </div>
      </div>

      {/* Insurance Table */}
      <div className="bg-white border border-[#DDE4E8] rounded-lg overflow-x-auto">
        {insurance.length === 0 ? (
          <div className="py-12 px-6 text-center text-sm text-[#647786]">
            No insurance records on file yet.
          </div>
        ) : (
          <table className="w-full text-left border-collapse min-w-[820px]">
            <thead>
              <tr className="border-b border-[#DDE4E8] text-xs font-medium text-[#647786] bg-[#FAFBFB]">
                <th className="py-2.5 px-4">Patient</th>
                <th className="py-2.5 px-4">Provider</th>
                <th className="py-2.5 px-4">Policy / Group</th>
                <th className="py-2.5 px-4">Subscriber</th>
                <th className="py-2.5 px-4">Status &amp; Missing Info</th>
                <th className="py-2.5 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#DDE4E8] text-sm">
              {insurance.map((rec) => (
                <tr key={rec.id} className="hover:bg-[#F8FAFB] transition-colors">
                  <td className="py-3 px-4 font-medium text-[#0F1F2E]">{rec.patientName}</td>
                  <td className="py-3 px-4">
                    <div className="text-[#0F1F2E]">{rec.providerName || '—'}</div>
                    <div className="text-xs text-[#647786]">{rec.copayEstimate}</div>
                  </td>
                  <td className="py-3 px-4 font-mono text-xs text-[#435666] tabular-nums">
                    <div>{rec.policyNumber || 'Missing policy #'}</div>
                    <div className="text-[#647786]">
                      {rec.groupNumber || 'Missing group #'}
                    </div>
                  </td>
                  <td className="py-3 px-4 text-xs text-[#435666]">
                    <div>{rec.subscriberName || 'Missing'}</div>
                    <div className="text-[#647786]">{rec.relationship}</div>
                  </td>
                  <td className="py-3 px-4 text-xs">
                    <div
                      className={`font-medium ${
                        rec.status === 'Complete' ? 'text-[#15803D]' : 'text-[#B45309]'
                      }`}
                    >
                      {rec.status}
                    </div>
                    {rec.missingFields.length > 0 && (
                      <div className="text-[#647786] mt-0.5">
                        Missing: {rec.missingFields.join(', ')}
                      </div>
                    )}
                  </td>
                  <td className="py-3 px-4 text-right text-xs whitespace-nowrap space-x-3">
                    <button
                      type="button"
                      onClick={() => openEdit(rec)}
                      className="font-medium text-[#0E6F78] hover:underline cursor-pointer"
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => setEscalateTarget(rec)}
                      className="font-medium text-[#435666] hover:text-[#0F1F2E] cursor-pointer"
                    >
                      Refer to Staff
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {/* Add / Edit Insurance Modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 bg-[#0F1F2E]/35 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Insurance details form"
        >
          <div className="w-full max-w-lg bg-white border border-[#DDE4E8] rounded-lg overflow-hidden">
            <div className="flex items-center justify-between px-6 py-4 border-b border-[#DDE4E8]">
              <div>
                <h3 className="text-base font-semibold text-[#0F1F2E]">
                  {form.id ? 'Update Insurance Information' : 'Collect Insurance Information'}
                </h3>
                <p className="text-xs text-[#647786] mt-0.5">
                  Missing fields are automatically flagged for follow-up.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                aria-label="Close insurance modal"
                className="p-2 text-[#435666] hover:text-[#0F1F2E] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleSave} className="p-6 space-y-4">
              <div>
                <label className="block text-xs font-medium text-[#435666] mb-1">
                  Patient Name *
                </label>
                <input
                  type="text"
                  required
                  list="insurance-patient-list"
                  value={form.patientName}
                  onChange={(e) => setForm({ ...form, patientName: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-[#CBD5DC] rounded-md focus:border-[#0E6F78] focus:outline-none"
                />
                <datalist id="insurance-patient-list">
                  {patients.map((p) => (
                    <option key={p.id} value={p.fullName} />
                  ))}
                </datalist>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-[#435666] mb-1">
                    Insurance Provider
                  </label>
                  <input
                    type="text"
                    value={form.providerName}
                    onChange={(e) => setForm({ ...form, providerName: e.target.value })}
                    placeholder="e.g., BlueCross Shield"
                    className="w-full px-3 py-2 text-sm border border-[#CBD5DC] rounded-md focus:border-[#0E6F78] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#435666] mb-1">
                    Policy Number
                  </label>
                  <input
                    type="text"
                    value={form.policyNumber}
                    onChange={(e) => setForm({ ...form, policyNumber: e.target.value })}
                    placeholder="e.g., BCS-88412093"
                    className="w-full px-3 py-2 text-sm font-mono border border-[#CBD5DC] rounded-md focus:border-[#0E6F78] focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-[#435666] mb-1">
                    Group Number
                  </label>
                  <input
                    type="text"
                    value={form.groupNumber}
                    onChange={(e) => setForm({ ...form, groupNumber: e.target.value })}
                    placeholder="e.g., GRP-44021"
                    className="w-full px-3 py-2 text-sm font-mono border border-[#CBD5DC] rounded-md focus:border-[#0E6F78] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#435666] mb-1">
                    Primary Subscriber Name
                  </label>
                  <input
                    type="text"
                    value={form.subscriberName}
                    onChange={(e) => setForm({ ...form, subscriberName: e.target.value })}
                    placeholder="Full name on policy"
                    className="w-full px-3 py-2 text-sm border border-[#CBD5DC] rounded-md focus:border-[#0E6F78] focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-medium text-[#435666] mb-1">
                    Relationship
                  </label>
                  <select
                    value={form.relationship}
                    onChange={(e) => setForm({ ...form, relationship: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-[#CBD5DC] rounded-md bg-white focus:border-[#0E6F78] focus:outline-none"
                  >
                    <option value="Self">Self</option>
                    <option value="Spouse">Spouse</option>
                    <option value="Child">Child</option>
                    <option value="Dependent">Dependent</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#435666] mb-1">
                    Effective Date
                  </label>
                  <input
                    type="date"
                    value={form.effectiveDate}
                    onChange={(e) => setForm({ ...form, effectiveDate: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-[#CBD5DC] rounded-md focus:border-[#0E6F78] focus:outline-none tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#435666] mb-1">
                    Copay Note
                  </label>
                  <input
                    type="text"
                    value={form.copayEstimate}
                    onChange={(e) => setForm({ ...form, copayEstimate: e.target.value })}
                    placeholder="$35 specialist"
                    className="w-full px-3 py-2 text-sm border border-[#CBD5DC] rounded-md focus:border-[#0E6F78] focus:outline-none"
                  />
                </div>
              </div>

              {completeness.missingFields.length > 0 ? (
                <div className="text-xs text-[#B45309] bg-[#FFFBEB] border border-[#FDE68A] rounded-md px-3.5 py-2.5">
                  Will be saved as Missing Details: {completeness.missingFields.join(', ')}.
                </div>
              ) : (
                <div className="flex items-center gap-1.5 text-xs text-[#15803D]">
                  <Check className="h-3.5 w-3.5" aria-hidden="true" />
                  All required administrative fields provided.
                </div>
              )}

              <div className="flex justify-end gap-2 pt-3 border-t border-[#DDE4E8]">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 text-xs font-medium text-[#435666] border border-[#DDE4E8] rounded-md cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-xs font-medium text-white bg-[#0E6F78] rounded-md hover:bg-[#0A5960] cursor-pointer"
                >
                  Confirm &amp; Save
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Escalate Complex Insurance Question Modal */}
      {escalateTarget && (
        <div
          className="fixed inset-0 z-50 bg-[#0F1F2E]/35 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Refer insurance question to staff"
        >
          <div className="w-full max-w-md bg-white border border-[#DDE4E8] rounded-lg overflow-hidden">
            <div className="flex items-center justify-between px-6 py-4 border-b border-[#DDE4E8]">
              <div className="flex items-center gap-2">
                <ShieldAlert className="h-4 w-4 text-[#B45309]" aria-hidden="true" />
                <h3 className="text-base font-semibold text-[#0F1F2E]">Refer to Insurance Staff</h3>
              </div>
              <button
                type="button"
                onClick={() => setEscalateTarget(null)}
                aria-label="Close escalation modal"
                className="p-2 text-[#435666] hover:text-[#0F1F2E] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleEscalateSubmit} className="p-6 space-y-4">
              <p className="text-xs text-[#435666]">
                Complex questions such as coverage limits, prior authorizations, or claim denials are routed directly to hospital insurance specialists.
              </p>
              <div className="text-xs text-[#0F1F2E] font-medium">
                {escalateTarget.patientName} · {escalateTarget.providerName}
              </div>
              <div>
                <label className="block text-xs font-medium text-[#435666] mb-1">
                  Describe the question or issue *
                </label>
                <textarea
                  rows={3}
                  required
                  value={escalateQuestion}
                  onChange={(e) => setEscalateQuestion(e.target.value)}
                  placeholder="e.g., Need prior authorization check for upcoming imaging visit."
                  className="w-full px-3 py-2 text-sm border border-[#CBD5DC] rounded-md focus:border-[#0E6F78] focus:outline-none"
                />
              </div>
              <div className="flex justify-end gap-2 pt-3 border-t border-[#DDE4E8]">
                <button
                  type="button"
                  onClick={() => setEscalateTarget(null)}
                  className="px-4 py-2 text-xs font-medium text-[#435666] border border-[#DDE4E8] rounded-md cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-xs font-medium text-white bg-[#0E6F78] rounded-md hover:bg-[#0A5960] cursor-pointer"
                >
                  Submit Referral
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
