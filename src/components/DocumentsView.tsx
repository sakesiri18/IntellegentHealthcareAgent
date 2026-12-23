import { useRef, useState } from 'react';
import { AlertTriangle, Check, FileText, Flag, Upload } from 'lucide-react';
import type { AdminDocumentRecord, AdminDocumentType, ExtractedField } from '../types';
import { SAMPLE_EXTRACTION_TEXT } from '../data/seed';
import { formatTimestamp } from '../lib/validation';

interface DocumentsViewProps {
  documents: AdminDocumentRecord[];
  onAddDocument: (doc: Omit<AdminDocumentRecord, 'id' | 'uploadedAt' | 'status'>) => void;
  onVerifyDocument: (docId: string, updatedFields: ExtractedField[], note: string) => void;
  onFlagDocument: (docId: string, note: string) => void;
}

const DOC_TYPE_LABELS: Record<AdminDocumentType, string> = {
  registration_form: 'Registration Form',
  insurance_card: 'Insurance Card',
  billing_invoice: 'Billing Invoice',
  other_admin: 'Other Administrative Document',
};

export function DocumentsView({
  documents,
  onAddDocument,
  onVerifyDocument,
  onFlagDocument,
}: DocumentsViewProps) {
  const [textInput, setTextInput] = useState('');
  const [fileName, setFileName] = useState('');
  const [isExtracting, setIsExtracting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [selectedDocId, setSelectedDocId] = useState<string | null>(documents[0]?.id ?? null);
  const [editableFields, setEditableFields] = useState<ExtractedField[]>([]);
  const [reviewNote, setReviewNote] = useState('');
  const fileInputRef = useRef<HTMLInputElement>(null);

  const selectedDoc = documents.find((d) => d.id === selectedDocId) ?? documents[0] ?? null;

  function selectDocument(doc: AdminDocumentRecord) {
    setSelectedDocId(doc.id);
    setEditableFields(doc.extractedFields.map((f) => ({ ...f })));
    setReviewNote(doc.reviewerNote ?? '');
  }

  // Ensure editableFields syncs when viewing a newly selected document
  const currentFields =
    selectedDoc && editableFields.length > 0 && selectedDocId === selectedDoc.id
      ? editableFields
      : selectedDoc?.extractedFields ?? [];

  async function runExtraction(payload: {
    fileName: string;
    mimeType?: string;
    base64Data?: string;
    textContent?: string;
  }) {
    setIsExtracting(true);
    setErrorMsg(null);
    try {
      const response = await fetch('/api/documents/extract', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const json = await response.json();
      if (!response.ok) {
        throw new Error(json?.error || 'Could not extract information from document.');
      }
      const data = json.data;
      const patientField = (data.extractedFields ?? []).find((f: ExtractedField) =>
        f.label.toLowerCase().includes('name'),
      );
      onAddDocument({
        fileName: payload.fileName,
        documentType: data.documentType || 'other_admin',
        documentTitle: data.documentTitle || payload.fileName,
        summary: data.summary || '',
        extractedFields: Array.isArray(data.extractedFields) ? data.extractedFields : [],
        missingOrIncomplete: Array.isArray(data.missingOrIncomplete)
          ? data.missingOrIncomplete
          : [],
        verificationNotes: data.verificationNotes || '',
        linkedPatientName: patientField?.value,
      });
      setTextInput('');
      setFileName('');
      setSelectedDocId(null);
      setEditableFields([]);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Document extraction failed.');
    } finally {
      setIsExtracting(false);
    }
  }

  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 6 * 1024 * 1024) {
      setErrorMsg('Please select a file smaller than 6 MB.');
      return;
    }

    if (file.type.startsWith('text/')) {
      const reader = new FileReader();
      reader.onload = () => {
        const text = typeof reader.result === 'string' ? reader.result : '';
        void runExtraction({ fileName: file.name, textContent: text });
      };
      reader.readAsText(file);
    } else if (
      ['image/png', 'image/jpeg', 'image/webp', 'application/pdf'].includes(file.type)
    ) {
      const reader = new FileReader();
      reader.onload = () => {
        const dataUrl = typeof reader.result === 'string' ? reader.result : '';
        const base64Data = dataUrl.includes(',') ? dataUrl.split(',')[1] : dataUrl;
        void runExtraction({ fileName: file.name, mimeType: file.type, base64Data });
      };
      reader.readAsDataURL(file);
    } else {
      setErrorMsg('Unsupported file type. Upload PNG, JPEG, WebP, PDF, or TXT.');
    }
    e.target.value = '';
  }

  function handleTextExtract(e: React.FormEvent) {
    e.preventDefault();
    if (!textInput.trim()) return;
    void runExtraction({
      fileName: fileName.trim() || 'pasted_admin_form.txt',
      textContent: textInput.trim(),
    });
  }

  function updateFieldValue(index: number, value: string) {
    const base =
      selectedDoc && editableFields.length > 0 && selectedDocId === selectedDoc.id
        ? [...editableFields]
        : (selectedDoc?.extractedFields ?? []).map((f) => ({ ...f }));
    if (base[index]) {
      base[index] = { ...base[index], value };
    }
    setEditableFields(base);
    if (selectedDoc) setSelectedDocId(selectedDoc.id);
  }

  return (
    <div className="p-5 sm:p-7 max-w-[1280px] mx-auto space-y-6">
      <div>
        <h2 className="text-xl font-semibold text-[#0F1F2E]">Administrative Documents</h2>
        <p className="text-sm text-[#435666] mt-0.5">
          Extract structured fields from registration forms, insurance cards, and invoices. Every document requires human verification before updating official records.
        </p>
      </div>

      {/* Upload / Paste Extraction Workspace */}
      <div className="bg-white border border-[#DDE4E8] rounded-lg p-5 space-y-4">
        <div className="flex flex-col md:flex-row gap-5">
          {/* File Upload Box */}
          <div className="md:w-72 shrink-0 flex flex-col justify-between gap-3 border border-dashed border-[#CBD5DC] rounded-lg p-4 bg-[#FAFBFB]">
            <div className="space-y-1.5">
              <Upload className="h-5 w-5 text-[#0E6F78]" aria-hidden="true" />
              <div className="text-sm font-medium text-[#0F1F2E]">Upload Document File</div>
              <p className="text-xs text-[#647786]">
                Supports PNG, JPEG, WebP, PDF, or TXT up to 6 MB.
              </p>
            </div>
            <input
              ref={fileInputRef}
              type="file"
              accept=".png,.jpg,.jpeg,.webp,.pdf,.txt"
              onChange={handleFileChange}
              className="hidden"
            />
            <button
              type="button"
              disabled={isExtracting}
              onClick={() => fileInputRef.current?.click()}
              className="w-full px-3.5 py-2 text-xs font-medium text-white bg-[#0E6F78] rounded-md hover:bg-[#0A5960] disabled:opacity-50 transition-colors cursor-pointer"
            >
              {isExtracting ? 'Extracting...' : 'Choose File'}
            </button>
          </div>

          {/* Paste Text Option */}
          <form onSubmit={handleTextExtract} className="flex-1 flex flex-col gap-2.5 min-w-0">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label htmlFor="doc-text-input" className="text-xs font-medium text-[#435666]">
                Or paste form text for extraction
              </label>
              <button
                type="button"
                onClick={() => {
                  setFileName('sample_registration_daniel_ortiz.txt');
                  setTextInput(SAMPLE_EXTRACTION_TEXT);
                }}
                className="text-xs font-medium text-[#0E6F78] hover:underline cursor-pointer"
              >
                Load Sample Registration Form
              </button>
            </div>
            <textarea
              id="doc-text-input"
              rows={4}
              value={textInput}
              onChange={(e) => setTextInput(e.target.value)}
              placeholder="Paste text from a patient intake form, insurance summary, or billing statement..."
              className="w-full px-3 py-2 text-xs font-mono border border-[#CBD5DC] rounded-md bg-white focus:border-[#0E6F78] focus:outline-none"
            />
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <input
                type="text"
                value={fileName}
                onChange={(e) => setFileName(e.target.value)}
                placeholder="Document label (optional)"
                className="sm:w-64 px-3 py-1.5 text-xs border border-[#CBD5DC] rounded-md focus:border-[#0E6F78] focus:outline-none"
              />
              <button
                type="submit"
                disabled={isExtracting || !textInput.trim()}
                className="px-4 py-1.5 text-xs font-medium text-white bg-[#0E6F78] rounded-md hover:bg-[#0A5960] disabled:opacity-45 cursor-pointer whitespace-nowrap"
              >
                {isExtracting ? 'Extracting Fields...' : 'Extract Administrative Data'}
              </button>
            </div>
          </form>
        </div>

        {errorMsg && (
          <div className="flex items-center gap-2 px-3.5 py-2.5 text-xs text-[#B91C1C] bg-[#FEF2F2] border border-[#FECACA] rounded-md">
            <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{errorMsg}</span>
          </div>
        )}
      </div>

      {/* Document Queue + Verification Split */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left List */}
        <div className="lg:col-span-5 bg-white border border-[#DDE4E8] rounded-lg overflow-hidden">
          <div className="px-4 py-3 border-b border-[#DDE4E8] bg-[#FAFBFB] text-xs font-semibold text-[#0F1F2E]">
            Processed Documents ({documents.length})
          </div>
          {documents.length === 0 ? (
            <div className="py-10 px-5 text-center text-xs text-[#647786]">
              No documents processed yet. Upload a file or load the sample form above.
            </div>
          ) : (
            <div className="divide-y divide-[#DDE4E8]">
              {documents.map((doc) => {
                const isActive = selectedDoc?.id === doc.id;
                return (
                  <button
                    key={doc.id}
                    type="button"
                    onClick={() => selectDocument(doc)}
                    className={`w-full text-left px-4 py-3.5 transition-colors cursor-pointer ${
                      isActive ? 'bg-[#E9F3F4]/60' : 'hover:bg-[#F8FAFB]'
                    }`}
                  >
                    <div className="flex items-start gap-2.5">
                      <FileText
                        className="h-4 w-4 text-[#0E6F78] shrink-0 mt-0.5"
                        aria-hidden="true"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="text-sm font-medium text-[#0F1F2E] truncate">
                          {doc.documentTitle}
                        </div>
                        <div className="text-xs text-[#647786] truncate mt-0.5">
                          {DOC_TYPE_LABELS[doc.documentType]} · {formatTimestamp(doc.uploadedAt)}
                        </div>
                        <div
                          className={`text-xs font-medium mt-1 ${
                            doc.status === 'Verified & Saved'
                              ? 'text-[#15803D]'
                              : doc.status === 'Flagged Incomplete'
                                ? 'text-[#B91C1C]'
                                : 'text-[#B45309]'
                          }`}
                        >
                          {doc.status}
                          {doc.missingOrIncomplete.length > 0 &&
                            ` · ${doc.missingOrIncomplete.length} missing`}
                        </div>
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Right Verification Inspector */}
        <div className="lg:col-span-7 bg-white border border-[#DDE4E8] rounded-lg overflow-hidden">
          {!selectedDoc ? (
            <div className="py-16 px-6 text-center text-sm text-[#647786]">
              Select a document from the queue to inspect extracted fields and complete verification.
            </div>
          ) : (
            <div className="p-5 space-y-5">
              <div className="pb-4 border-b border-[#DDE4E8]">
                <div className="text-xs text-[#647786]">
                  {selectedDoc.id} · {DOC_TYPE_LABELS[selectedDoc.documentType]} ·{' '}
                  {selectedDoc.fileName}
                </div>
                <h3 className="text-base font-semibold text-[#0F1F2E] mt-1">
                  {selectedDoc.documentTitle}
                </h3>
                <p className="text-xs text-[#435666] mt-1 leading-relaxed">
                  {selectedDoc.summary}
                </p>
              </div>

              {selectedDoc.missingOrIncomplete.length > 0 && (
                <div className="px-4 py-3 rounded-md bg-[#FFFBEB] border border-[#FDE68A] text-xs text-[#92400E]">
                  <div className="font-semibold mb-1">Missing or Incomplete Information</div>
                  <div>{selectedDoc.missingOrIncomplete.join(' · ')}</div>
                </div>
              )}

              <div>
                <h4 className="text-xs font-semibold text-[#0F1F2E] mb-2">
                  Extracted Fields (review and edit before verifying)
                </h4>
                <div className="divide-y divide-[#DDE4E8] border border-[#DDE4E8] rounded-md">
                  {currentFields.map((field, idx) => (
                    <div
                      key={`${field.label}-${idx}`}
                      className="flex flex-col sm:flex-row sm:items-center gap-2 px-3.5 py-2.5 text-xs"
                    >
                      <div className="sm:w-44 shrink-0">
                        <div className="font-medium text-[#435666]">{field.label}</div>
                        <div className="text-[11px] text-[#647786] capitalize">
                          Confidence: {field.confidence}
                        </div>
                      </div>
                      <input
                        type="text"
                        disabled={selectedDoc.status === 'Verified & Saved'}
                        value={field.value}
                        onChange={(e) => updateFieldValue(idx, e.target.value)}
                        className="flex-1 px-2.5 py-1.5 text-xs text-[#0F1F2E] bg-[#FAFBFB] border border-[#DDE4E8] rounded focus:bg-white focus:border-[#0E6F78] focus:outline-none disabled:opacity-75"
                      />
                    </div>
                  ))}
                </div>
              </div>

              {selectedDoc.verificationNotes && (
                <div className="text-xs text-[#435666] leading-relaxed">
                  <span className="font-medium text-[#0F1F2E]">Reviewer Guidance: </span>
                  {selectedDoc.verificationNotes}
                </div>
              )}

              {selectedDoc.status === 'Pending Human Verification' ? (
                <div className="space-y-3 pt-3 border-t border-[#DDE4E8]">
                  <div>
                    <label className="block text-xs font-medium text-[#435666] mb-1">
                      Verification Note (optional)
                    </label>
                    <input
                      type="text"
                      value={reviewNote}
                      onChange={(e) => setReviewNote(e.target.value)}
                      placeholder="Confirm ID checked or note follow-up needed..."
                      className="w-full px-3 py-2 text-xs border border-[#CBD5DC] rounded-md focus:border-[#0E6F78] focus:outline-none"
                    />
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onVerifyDocument(selectedDoc.id, currentFields, reviewNote)}
                      className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-[#0E6F78] rounded-md hover:bg-[#0A5960] cursor-pointer"
                    >
                      <Check className="h-3.5 w-3.5" aria-hidden="true" />
                      Verify &amp; Save to Records
                    </button>
                    <button
                      type="button"
                      onClick={() => onFlagDocument(selectedDoc.id, reviewNote)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-[#B91C1C] bg-white border border-[#FECACA] rounded-md hover:bg-[#FEF2F2] cursor-pointer"
                    >
                      <Flag className="h-3.5 w-3.5" aria-hidden="true" />
                      Flag as Incomplete
                    </button>
                  </div>
                </div>
              ) : (
                <div className="pt-3 border-t border-[#DDE4E8] text-xs">
                  <span
                    className={`font-semibold ${
                      selectedDoc.status === 'Verified & Saved'
                        ? 'text-[#15803D]'
                        : 'text-[#B91C1C]'
                    }`}
                  >
                    {selectedDoc.status}
                  </span>
                  {selectedDoc.reviewerNote && (
                    <span className="text-[#435666]"> · {selectedDoc.reviewerNote}</span>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
