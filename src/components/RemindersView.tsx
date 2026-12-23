import { useState } from 'react';
import { AlertTriangle, Check, Copy, Send, Sparkles } from 'lucide-react';
import type { Appointment, ReminderChannel, ReminderDraft } from '../types';
import { HOSPITAL_INFO } from '../data/seed';
import { formatShortDate } from '../lib/validation';

interface RemindersViewProps {
  appointments: Appointment[];
  reminders: ReminderDraft[];
  preselectedAppointmentId?: string | null;
  onSaveReminderDraft: (draft: Omit<ReminderDraft, 'id' | 'createdAt' | 'deliveryStatus'>) => void;
  onQueueReminder: (reminderId: string) => void;
}

export function RemindersView({
  appointments,
  reminders,
  preselectedAppointmentId,
  onSaveReminderDraft,
  onQueueReminder,
}: RemindersViewProps) {
  const activeAppointments = appointments.filter((a) => a.status !== 'Cancelled');
  const [selectedAptId, setSelectedAptId] = useState(
    preselectedAppointmentId || activeAppointments[0]?.id || '',
  );
  const [channel, setChannel] = useState<ReminderChannel>('SMS');
  const [isGenerating, setIsGenerating] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const activeApt = activeAppointments.find((a) => a.id === selectedAptId) ?? activeAppointments[0];

  async function handleGenerateDraft() {
    if (!activeApt || isGenerating) return;
    setIsGenerating(true);
    setErrorMsg(null);
    try {
      const response = await fetch('/api/reminders/draft', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          patientName: activeApt.patientName,
          doctorName: activeApt.doctorName,
          department: activeApt.department,
          date: activeApt.date,
          time: activeApt.time,
          channel,
          hospitalName: HOSPITAL_INFO.name,
          hospitalAddress: HOSPITAL_INFO.address,
          hospitalPhone: HOSPITAL_INFO.phone,
        }),
      });
      const payload = await response.json();
      if (!response.ok) {
        throw new Error(payload?.error || 'Could not prepare reminder draft.');
      }
      onSaveReminderDraft({
        appointmentId: activeApt.id,
        patientName: activeApt.patientName,
        doctorName: activeApt.doctorName,
        department: activeApt.department,
        date: activeApt.date,
        time: activeApt.time,
        channel,
        subject: payload.data.subject,
        message: payload.data.message,
        prepChecklist: Array.isArray(payload.data.prepChecklist) ? payload.data.prepChecklist : [],
      });
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Unable to generate reminder draft right now.',
      );
    } finally {
      setIsGenerating(false);
    }
  }

  async function handleCopy(id: string, text: string) {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      setTimeout(() => setCopiedId((prev) => (prev === id ? null : prev)), 1800);
    } catch {
      // Clipboard may be blocked in restricted contexts
    }
  }

  return (
    <div className="p-5 sm:p-7 max-w-[1280px] mx-auto space-y-6">
      <div>
        <h2 className="text-xl font-semibold text-[#0F1F2E]">Appointment Reminders</h2>
        <p className="text-sm text-[#435666] mt-0.5">
          Generate accurate reminder drafts for approved notification systems. Reminders are never marked as sent unless confirmed by a connected gateway.
        </p>
      </div>

      {/* Draft Generator */}
      <div className="bg-white border border-[#DDE4E8] rounded-lg p-5 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-end gap-4">
          <div className="flex-1 min-w-0">
            <label className="block text-xs font-medium text-[#435666] mb-1">
              Select Upcoming Appointment
            </label>
            <select
              value={activeApt?.id ?? ''}
              onChange={(e) => setSelectedAptId(e.target.value)}
              disabled={activeAppointments.length === 0}
              className="w-full px-3 py-2 text-sm border border-[#CBD5DC] rounded-md bg-white focus:border-[#0E6F78] focus:outline-none"
            >
              {activeAppointments.length === 0 ? (
                <option value="">No active appointments available</option>
              ) : (
                activeAppointments.map((apt) => (
                  <option key={apt.id} value={apt.id}>
                    {apt.id} — {apt.patientName} with {apt.doctorName} ({formatShortDate(apt.date)},{' '}
                    {apt.time})
                  </option>
                ))
              )}
            </select>
          </div>

          <div>
            <span className="block text-xs font-medium text-[#435666] mb-1">Channel</span>
            <div className="flex items-center gap-1 p-1 bg-[#EFF3F5] rounded-md">
              {(['SMS', 'Email', 'Phone Script'] as ReminderChannel[]).map((ch) => (
                <button
                  key={ch}
                  type="button"
                  onClick={() => setChannel(ch)}
                  className={`px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    channel === ch
                      ? 'bg-white text-[#0F1F2E] shadow-xs'
                      : 'text-[#435666] hover:text-[#0F1F2E]'
                  }`}
                >
                  {ch}
                </button>
              ))}
            </div>
          </div>

          <button
            type="button"
            disabled={!activeApt || isGenerating}
            onClick={() => void handleGenerateDraft()}
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2 text-sm font-medium text-white bg-[#0E6F78] rounded-md hover:bg-[#0A5960] disabled:opacity-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Sparkles className="h-4 w-4" aria-hidden="true" />
            {isGenerating ? 'Drafting...' : 'Generate Draft'}
          </button>
        </div>

        {errorMsg && (
          <div className="flex items-center gap-2 px-3.5 py-2.5 text-xs text-[#B91C1C] bg-[#FEF2F2] border border-[#FECACA] rounded-md">
            <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{errorMsg}</span>
          </div>
        )}
      </div>

      {/* Drafted Reminders List */}
      <div className="space-y-3">
        <h3 className="text-sm font-semibold text-[#0F1F2E]">
          Prepared Reminder Queue ({reminders.length})
        </h3>
        {reminders.length === 0 ? (
          <div className="bg-white border border-[#DDE4E8] rounded-lg py-12 px-6 text-center text-sm text-[#647786]">
            No reminder drafts prepared yet. Select an appointment above to generate one.
          </div>
        ) : (
          <div className="divide-y divide-[#DDE4E8] border border-[#DDE4E8] rounded-lg bg-white overflow-hidden">
            {reminders.map((rem) => (
              <div key={rem.id} className="p-5 space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-[#647786]">
                      <span className="font-mono text-[#0F1F2E]">{rem.id}</span>
                      <span aria-hidden="true">·</span>
                      <span>{rem.channel}</span>
                      <span aria-hidden="true">·</span>
                      <span>{rem.appointmentId}</span>
                      <span aria-hidden="true">·</span>
                      <span
                        className={
                          rem.deliveryStatus === 'Draft — Not Sent'
                            ? 'text-[#B45309] font-medium'
                            : 'text-[#0E6F78] font-medium'
                        }
                      >
                        {rem.deliveryStatus}
                      </span>
                    </div>
                    <h4 className="text-sm font-semibold text-[#0F1F2E] mt-1">
                      {rem.subject}
                    </h4>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => void handleCopy(rem.id, rem.message)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#435666] bg-white border border-[#DDE4E8] rounded-md hover:bg-[#EFF3F5] cursor-pointer whitespace-nowrap"
                    >
                      {copiedId === rem.id ? (
                        <>
                          <Check className="h-3.5 w-3.5 text-[#15803D]" aria-hidden="true" />
                          Copied
                        </>
                      ) : (
                        <>
                          <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                          Copy Text
                        </>
                      )}
                    </button>
                    {rem.deliveryStatus === 'Draft — Not Sent' && (
                      <button
                        type="button"
                        onClick={() => onQueueReminder(rem.id)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-[#0E6F78] rounded-md hover:bg-[#0A5960] cursor-pointer whitespace-nowrap"
                      >
                        <Send className="h-3.5 w-3.5" aria-hidden="true" />
                        Queue for Delivery
                      </button>
                    )}
                  </div>
                </div>

                <p className="text-sm text-[#0F1F2E] leading-relaxed whitespace-pre-wrap bg-[#F8FAFB] border border-[#DDE4E8] rounded-md px-4 py-3">
                  {rem.message}
                </p>

                {rem.prepChecklist.length > 0 && (
                  <div className="text-xs text-[#435666]">
                    <span className="font-medium text-[#0F1F2E]">Checklist: </span>
                    {rem.prepChecklist.join(' · ')}
                  </div>
                )}

                {rem.deliveryStatus === 'Queued for Approved Delivery' && (
                  <p className="text-[11px] text-[#647786]">
                    Queued locally awaiting an approved external SMS/email notification gateway. Delivery has not yet been confirmed.
                  </p>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
