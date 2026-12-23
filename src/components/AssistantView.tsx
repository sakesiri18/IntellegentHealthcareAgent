import { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CalendarClock,
  Check,
  FileText,
  RotateCcw,
  Send,
  ShieldCheck,
  X,
} from 'lucide-react';
import type {
  ChatMessage,
  ClinicWorkspaceState,
  NavSection,
  ProposedAction,
} from '../types';
import { DOCTORS, HOSPITAL_INFO } from '../data/seed';
import { AvatarImg } from './AvatarImg';
import { formatTimestamp } from '../lib/validation';

interface AssistantViewProps {
  workspace: ClinicWorkspaceState;
  onAppendMessage: (msg: ChatMessage) => void;
  onConfirmAction: (messageId: string, action: ProposedAction) => { ok: boolean; note: string };
  onDeclineAction: (messageId: string) => void;
  onResetChat: () => void;
  onNavigate: (section: NavSection) => void;
}

const WORKFLOW_PROMPTS: Array<{ label: string; prompt: string }> = [
  { label: 'Register a patient', prompt: 'I would like to register a new patient.' },
  { label: 'Book an appointment', prompt: 'I want to book an appointment with a doctor.' },
  { label: 'Reschedule appointment', prompt: 'I need to reschedule an existing appointment.' },
  { label: 'Cancel appointment', prompt: 'I need to cancel an appointment.' },
  { label: 'Draft a reminder', prompt: 'Please prepare an appointment reminder message.' },
  { label: 'Add insurance details', prompt: 'I would like to submit insurance information.' },
  { label: 'Billing assistance', prompt: 'Can you help me check an outstanding billing balance?' },
  { label: 'Escalate a question', prompt: 'I need to escalate a payment dispute to billing staff.' },
];

function formatActionFieldPairs(action: ProposedAction): Array<{ label: string; value: string }> {
  const pairs: Array<{ label: string; value: string }> = [];
  if (action.patientName) pairs.push({ label: 'Patient', value: action.patientName });
  if (action.age) pairs.push({ label: 'Age', value: action.age });
  if (action.dob) pairs.push({ label: 'Date of Birth', value: action.dob });
  if (action.phone) pairs.push({ label: 'Phone', value: action.phone });
  if (action.email) pairs.push({ label: 'Email', value: action.email });
  if (action.address) pairs.push({ label: 'Address', value: action.address });
  if (action.emergencyContact) pairs.push({ label: 'Emergency Contact', value: action.emergencyContact });
  if (action.appointmentId) pairs.push({ label: 'Appointment ID', value: action.appointmentId });
  if (action.department) pairs.push({ label: 'Department', value: action.department });
  if (action.doctorName) pairs.push({ label: 'Doctor', value: action.doctorName });
  if (action.date) pairs.push({ label: 'Date', value: action.date });
  if (action.time) pairs.push({ label: 'Time', value: action.time });
  if (action.reason) pairs.push({ label: 'Reason', value: action.reason });
  if (action.channel) pairs.push({ label: 'Channel', value: action.channel });
  if (action.insuranceProvider) pairs.push({ label: 'Provider', value: action.insuranceProvider });
  if (action.policyNumber) pairs.push({ label: 'Policy Number', value: action.policyNumber });
  if (action.groupNumber) pairs.push({ label: 'Group Number', value: action.groupNumber });
  if (action.subscriberName) pairs.push({ label: 'Subscriber', value: action.subscriberName });
  if (action.escalationCategory) pairs.push({ label: 'Category', value: action.escalationCategory });
  if (action.escalationPriority) pairs.push({ label: 'Priority', value: action.escalationPriority });
  if (action.notes) pairs.push({ label: 'Notes', value: action.notes });
  return pairs;
}

export function AssistantView({
  workspace,
  onAppendMessage,
  onConfirmAction,
  onDeclineAction,
  onResetChat,
  onNavigate,
}: AssistantViewProps) {
  const [input, setInput] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [bannerFailed, setBannerFailed] = useState(false);
  const scrollEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    scrollEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [workspace.chatMessages.length, isSending]);

  const pendingReviews =
    workspace.documents.filter((d) => d.status === 'Pending Human Verification').length +
    workspace.escalations.filter((e) => e.status === 'Open — Awaiting Staff Review').length;

  const upcomingAppointments = workspace.appointments.filter((a) => a.status !== 'Cancelled').length;
  const outstandingBalance = workspace.invoices.reduce((sum, inv) => sum + inv.balanceDue, 0);

  async function sendMessage(rawText: string) {
    const trimmed = rawText.trim();
    if (!trimmed || isSending) return;

    setErrorMsg(null);
    const userMessage: ChatMessage = {
      id: `usr-${Date.now()}`,
      role: 'user',
      text: trimmed,
      timestamp: new Date().toISOString(),
    };

    onAppendMessage(userMessage);
    setInput('');
    setIsSending(true);

    try {
      const historyPayload = [...workspace.chatMessages, userMessage].map((m) => ({
        role: m.role,
        text: m.text,
      }));

      const contextPayload = {
        hospitalName: HOSPITAL_INFO.name,
        hospitalAddress: HOSPITAL_INFO.address,
        today: new Date().toISOString().slice(0, 10),
        doctors: DOCTORS.map((d) => ({
          id: d.id,
          name: d.name,
          department: d.department,
          availableDays: d.availableDays,
          consultationFee: d.consultationFee,
          slots: d.slots,
        })),
        appointments: workspace.appointments.map((a) => ({
          id: a.id,
          patientName: a.patientName,
          department: a.department,
          doctorName: a.doctorName,
          date: a.date,
          time: a.time,
          status: a.status,
        })),
        patients: workspace.patients.map((p) => ({
          mrn: p.mrn,
          fullName: p.fullName,
          age: p.age,
          phone: p.phone,
          email: p.email,
          hasInsurance: workspace.insurance.some(
            (ins) =>
              ins.patientName.toLowerCase() === p.fullName.toLowerCase() ||
              (ins.patientId && ins.patientId === p.id),
          ),
        })),
        invoices: workspace.invoices.map((inv) => ({
          invoiceNumber: inv.invoiceNumber,
          patientName: inv.patientName,
          description: inv.description,
          amount: inv.amount,
          balanceDue: inv.balanceDue,
          dueDate: inv.dueDate,
          status: inv.status,
        })),
      };

      const response = await fetch('/api/assistant/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          messages: historyPayload,
          context: contextPayload,
        }),
      });

      const payload = await response.json();
      if (!response.ok) {
        throw new Error(payload?.error || 'Could not reach MediAdmin AI.');
      }

      const result = payload.data;
      const assistantMessage: ChatMessage = {
        id: `ast-${Date.now()}`,
        role: 'assistant',
        text: result.reply || 'How else may I assist you?',
        timestamp: new Date().toISOString(),
        intent: result.intent,
        stepSummary: result.stepSummary,
        missingFields: Array.isArray(result.missingFields) ? result.missingFields : [],
        quickReplies: Array.isArray(result.quickReplies) ? result.quickReplies.slice(0, 4) : [],
        requiresConfirmation: Boolean(result.requiresConfirmation),
        proposedAction: result.proposedAction,
        actionState:
          result.requiresConfirmation && result.proposedAction?.type !== 'none'
            ? 'pending'
            : undefined,
      };
      onAppendMessage(assistantMessage);
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Unable to send your message right now. Please try again.',
      );
    } finally {
      setIsSending(false);
      inputRef.current?.focus();
    }
  }

  function handleKeyDown(e: React.KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      void sendMessage(input);
    }
  }

  return (
    <div className="flex flex-col xl:flex-row h-full min-h-0">
      {/* Main Conversational Desk */}
      <section className="flex-1 flex flex-col min-w-0 min-h-0 bg-white border-r border-[#DDE4E8]">
        {/* Sub-toolbar */}
        <div className="flex items-center justify-between gap-4 px-5 sm:px-7 py-3.5 border-b border-[#DDE4E8] shrink-0">
          <div className="min-w-0">
            <h2 className="text-[15px] font-semibold text-[#0F1F2E] truncate">
              Administrative Desk Assistant
            </h2>
            <p className="text-xs text-[#647786] truncate">
              Confirmation required before saving records · Non-clinical guidance only
            </p>
          </div>
          <button
            type="button"
            onClick={onResetChat}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#435666] bg-white border border-[#DDE4E8] rounded-md hover:bg-[#EFF3F5] hover:text-[#0F1F2E] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            New Conversation
          </button>
        </div>

        {/* Message Stream */}
        <div className="flex-1 overflow-y-auto px-5 sm:px-7 py-6 space-y-6">
          {workspace.chatMessages.map((msg) => {
            const isUser = msg.role === 'user';
            const showActionCard =
              !isUser &&
              msg.requiresConfirmation &&
              msg.proposedAction &&
              msg.proposedAction.type !== 'none';

            return (
              <div
                key={msg.id}
                className={`flex gap-3.5 ${isUser ? 'justify-end' : 'justify-start'}`}
              >
                {!isUser && (
                  <AvatarImg
                    src={HOSPITAL_INFO.coordinatorAvatar}
                    alt="MediAdmin AI administrative coordinator"
                    fallbackText="MA"
                    className="h-8 w-8 mt-0.5"
                  />
                )}

                <div className={`max-w-[760px] ${isUser ? 'w-fit' : 'flex-1 min-w-0'}`}>
                  {!isUser && (
                    <div className="flex items-center gap-2 text-xs text-[#647786] mb-1.5">
                      <span className="font-medium text-[#0F1F2E]">MediAdmin AI</span>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums">{formatTimestamp(msg.timestamp)}</span>
                      {msg.stepSummary && (
                        <>
                          <span aria-hidden="true" className="hidden sm:inline">·</span>
                          <span className="hidden sm:inline text-[#0E6F78] truncate">
                            {msg.stepSummary}
                          </span>
                        </>
                      )}
                    </div>
                  )}

                  <div
                    className={
                      isUser
                        ? 'px-4 py-2.5 rounded-lg bg-[#0E6F78] text-white text-[14.5px] leading-relaxed whitespace-pre-wrap'
                        : 'text-[14.5px] text-[#0F1F2E] leading-[1.65] whitespace-pre-wrap'
                    }
                  >
                    {msg.text}
                  </div>

                  {isUser && (
                    <div className="text-right text-[11px] text-[#647786] mt-1 tabular-nums">
                      {formatTimestamp(msg.timestamp)}
                    </div>
                  )}

                  {!isUser && msg.missingFields && msg.missingFields.length > 0 && !showActionCard && (
                    <div className="mt-2.5 text-xs text-[#647786]">
                      <span className="font-medium text-[#435666]">Still needed: </span>
                      {msg.missingFields.join(' · ')}
                    </div>
                  )}

                  {/* Inline Confirmation Card (Human-in-the-Loop Gate) */}
                  {showActionCard && msg.proposedAction && (
                    <div className="mt-4 border border-[#CBD5DC] rounded-lg bg-[#F8FAFB] overflow-hidden max-w-xl">
                      <div className="flex items-center justify-between gap-3 px-4 py-3 border-b border-[#DDE4E8] bg-white">
                        <div className="min-w-0">
                          <div className="text-xs font-medium text-[#0E6F78]">
                            Confirmation Required
                          </div>
                          <h3 className="text-sm font-semibold text-[#0F1F2E] truncate">
                            {msg.proposedAction.title}
                          </h3>
                        </div>
                        <ShieldCheck className="h-4 w-4 text-[#0E6F78] shrink-0" aria-hidden="true" />
                      </div>

                      <div className="px-4 py-3 space-y-3">
                        <p className="text-xs text-[#435666] leading-relaxed">
                          {msg.proposedAction.summary}
                        </p>

                        <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-2 pt-2 border-t border-[#DDE4E8] text-xs">
                          {formatActionFieldPairs(msg.proposedAction).map((pair) => (
                            <div key={`${pair.label}-${pair.value}`} className="min-w-0">
                              <dt className="text-[#647786]">{pair.label}</dt>
                              <dd className="font-medium text-[#0F1F2E] truncate tabular-nums">
                                {pair.value}
                              </dd>
                            </div>
                          ))}
                        </dl>

                        {msg.actionState === 'pending' && (
                          <div className="flex flex-wrap items-center gap-2 pt-2">
                            <button
                              type="button"
                              onClick={() => onConfirmAction(msg.id, msg.proposedAction!)}
                              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-[#0E6F78] rounded-md hover:bg-[#0A5960] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                            >
                              <Check className="h-3.5 w-3.5" aria-hidden="true" />
                              Confirm &amp; Proceed
                            </button>
                            <button
                              type="button"
                              onClick={() => onDeclineAction(msg.id)}
                              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-[#435666] bg-white border border-[#DDE4E8] rounded-md hover:bg-[#EFF3F5] hover:text-[#0F1F2E] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                            >
                              <X className="h-3.5 w-3.5" aria-hidden="true" />
                              Cancel Action
                            </button>
                          </div>
                        )}

                        {msg.actionState === 'confirmed' && (
                          <div className="flex items-center gap-2 pt-2 text-xs font-medium text-[#15803D]">
                            <Check className="h-4 w-4 shrink-0" aria-hidden="true" />
                            <span>{msg.actionOutcomeNote || 'Confirmed and saved.'}</span>
                          </div>
                        )}

                        {msg.actionState === 'cancelled' && (
                          <div className="pt-2 text-xs text-[#647786]">
                            {msg.actionOutcomeNote || 'Action cancelled. No changes were saved.'}
                          </div>
                        )}
                      </div>
                    </div>
                  )}

                  {/* Quick Replies */}
                  {!isUser &&
                    msg.quickReplies &&
                    msg.quickReplies.length > 0 &&
                    msg.id === workspace.chatMessages[workspace.chatMessages.length - 1]?.id &&
                    !isSending && (
                      <div className="mt-3.5 flex flex-wrap gap-2">
                        {msg.quickReplies.map((reply) => (
                          <button
                            key={reply}
                            type="button"
                            onClick={() => void sendMessage(reply)}
                            className="px-3 py-1.5 text-xs font-medium text-[#0E6F78] bg-[#EFF3F5] hover:bg-[#E1ECEE] rounded-md transition-colors whitespace-nowrap cursor-pointer"
                          >
                            {reply}
                          </button>
                        ))}
                      </div>
                    )}
                </div>
              </div>
            );
          })}

          {isSending && (
            <div className="flex items-start gap-3.5">
              <AvatarImg
                src={HOSPITAL_INFO.coordinatorAvatar}
                alt="MediAdmin AI"
                fallbackText="MA"
                className="h-8 w-8 mt-0.5"
              />
              <div className="space-y-2 pt-1.5 w-64">
                <div className="h-3 bg-[#EFF3F5] rounded animate-pulse w-3/4" />
                <div className="h-3 bg-[#EFF3F5] rounded animate-pulse w-1/2" />
              </div>
            </div>
          )}

          {errorMsg && (
            <div
              role="alert"
              className="flex items-start gap-2.5 px-4 py-3 text-xs text-[#B91C1C] bg-[#FEF2F2] border border-[#FECACA] rounded-md max-w-xl"
            >
              <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
              <div className="space-y-1">
                <p className="font-medium">{errorMsg}</p>
                <p className="text-[#7F1D1D]">
                  Please check your connection or try sending your request again.
                </p>
              </div>
            </div>
          )}

          <div ref={scrollEndRef} />
        </div>

        {/* Composer */}
        <div className="px-5 sm:px-7 py-4 border-t border-[#DDE4E8] bg-[#FAFBFB] shrink-0">
          <div className="flex items-end gap-2.5 max-w-3xl">
            <label htmlFor="mediadmin-chat-input" className="sr-only">
              Message MediAdmin AI
            </label>
            <textarea
              ref={inputRef}
              id="mediadmin-chat-input"
              rows={2}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={handleKeyDown}
              disabled={isSending}
              placeholder="Ask to register a patient, book or reschedule a visit, draft a reminder, or ask a billing question..."
              className="flex-1 resize-none rounded-md border border-[#CBD5DC] bg-white px-3.5 py-2.5 text-sm text-[#0F1F2E] placeholder:text-[#647786] focus:border-[#0E6F78] focus:outline-none disabled:opacity-60"
            />
            <button
              type="button"
              onClick={() => void sendMessage(input)}
              disabled={isSending || !input.trim()}
              className="inline-flex items-center justify-center gap-1.5 h-[42px] px-4 rounded-md bg-[#0E6F78] text-white text-sm font-medium hover:bg-[#0A5960] disabled:opacity-45 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Send className="h-4 w-4" aria-hidden="true" />
              <span>Send</span>
            </button>
          </div>
          <p className="mt-2 text-[11px] text-[#647786]">
            Do not enter passwords, OTPs, or payment card numbers. For medical emergencies, call emergency services immediately.
          </p>
        </div>
      </section>

      {/* Right Context Rail */}
      <aside className="w-full xl:w-[320px] shrink-0 bg-[#F5F7F8] overflow-y-auto p-5 space-y-6">
        {/* Facility Visual Anchor */}
        <div className="rounded-lg overflow-hidden border border-[#DDE4E8] bg-white">
          <div className="relative h-32 w-full bg-[#DCE6EA]">
            {!bannerFailed ? (
              <img
                src={HOSPITAL_INFO.bannerImage}
                alt="Harborview Medical Center sunlit outpatient reception lounge"
                referrerPolicy="no-referrer"
                onError={() => setBannerFailed(true)}
                className="h-full w-full object-cover"
              />
            ) : (
              <div className="h-full w-full flex items-center justify-center text-xs text-[#435666]">
                Harborview Medical Center
              </div>
            )}
            <div className="absolute inset-0 bg-gradient-to-t from-[#0F1F2E]/75 via-[#0F1F2E]/20 to-transparent" />
            <div className="absolute bottom-2.5 left-3.5 right-3.5 text-white">
              <div className="text-xs font-semibold">{HOSPITAL_INFO.name}</div>
              <div className="text-[11px] text-white/85">{HOSPITAL_INFO.hours}</div>
            </div>
          </div>
          <div className="px-3.5 py-2.5 text-[11px] text-[#435666] leading-relaxed">
            {HOSPITAL_INFO.address} · {HOSPITAL_INFO.phone}
          </div>
        </div>

        {/* Live Snapshot */}
        <div>
          <h3 className="text-xs font-semibold text-[#0F1F2E] mb-2.5">Clinic Snapshot</h3>
          <dl className="divide-y divide-[#DDE4E8] border-y border-[#DDE4E8] text-xs">
            <div className="flex items-center justify-between py-2.5">
              <dt className="text-[#435666]">Active Appointments</dt>
              <dd className="font-mono font-medium text-[#0F1F2E] tabular-nums">
                {upcomingAppointments}
              </dd>
            </div>
            <div className="flex items-center justify-between py-2.5">
              <dt className="text-[#435666]">Registered Patients</dt>
              <dd className="font-mono font-medium text-[#0F1F2E] tabular-nums">
                {workspace.patients.length}
              </dd>
            </div>
            <div className="flex items-center justify-between py-2.5">
              <dt className="text-[#435666]">Outstanding Balances</dt>
              <dd className="font-mono font-medium text-[#0F1F2E] tabular-nums">
                ${outstandingBalance.toFixed(2)}
              </dd>
            </div>
            <div className="flex items-center justify-between py-2.5">
              <dt className="text-[#435666]">Pending Staff Reviews</dt>
              <dd className="font-mono font-medium text-[#B45309] tabular-nums">
                {pendingReviews}
              </dd>
            </div>
          </dl>
        </div>

        {/* Guided Workflows */}
        <div>
          <h3 className="text-xs font-semibold text-[#0F1F2E] mb-2">Start a Request</h3>
          <div className="divide-y divide-[#DDE4E8] border-y border-[#DDE4E8]">
            {WORKFLOW_PROMPTS.map((item) => (
              <button
                key={item.label}
                type="button"
                onClick={() => void sendMessage(item.prompt)}
                disabled={isSending}
                className="w-full flex items-center justify-between gap-2 py-2.5 text-left text-xs text-[#435666] hover:text-[#0E6F78] transition-colors cursor-pointer disabled:opacity-50"
              >
                <span>{item.label}</span>
                <ArrowRight className="h-3.5 w-3.5 shrink-0 opacity-60" aria-hidden="true" />
              </button>
            ))}
          </div>
        </div>

        {/* Direct Module Links */}
        <div className="space-y-2">
          <button
            type="button"
            onClick={() => onNavigate('documents')}
            className="w-full flex items-center gap-2 px-3 py-2 text-xs font-medium text-[#0F1F2E] bg-white border border-[#DDE4E8] rounded-md hover:border-[#0E6F78] transition-colors cursor-pointer"
          >
            <FileText className="h-3.5 w-3.5 text-[#0E6F78]" aria-hidden="true" />
            Upload &amp; Extract Document
          </button>
          <button
            type="button"
            onClick={() => onNavigate('appointments')}
            className="w-full flex items-center gap-2 px-3 py-2 text-xs font-medium text-[#0F1F2E] bg-white border border-[#DDE4E8] rounded-md hover:border-[#0E6F78] transition-colors cursor-pointer"
          >
            <CalendarClock className="h-3.5 w-3.5 text-[#0E6F78]" aria-hidden="true" />
            View Doctor Availability
          </button>
        </div>

        <p className="text-[11px] text-[#647786] leading-relaxed">
          All sample patient, schedule, and invoice records shown in this workspace are illustrative local records saved in your browser.
        </p>
      </aside>
    </div>
  );
}
