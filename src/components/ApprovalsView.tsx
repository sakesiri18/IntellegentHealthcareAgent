import { useState } from 'react';
import { Check, FileText, ShieldAlert } from 'lucide-react';
import type {
  ActivityLogEntry,
  AdminDocumentRecord,
  EscalationTicket,
  NavSection,
} from '../types';
import { formatTimestamp } from '../lib/validation';

interface ApprovalsViewProps {
  escalations: EscalationTicket[];
  documents: AdminDocumentRecord[];
  activityLog: ActivityLogEntry[];
  onResolveEscalation: (ticketId: string, resolutionNote: string) => void;
  onNavigate: (section: NavSection) => void;
}

export function ApprovalsView({
  escalations,
  documents,
  activityLog,
  onResolveEscalation,
  onNavigate,
}: ApprovalsViewProps) {
  const [resolutionNotes, setResolutionNotes] = useState<Record<string, string>>({});

  const pendingDocs = documents.filter((d) => d.status === 'Pending Human Verification');
  const openEscalations = escalations.filter((e) => e.status === 'Open — Awaiting Staff Review');

  return (
    <div className="p-5 sm:p-7 max-w-[1280px] mx-auto space-y-6">
      <div>
        <h2 className="text-xl font-semibold text-[#0F1F2E]">
          Human Review &amp; Activity Log
        </h2>
        <p className="text-sm text-[#435666] mt-0.5">
          Oversight queue for escalated insurance issues, billing disputes, and unverified documents.
        </p>
      </div>

      {/* Summary Counts */}
      <dl className="grid grid-cols-1 sm:grid-cols-3 bg-white border border-[#DDE4E8] rounded-lg divide-y sm:divide-y-0 sm:divide-x divide-[#DDE4E8]">
        <div className="p-4 sm:p-5">
          <dt className="text-xs text-[#647786]">Open Escalations</dt>
          <dd className="mt-1 text-xl font-semibold font-mono text-[#B45309] tabular-nums">
            {openEscalations.length}
          </dd>
        </div>
        <div className="p-4 sm:p-5">
          <dt className="text-xs text-[#647786]">Pending Document Reviews</dt>
          <dd className="mt-1 text-xl font-semibold font-mono text-[#0F1F2E] tabular-nums">
            {pendingDocs.length}
          </dd>
        </div>
        <div className="p-4 sm:p-5">
          <dt className="text-xs text-[#647786]">Logged Actions</dt>
          <dd className="mt-1 text-xl font-semibold font-mono text-[#0F1F2E] tabular-nums">
            {activityLog.length}
          </dd>
        </div>
      </dl>

      {/* Open Escalations */}
      <section className="space-y-3">
        <h3 className="text-sm font-semibold text-[#0F1F2E]">Escalation Queue</h3>
        <div className="bg-white border border-[#DDE4E8] rounded-lg divide-y divide-[#DDE4E8]">
          {escalations.length === 0 ? (
            <div className="py-10 px-6 text-center text-xs text-[#647786]">
              No escalations have been submitted.
            </div>
          ) : (
            escalations.map((ticket) => {
              const isOpen = ticket.status === 'Open — Awaiting Staff Review';
              return (
                <div key={ticket.id} className="p-5 space-y-3">
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2">
                    <div className="flex items-start gap-2.5 min-w-0">
                      <ShieldAlert
                        className={`h-4 w-4 shrink-0 mt-0.5 ${
                          isOpen ? 'text-[#B45309]' : 'text-[#15803D]'
                        }`}
                        aria-hidden="true"
                      />
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2 text-xs text-[#647786]">
                          <span className="font-mono text-[#0F1F2E]">{ticket.id}</span>
                          <span aria-hidden="true">·</span>
                          <span>{ticket.category}</span>
                          <span aria-hidden="true">·</span>
                          <span>{ticket.priority} Priority</span>
                          <span aria-hidden="true">·</span>
                          <span className={isOpen ? 'text-[#B45309] font-medium' : 'text-[#15803D] font-medium'}>
                            {ticket.status}
                          </span>
                        </div>
                        <h4 className="text-sm font-semibold text-[#0F1F2E] mt-1">
                          {ticket.subject}
                        </h4>
                        <p className="text-xs text-[#435666] mt-1 leading-relaxed">
                          Patient: {ticket.patientName} — {ticket.details}
                        </p>
                      </div>
                    </div>
                    <div className="text-[11px] text-[#647786] whitespace-nowrap tabular-nums">
                      {formatTimestamp(ticket.createdAt)}
                    </div>
                  </div>

                  {isOpen ? (
                    <div className="flex flex-col sm:flex-row gap-2 pt-2">
                      <input
                        type="text"
                        value={resolutionNotes[ticket.id] ?? ''}
                        onChange={(e) =>
                          setResolutionNotes({ ...resolutionNotes, [ticket.id]: e.target.value })
                        }
                        placeholder="Add staff resolution note before closing..."
                        className="flex-1 px-3 py-1.5 text-xs border border-[#CBD5DC] rounded-md focus:border-[#0E6F78] focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          onResolveEscalation(
                            ticket.id,
                            resolutionNotes[ticket.id]?.trim() || 'Reviewed and resolved by staff.',
                          )
                        }
                        className="inline-flex items-center justify-center gap-1.5 px-4 py-1.5 text-xs font-medium text-white bg-[#0E6F78] rounded-md hover:bg-[#0A5960] cursor-pointer whitespace-nowrap"
                      >
                        <Check className="h-3.5 w-3.5" aria-hidden="true" />
                        Mark Resolved
                      </button>
                    </div>
                  ) : (
                    ticket.resolutionNote && (
                      <div className="text-xs text-[#15803D]">
                        Resolution: {ticket.resolutionNote}
                      </div>
                    )
                  )}
                </div>
              );
            })
          )}
        </div>
      </section>

      {/* Pending Documents Shortcut */}
      {pendingDocs.length > 0 && (
        <section className="space-y-3">
          <h3 className="text-sm font-semibold text-[#0F1F2E]">
            Documents Awaiting Verification ({pendingDocs.length})
          </h3>
          <div className="bg-white border border-[#DDE4E8] rounded-lg divide-y divide-[#DDE4E8]">
            {pendingDocs.map((doc) => (
              <div
                key={doc.id}
                className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-5 py-3.5"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <FileText className="h-4 w-4 text-[#0E6F78] shrink-0" aria-hidden="true" />
                  <div className="min-w-0">
                    <div className="text-sm font-medium text-[#0F1F2E] truncate">
                      {doc.documentTitle}
                    </div>
                    <div className="text-xs text-[#647786]">
                      {doc.fileName} · {doc.missingOrIncomplete.length} missing field(s)
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigate('documents')}
                  className="text-xs font-medium text-[#0E6F78] hover:underline whitespace-nowrap cursor-pointer"
                >
                  Open in Documents
                </button>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Activity Log */}
      <section className="space-y-3">
        <h3 className="text-sm font-semibold text-[#0F1F2E]">Administrative Activity Log</h3>
        <div className="bg-white border border-[#DDE4E8] rounded-lg overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[680px]">
            <thead>
              <tr className="border-b border-[#DDE4E8] text-xs font-medium text-[#647786] bg-[#FAFBFB]">
                <th className="py-2.5 px-4">Time</th>
                <th className="py-2.5 px-4">Area</th>
                <th className="py-2.5 px-4">Action</th>
                <th className="py-2.5 px-4">Detail</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#DDE4E8] text-xs">
              {activityLog.map((entry) => (
                <tr key={entry.id} className="hover:bg-[#F8FAFB]">
                  <td className="py-2.5 px-4 text-[#647786] font-mono tabular-nums whitespace-nowrap">
                    {formatTimestamp(entry.timestamp)}
                  </td>
                  <td className="py-2.5 px-4 text-[#0E6F78] font-medium whitespace-nowrap">
                    {entry.category}
                  </td>
                  <td className="py-2.5 px-4 text-[#0F1F2E] font-medium whitespace-nowrap">
                    {entry.action}
                  </td>
                  <td className="py-2.5 px-4 text-[#435666]">{entry.detail}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
