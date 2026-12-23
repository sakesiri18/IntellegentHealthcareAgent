import 'dotenv/config';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const MODEL_NAME = 'gemini-helium';

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
});

const app = express();
app.use(express.json({ limit: '10mb' }));

const ALLOWED_DOCUMENT_MIMES = new Set([
  'image/png',
  'image/jpeg',
  'image/webp',
  'application/pdf',
]);

type ChatRole = 'user' | 'assistant';

interface ChatMessageInput {
  role: ChatRole;
  text: string;
}

interface ContextDoctor {
  id: string;
  name: string;
  department: string;
  availableDays: string;
  consultationFee: number;
  slots: string[];
}

interface ContextAppointment {
  id: string;
  patientName: string;
  department: string;
  doctorName: string;
  date: string;
  time: string;
  status: string;
}

interface ContextPatientSummary {
  mrn: string;
  fullName: string;
  age: number;
  phone: string;
  email: string;
  hasInsurance: boolean;
}

interface ContextInvoice {
  invoiceNumber: string;
  patientName: string;
  description: string;
  amount: number;
  balanceDue: number;
  dueDate: string;
  status: string;
}

interface WorkspaceContextPayload {
  hospitalName?: string;
  hospitalAddress?: string;
  roleMode?: 'patient' | 'staff';
  verifiedUser?: string | null;
  today?: string;
  doctors?: ContextDoctor[];
  appointments?: ContextAppointment[];
  patients?: ContextPatientSummary[];
  invoices?: ContextInvoice[];
}

const ASSISTANT_RESPONSE_SCHEMA = {
  type: 'object',
  properties: {
    reply: {
      type: 'string',
      description:
        'Polite, clear, concise administrative response in plain language. Ask ONLY ONE question at a time when collecting information. Never diagnose, prescribe, recommend treatments, or request passwords/OTPs.',
    },
    intent: {
      type: 'string',
      enum: [
        'general',
        'patient_registration',
        'appointment_booking',
        'appointment_reschedule',
        'appointment_cancel',
        'appointment_reminder',
        'insurance_collection',
        'billing_assistance',
        'document_processing',
        'clinical_refusal',
        'human_escalation',
      ],
    },
    stepSummary: {
      type: 'string',
      description:
        'One short line describing the current administrative workflow step (e.g., Collecting patient contact number, Verifying appointment availability, Ready for confirmation).',
    },
    missingFields: {
      type: 'array',
      items: { type: 'string' },
      description: 'Fields still needed before confirmation can be requested.',
    },
    quickReplies: {
      type: 'array',
      items: { type: 'string' },
      description: 'Up to 4 short suggested replies the user can click.',
    },
    requiresConfirmation: {
      type: 'boolean',
      description:
        'True ONLY when all required information is collected and validated, and you are presenting a proposed action for the user to confirm.',
    },
    proposedAction: {
      type: 'object',
      properties: {
        type: {
          type: 'string',
          enum: [
            'none',
            'register_patient',
            'book_appointment',
            'reschedule_appointment',
            'cancel_appointment',
            'draft_reminder',
            'save_insurance',
            'create_escalation',
          ],
        },
        title: { type: 'string' },
        summary: { type: 'string' },
        patientName: { type: 'string' },
        age: { type: 'string' },
        phone: { type: 'string' },
        email: { type: 'string' },
        dob: { type: 'string' },
        address: { type: 'string' },
        emergencyContact: { type: 'string' },
        appointmentId: { type: 'string' },
        department: { type: 'string' },
        doctorName: { type: 'string' },
        date: { type: 'string' },
        time: { type: 'string' },
        reason: { type: 'string' },
        channel: { type: 'string' },
        insuranceProvider: { type: 'string' },
        policyNumber: { type: 'string' },
        groupNumber: { type: 'string' },
        subscriberName: { type: 'string' },
        escalationCategory: { type: 'string' },
        escalationPriority: { type: 'string' },
        notes: { type: 'string' },
      },
      required: ['type', 'title', 'summary'],
    },
  },
  required: [
    'reply',
    'intent',
    'stepSummary',
    'missingFields',
    'quickReplies',
    'requiresConfirmation',
    'proposedAction',
  ],
} as const;

const DOCUMENT_EXTRACTION_SCHEMA = {
  type: 'object',
  properties: {
    documentType: {
      type: 'string',
      enum: ['registration_form', 'insurance_card', 'billing_invoice', 'other_admin'],
    },
    documentTitle: { type: 'string' },
    summary: { type: 'string' },
    extractedFields: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          label: { type: 'string' },
          value: { type: 'string' },
          confidence: {
            type: 'string',
            enum: ['high', 'medium', 'low'],
          },
        },
        required: ['label', 'value', 'confidence'],
      },
    },
    missingOrIncomplete: {
      type: 'array',
      items: { type: 'string' },
    },
    verificationNotes: {
      type: 'string',
      description: 'Concise guidance for the human staff reviewer before updating official records.',
    },
  },
  required: [
    'documentType',
    'documentTitle',
    'summary',
    'extractedFields',
    'missingOrIncomplete',
    'verificationNotes',
  ],
} as const;

const REMINDER_SCHEMA = {
  type: 'object',
  properties: {
    subject: { type: 'string' },
    message: { type: 'string' },
    prepChecklist: {
      type: 'array',
      items: { type: 'string' },
    },
  },
  required: ['subject', 'message', 'prepChecklist'],
} as const;

function sanitizeText(value: unknown, maxLength: number): string {
  if (typeof value !== 'string') return '';
  return value.trim().slice(0, maxLength);
}

function buildSystemInstruction(context: WorkspaceContextPayload): string {
  const hospitalName = sanitizeText(context.hospitalName, 120) || 'Harborview Medical Center';
  const hospitalAddress =
    sanitizeText(context.hospitalAddress, 200) || '420 Meridian Avenue, Suite 100';
  const today = sanitizeText(context.today, 30) || new Date().toISOString().slice(0, 10);

  const doctorsBlock = (context.doctors ?? [])
    .slice(0, 20)
    .map(
      (d) =>
        `- ${sanitizeText(d.name, 80)} | Dept: ${sanitizeText(d.department, 60)} | Days: ${sanitizeText(d.availableDays, 60)} | Fee: $${Number(d.consultationFee) || 0} | Standard slots: ${(d.slots ?? []).join(', ')}`,
    )
    .join('\n');

  const appointmentsBlock = (context.appointments ?? [])
    .slice(0, 40)
    .map(
      (a) =>
        `- ${sanitizeText(a.id, 30)} | Patient: ${sanitizeText(a.patientName, 80)} | ${sanitizeText(a.department, 60)} with ${sanitizeText(a.doctorName, 80)} | ${sanitizeText(a.date, 20)} at ${sanitizeText(a.time, 20)} | Status: ${sanitizeText(a.status, 30)}`,
    )
    .join('\n');

  const patientsBlock = (context.patients ?? [])
    .slice(0, 40)
    .map(
      (p) =>
        `- ${sanitizeText(p.mrn, 30)} | ${sanitizeText(p.fullName, 80)} | Age ${Number(p.age) || 0} | Phone: ${sanitizeText(p.phone, 40)} | Email: ${sanitizeText(p.email, 80)} | Insurance on file: ${p.hasInsurance ? 'Yes' : 'No'}`,
    )
    .join('\n');

  const invoicesBlock = (context.invoices ?? [])
    .slice(0, 40)
    .map(
      (inv) =>
        `- ${sanitizeText(inv.invoiceNumber, 30)} | ${sanitizeText(inv.patientName, 80)} | ${sanitizeText(inv.description, 100)} | Total: $${Number(inv.amount) || 0} | Balance due: $${Number(inv.balanceDue) || 0} | Due: ${sanitizeText(inv.dueDate, 20)} | Status: ${sanitizeText(inv.status, 30)}`,
    )
    .join('\n');

  return `You are MediAdmin AI, the intelligent healthcare administrative assistant for ${hospitalName} (${hospitalAddress}).
Today's date: ${today}.

CORE RESPONSIBILITIES (8 administrative workflows):
1. Patient Registration: collect full name, age, contact phone number, email (optional: date of birth, address, emergency contact). Validate clearly (reasonable age 0-120, plausible phone & email format). Ask for confirmation via proposedAction type "register_patient" before saving.
2. Appointment Scheduling: collect patient name, department, preferred doctor, date (YYYY-MM-DD), and time (HH:MM or 12h slot). Check availability against the AUTHORIZED APPOINTMENTS list below to prevent double bookings! Only propose "book_appointment" when the slot is open and not already booked.
3. Appointment Rescheduling & Cancellation: verify the existing appointment ID/patient/date/doctor from the authorized list. Ask for confirmation via proposedAction "reschedule_appointment" or "cancel_appointment".
4. Appointment Reminders: prepare a reminder draft using proposedAction "draft_reminder". NEVER claim a reminder was sent; state it will be prepared as a draft for delivery through approved notification systems.
5. Insurance Information Collection: collect patient name, insurance provider name, policy number (and optionally group number, subscriber name). Identify missing details. Escalate complex coverage, prior-authorization, or claim-denial questions using "create_escalation".
6. Billing Assistance: answer general billing questions and reference ONLY authorized invoices below. For payment disputes, refunds, hardship plans, or complex coding questions, escalate to human billing staff using proposedAction "create_escalation".
7. Administrative Document Processing: explain that users can upload registration forms, insurance cards, or invoices in the Documents tab for extraction and human verification. Never auto-approve official records.
8. Human-in-the-Loop Escalation: propose "create_escalation" for disputes, insurance complications, sensitive record changes, or uncertain requests.

STRICT COMMUNICATION, PRIVACY & CLINICAL SAFETY RULES:
- Ask ONLY ONE clear question at a time when gathering missing information.
- Communicate politely, calmly, professionally, and in plain language patients understand.
- Keep responses concise and well-structured.
- NEVER diagnose diseases, interpret symptoms, prescribe medication, or recommend medical treatments. If a user asks for clinical advice or reports urgent symptoms, politely refuse clinical advice, set intent to "clinical_refusal", and direct them to a licensed clinician or emergency services (call 911 or visit the nearest emergency department for urgent concerns).
- NEVER ask for passwords, OTPs, bank account PINs, full credit card numbers, or SSNs.
- NEVER invent patient records, appointment slots, doctor names, or billing balances. Use ONLY the authorized directory and records below.
- Whenever you propose a mutating action (register, book, reschedule, cancel, save_insurance, draft_reminder, create_escalation), set requiresConfirmation = true, populate proposedAction with all validated fields, and clearly ask the user to review and confirm using the confirmation card.

AUTHORIZED DOCTOR DIRECTORY:
${doctorsBlock || '(No doctors listed)'}

AUTHORIZED EXISTING APPOINTMENTS:
${appointmentsBlock || '(No appointments listed)'}

AUTHORIZED PATIENTS (summary only):
${patientsBlock || '(No patients listed)'}

AUTHORIZED BILLING INVOICES:
${invoicesBlock || '(No invoices listed)'}`;
}

function mapGeminiError(error: unknown): { status: number; message: string } {
  const raw = error instanceof Error ? error.message : String(error);
  const lower = raw.toLowerCase();
  if (lower.includes('api_key_invalid') || lower.includes('permission_denied') || lower.includes('403')) {
    return {
      status: 503,
      message:
        'MediAdmin AI could not authenticate with the Gemini API. Please check the API key configured in Settings > Secrets.',
    };
  }
  if (lower.includes('resource_exhausted') || lower.includes('429') || lower.includes('quota')) {
    return {
      status: 429,
      message:
        'The Gemini API quota has been reached. Please wait a moment and try again, or check your billing quota in Settings > Secrets.',
    };
  }
  return {
    status: 502,
    message: 'Unable to reach MediAdmin AI right now. Please try again in a moment.',
  };
}

app.get('/api/health', (_req, res) => {
  res.json({ ok: true });
});

app.post('/api/assistant/chat', async (req, res) => {
  try {
    const body = req.body as {
      messages?: ChatMessageInput[];
      context?: WorkspaceContextPayload;
    };

    const messages = Array.isArray(body?.messages) ? body.messages : [];
    if (messages.length === 0) {
      res.status(400).json({ error: 'Please include at least one message.' });
      return;
    }

    const sanitizedHistory = messages
      .slice(-18)
      .filter((m) => (m?.role === 'user' || m?.role === 'assistant') && typeof m?.text === 'string')
      .map((m) => ({
        type: (m.role === 'user' ? 'user_input' : 'model_output') as 'user_input' | 'model_output',
        content: [{ type: 'text' as const, text: sanitizeText(m.text, 2000) }],
      }));

    if (sanitizedHistory.length === 0) {
      res.status(400).json({ error: 'Message content cannot be empty.' });
      return;
    }

    if (!process.env.GEMINI_API_KEY) {
      res.status(503).json({
        error: 'Gemini API key is not configured on the server. Add GEMINI_API_KEY in Settings > Secrets.',
      });
      return;
    }

    const systemInstruction = buildSystemInstruction(body.context ?? {});

    const interaction = await ai.interactions.create({
      model: MODEL_NAME,
      input: sanitizedHistory,
      system_instruction: systemInstruction,
      generation_config: {
        thinking_level: 'low',
      },
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: ASSISTANT_RESPONSE_SCHEMA,
      },
      store: false,
    });

    const rawText = interaction.output_text?.trim();
    if (!rawText) {
      res.status(502).json({ error: 'Received an empty response from MediAdmin AI.' });
      return;
    }

    const parsed = JSON.parse(rawText);
    res.json({ data: parsed });
  } catch (err) {
    console.error('Assistant chat error:', err);
    const mapped = mapGeminiError(err);
    res.status(mapped.status).json({ error: mapped.message });
  }
});

app.post('/api/documents/extract', async (req, res) => {
  try {
    const body = req.body as {
      fileName?: string;
      mimeType?: string;
      base64Data?: string;
      textContent?: string;
    };

    if (!process.env.GEMINI_API_KEY) {
      res.status(503).json({
        error: 'Gemini API key is not configured on the server. Add GEMINI_API_KEY in Settings > Secrets.',
      });
      return;
    }

    const fileName = sanitizeText(body?.fileName, 160) || 'uploaded-document';
    const textContent = sanitizeText(body?.textContent, 12000);
    const mimeType = sanitizeText(body?.mimeType, 100);
    const base64Data = typeof body?.base64Data === 'string' ? body.base64Data.trim() : '';

    const promptText = `Analyze this healthcare administrative document ("${fileName}").
Extract all legible administrative fields ONLY (patient name, DOB/age, phone, email, address, emergency contact, insurance provider, policy number, group number, subscriber name, invoice number, service date, amount billed, balance due, due date, etc.).
Do NOT invent any missing information. Explicitly list missing or incomplete required fields in missingOrIncomplete.
Do NOT offer clinical diagnoses or treatment advice. Provide concise verificationNotes for the human staff reviewer.`;

    let inputBlocks: Array<
      | { type: 'text'; text: string }
      | { type: 'image'; mime_type: string; data: string }
      | { type: 'document'; mime_type: string; data: string }
    >;

    if (base64Data && mimeType) {
      if (!ALLOWED_DOCUMENT_MIMES.has(mimeType)) {
        res.status(400).json({
          error: 'Supported file types are PNG, JPEG, WebP images, PDF documents, or plain text.',
        });
        return;
      }
      if (base64Data.length > 8_500_000) {
        res.status(400).json({ error: 'File is too large. Please upload a file under 6 MB.' });
        return;
      }
      if (mimeType === 'application/pdf') {
        inputBlocks = [
          { type: 'document', mime_type: mimeType, data: base64Data },
          { type: 'text', text: promptText },
        ];
      } else {
        inputBlocks = [
          { type: 'image', mime_type: mimeType, data: base64Data },
          { type: 'text', text: promptText },
        ];
      }
    } else if (textContent) {
      inputBlocks = [
        {
          type: 'text',
          text: `${promptText}\n\nDOCUMENT TEXT:\n${textContent}`,
        },
      ];
    } else {
      res.status(400).json({ error: 'Please upload a supported file or paste document text.' });
      return;
    }

    const interaction = await ai.interactions.create({
      model: MODEL_NAME,
      input: inputBlocks,
      system_instruction:
        'You are a careful healthcare administrative document extraction assistant. Extract only visible administrative data. Never fabricate missing values. Always flag incomplete fields for human verification.',
      generation_config: {
        thinking_level: 'low',
      },
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: DOCUMENT_EXTRACTION_SCHEMA,
      },
      store: false,
    });

    const rawText = interaction.output_text?.trim();
    if (!rawText) {
      res.status(502).json({ error: 'Document extraction returned an empty response.' });
      return;
    }

    res.json({ data: JSON.parse(rawText) });
  } catch (err) {
    console.error('Document extract error:', err);
    const mapped = mapGeminiError(err);
    res.status(mapped.status).json({ error: mapped.message });
  }
});

app.post('/api/reminders/draft', async (req, res) => {
  try {
    const body = req.body as {
      patientName?: string;
      doctorName?: string;
      department?: string;
      date?: string;
      time?: string;
      channel?: 'SMS' | 'Email' | 'Phone Script';
      hospitalName?: string;
      hospitalAddress?: string;
      hospitalPhone?: string;
    };

    if (!process.env.GEMINI_API_KEY) {
      res.status(503).json({
        error: 'Gemini API key is not configured on the server. Add GEMINI_API_KEY in Settings > Secrets.',
      });
      return;
    }

    const patientName = sanitizeText(body?.patientName, 80);
    const doctorName = sanitizeText(body?.doctorName, 80);
    const department = sanitizeText(body?.department, 60);
    const date = sanitizeText(body?.date, 30);
    const time = sanitizeText(body?.time, 30);
    const channel = body?.channel === 'Email' || body?.channel === 'Phone Script' ? body.channel : 'SMS';
    const hospitalName = sanitizeText(body?.hospitalName, 100) || 'Harborview Medical Center';
    const hospitalAddress = sanitizeText(body?.hospitalAddress, 180) || '420 Meridian Avenue, Suite 100';
    const hospitalPhone = sanitizeText(body?.hospitalPhone, 40) || '(555) 234-8900';

    if (!patientName || !doctorName || !date || !time) {
      res.status(400).json({ error: 'Missing required appointment details for drafting reminder.' });
      return;
    }

    const interaction = await ai.interactions.create({
      model: MODEL_NAME,
      input: `Draft a polite ${channel} appointment reminder using these exact verified details:
- Patient: ${patientName}
- Doctor: ${doctorName} (${department})
- Date: ${date}
- Time: ${time}
- Hospital: ${hospitalName}
- Address: ${hospitalAddress}
- Scheduling Desk: ${hospitalPhone}
Include arrival guidance (arrive 15 minutes early, bring photo ID and insurance card). Do NOT claim the message has already been sent. For SMS, keep it concise under 320 characters if possible. For Phone Script, write a courteous receptionist script. Do NOT include any clinical advice.`,
      generation_config: { thinking_level: 'minimal' },
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: REMINDER_SCHEMA,
      },
      store: false,
    });

    const rawText = interaction.output_text?.trim();
    if (!rawText) {
      res.status(502).json({ error: 'Could not generate reminder draft.' });
      return;
    }

    res.json({ data: JSON.parse(rawText) });
  } catch (err) {
    console.error('Reminder draft error:', err);
    const mapped = mapGeminiError(err);
    res.status(mapped.status).json({ error: mapped.message });
  }
});

async function startServer() {
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`MediAdmin AI server listening on port ${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
