import 'dotenv/config';
import crypto from 'crypto';
import express, { NextFunction, Request, Response } from 'express';
import fs from 'fs';
import path from 'path';
import { GoogleGenAI, Type } from '@google/genai';

const PORT = 3000;
const SESSION_SECRET = process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex');
const VALID_ROLES = new Set(['super_admin', 'hospital_admin', 'bme_admin', 'clinical_user']);

interface SessionPayload {
  name: string;
  email: string;
  role: string;
  hospitalName: string;
  exp: number;
}

function signSessionToken(payload: SessionPayload): string {
  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(encoded).digest('base64url');
  return `${encoded}.${sig}`;
}

function verifySessionToken(token: string): SessionPayload | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;
  const expectedSig = crypto.createHmac('sha256', SESSION_SECRET).update(encoded).digest('base64url');
  const sigBuf = Buffer.from(sig);
  const expectedBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
    return null;
  }
  try {
    const parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as SessionPayload;
    if (!parsed || typeof parsed.exp !== 'number' || Date.now() > parsed.exp) return null;
    if (!VALID_ROLES.has(parsed.role)) return null;
    return parsed;
  } catch {
    return null;
  }
}

function requireAuth(req: Request, res: Response, next: NextFunction) {
  const authHeader = req.headers.authorization || '';
  if (!authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Authentication required. Please sign in to run AI diagnostics.' });
    return;
  }
  const token = authHeader.slice(7).trim();
  const session = verifySessionToken(token);
  if (!session) {
    res.status(401).json({ error: 'Session expired or invalid. Please sign in again.' });
    return;
  }
  (req as Request & { session?: SessionPayload }).session = session;
  next();
}

interface EquipmentInput {
  assetTag: string;
  name: string;
  equipmentType: string;
  manufacturer: string;
  model: string;
  department: string;
  criticality: string;
  status: string;
  operatingHours: number;
  failureCount: number;
  totalDowntimeHours: number;
  lastPmDate: string;
  nextCalDate: string;
  calStatus: string;
  recentFaults: string[];
}

function requireSuperAdmin(req: Request, res: Response, next: NextFunction) {
  const session = (req as Request & { session?: SessionPayload }).session;
  if (!session || session.role !== 'super_admin') {
    res.status(403).json({ error: 'Super Admin access is required to manage Brevo email configuration.' });
    return;
  }
  next();
}

function sanitizeText(val: unknown, maxLen = 160): string {
  if (typeof val !== 'string') return '';
  return val.replace(/[\r\n\t]+/g, ' ').trim().slice(0, maxLen);
}

function sanitizeMultiline(val: unknown, maxLen = 2000): string {
  if (typeof val !== 'string') return '';
  return val.replace(/\r\n/g, '\n').trim().slice(0, maxLen);
}

function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) && email.length <= 160;
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, aiConfigured: Boolean(process.env.GEMINI_API_KEY) });
  });

  app.post('/api/auth/session', (req, res) => {
    const name = sanitizeText(req.body?.name, 80);
    const email = sanitizeText(req.body?.email, 120).toLowerCase();
    const role = sanitizeText(req.body?.role, 32);
    const hospitalName = sanitizeText(req.body?.hospitalName, 120) || 'SunMedX Biomedical Services';

    if (!name || !email || !email.includes('@')) {
      res.status(400).json({ error: 'Valid staff name and work email are required.' });
      return;
    }
    if (!VALID_ROLES.has(role)) {
      res.status(400).json({ error: 'Invalid access role selected.' });
      return;
    }

    const payload: SessionPayload = {
      name,
      email,
      role,
      hospitalName,
      exp: Date.now() + 12 * 60 * 60 * 1000,
    };
    const token = signSessionToken(payload);
    res.json({
      token,
      user: { name: payload.name, email: payload.email, role: payload.role, hospitalName: payload.hospitalName },
    });
  });

  app.post('/api/predictive-maintenance', requireAuth, async (req, res) => {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      res.status(503).json({
        error: 'GEMINI_API_KEY is not configured on the server. Add GEMINI_API_KEY in Secrets to enable AI Predictive Maintenance.',
      });
      return;
    }

    const rawList = req.body?.equipments;
    if (!Array.isArray(rawList) || rawList.length === 0) {
      res.status(400).json({ error: 'Register at least one active biomedical equipment unit to run predictive analysis.' });
      return;
    }

    const equipments: EquipmentInput[] = rawList.slice(0, 60).map((item) => ({
      assetTag: sanitizeText(item?.assetTag, 40) || 'UNKNOWN',
      name: sanitizeText(item?.name, 80) || 'Medical Equipment',
      equipmentType: sanitizeText(item?.equipmentType, 80) || 'General Biomedical',
      manufacturer: sanitizeText(item?.manufacturer, 60),
      model: sanitizeText(item?.model, 60),
      department: sanitizeText(item?.department, 60),
      criticality: sanitizeText(item?.criticality, 40),
      status: sanitizeText(item?.status, 30),
      operatingHours: Math.max(0, Math.min(200000, Number(item?.operatingHours) || 0)),
      failureCount: Math.max(0, Math.min(500, Number(item?.failureCount) || 0)),
      totalDowntimeHours: Math.max(0, Math.min(50000, Number(item?.totalDowntimeHours) || 0)),
      lastPmDate: sanitizeText(item?.lastPmDate, 20),
      nextCalDate: sanitizeText(item?.nextCalDate, 20),
      calStatus: sanitizeText(item?.calStatus, 25),
      recentFaults: Array.isArray(item?.recentFaults)
        ? item.recentFaults.slice(0, 5).map((f: unknown) => sanitizeText(f, 120)).filter(Boolean)
        : [],
    }));

    try {
      const ai = new GoogleGenAI({
        apiKey,
        httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
      });

      const prompt = [
        'You are a senior Hospital Biomedical Engineering reliability analyst.',
        'Analyze the hospital biomedical equipment fleet telemetry below (operating hours, breakdown counts, downtime, recent fault patterns, calibration status, and criticality).',
        'Predict near-term failure risk for each asset and identify concrete preventive actions and spare parts to stock.',
        'Base every prediction strictly on the provided equipment telemetry and engineering failure modes for each device category.',
        '',
        JSON.stringify(equipments, null, 2),
      ].join('\n');

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: prompt,
        config: {
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              fleetSummary: {
                type: Type.STRING,
                description: 'Concise 2-3 sentence clinical engineering reliability overview across the fleet.',
              },
              highestRiskAssetTag: {
                type: Type.STRING,
                description: 'Asset tag requiring most urgent engineering attention.',
              },
              preventivePriorities: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
                description: '3 to 5 prioritized preventive maintenance or spare-part stocking actions.',
              },
              assetPredictions: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    assetTag: { type: Type.STRING },
                    riskLevel: { type: Type.STRING, enum: ['Low', 'Elevated', 'Critical'] },
                    failureProbabilityPct: { type: Type.INTEGER },
                    predictedWindow: { type: Type.STRING },
                    likelyFailureMode: { type: Type.STRING },
                    recommendedAction: { type: Type.STRING },
                    recommendedSpares: { type: Type.STRING },
                  },
                  required: [
                    'assetTag',
                    'riskLevel',
                    'failureProbabilityPct',
                    'predictedWindow',
                    'likelyFailureMode',
                    'recommendedAction',
                    'recommendedSpares',
                  ],
                },
              },
            },
            required: ['fleetSummary', 'highestRiskAssetTag', 'preventivePriorities', 'assetPredictions'],
          },
        },
      });

      const text = response.text;
      if (!text) {
        res.status(502).json({ error: 'AI service returned an empty diagnostic response.' });
        return;
      }

      const parsed = JSON.parse(text);
      res.json({
        generatedAt: new Date().toISOString(),
        ...parsed,
      });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Predictive maintenance AI analysis failed.';
      res.status(502).json({ error: msg });
    }
  });

  app.post('/api/ai-course-builder', requireAuth, async (req, res) => {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      res.status(503).json({
        error: 'GEMINI_API_KEY is not configured on the server. Add GEMINI_API_KEY in Secrets to use AI Course Builder.',
      });
      return;
    }

    const topic = sanitizeText(req.body?.topic, 160);
    const audience = sanitizeText(req.body?.audience, 80) || 'Multidisciplinary Clinical Team';
    const level = req.body?.level === 'Advanced' ? 'Advanced' : 'Basic';
    const mode = req.body?.mode === 'Classroom + Lab' ? 'Classroom + Lab' : 'Hands-On Clinical';
    const focusNotes = sanitizeText(req.body?.focusNotes, 300);

    if (!topic) {
      res.status(400).json({ error: 'Please enter an equipment category or clinical training topic.' });
      return;
    }

    try {
      const ai = new GoogleGenAI({
        apiKey,
        httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
      });

      const prompt = [
        'You are a senior Hospital Biomedical Engineering & Clinical Nurse Educator.',
        'Design a structured, practical hospital biomedical training curriculum for clinical staff.',
        `Topic / Equipment: ${topic}`,
        `Target Audience: ${audience}`,
        `Competency Level: ${level}`,
        `Delivery Mode: ${mode}`,
        focusNotes ? `Additional Focus Notes: ${focusNotes}` : '',
        'Include pre-use safety verification, alarm troubleshooting, electrical/patient safety (IS/IEC 60601-1), infection control disinfection, and escalation workflow where applicable.',
      ]
        .filter(Boolean)
        .join('\n');

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: prompt,
        config: {
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              title: {
                type: Type.STRING,
                description: 'Concise, professional course title for hospital staff.',
              },
              category: {
                type: Type.STRING,
                enum: ['Equipment Operational Training', 'Application Training', 'NABH Training'],
              },
              recommendedSeats: {
                type: Type.INTEGER,
                description: 'Recommended batch capacity between 10 and 40.',
              },
              syllabus: {
                type: Type.STRING,
                description: 'Clear 2-3 sentence overview of course syllabus and clinical outcomes.',
              },
              modules: {
                type: Type.ARRAY,
                description: '3 to 5 structured training modules in sequence.',
                items: {
                  type: Type.OBJECT,
                  properties: {
                    moduleNo: { type: Type.INTEGER },
                    title: { type: Type.STRING },
                    durationMinutes: { type: Type.INTEGER },
                    keyObjectives: {
                      type: Type.ARRAY,
                      items: { type: Type.STRING },
                    },
                  },
                  required: ['moduleNo', 'title', 'durationMinutes', 'keyObjectives'],
                },
              },
              competencyChecklist: {
                type: Type.ARRAY,
                description: '3 to 5 practical hands-on competency sign-off checkpoints.',
                items: { type: Type.STRING },
              },
            },
            required: ['title', 'category', 'recommendedSeats', 'syllabus', 'modules', 'competencyChecklist'],
          },
        },
      });

      const text = response.text;
      if (!text) {
        res.status(502).json({ error: 'AI service returned an empty curriculum response.' });
        return;
      }

      const parsed = JSON.parse(text);
      res.json({
        generatedAt: new Date().toISOString(),
        level,
        mode,
        ...parsed,
      });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'AI course curriculum generation failed.';
      res.status(502).json({ error: msg });
    }
  });

  app.get('/api/brevo/status', requireAuth, requireSuperAdmin, (_req, res) => {
    res.json({
      apiKeyConfigured: Boolean(process.env.BREVO_API_KEY?.trim()),
      defaultSenderEmail: sanitizeText(process.env.BREVO_SENDER_EMAIL, 160),
      defaultSenderName: sanitizeText(process.env.BREVO_SENDER_NAME, 120) || 'SunMedX Biomedical Services',
    });
  });

  app.post('/api/brevo/verify', requireAuth, requireSuperAdmin, async (_req, res) => {
    const apiKey = process.env.BREVO_API_KEY?.trim();
    if (!apiKey) {
      res.status(503).json({
        error: 'BREVO_API_KEY is not configured on the server. Add BREVO_API_KEY to Secrets or environment variables first.',
      });
      return;
    }

    try {
      const [acctRes, sendersRes] = await Promise.all([
        fetch('https://api.brevo.com/v3/account', {
          headers: { 'api-key': apiKey, Accept: 'application/json' },
        }),
        fetch('https://api.brevo.com/v3/senders', {
          headers: { 'api-key': apiKey, Accept: 'application/json' },
        }),
      ]);

      if (!acctRes.ok) {
        const errBody = (await acctRes.json().catch(() => ({}))) as { message?: string };
        res.status(acctRes.status === 401 ? 401 : 502).json({
          error: errBody.message || 'Brevo rejected the configured API key.',
        });
        return;
      }

      const acctData = (await acctRes.json()) as {
        email?: string;
        companyName?: string;
        plan?: Array<{ type?: string; credits?: number }>;
      };

      const sendersData = sendersRes.ok
        ? ((await sendersRes.json()) as {
            senders?: Array<{ id?: number; name?: string; email?: string; active?: boolean }>;
          })
        : { senders: [] };

      res.json({
        verified: true,
        accountEmail: acctData.email || '',
        companyName: acctData.companyName || '',
        planType: acctData.plan?.[0]?.type || 'Standard',
        senders: (sendersData.senders || []).map((s) => ({
          id: s.id ?? 0,
          name: s.name || '',
          email: s.email || '',
          active: Boolean(s.active),
        })),
      });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Unable to reach Brevo API.';
      res.status(502).json({ error: msg });
    }
  });

  app.post('/api/brevo/send-test', requireAuth, requireSuperAdmin, async (req, res) => {
    const apiKey = process.env.BREVO_API_KEY?.trim();
    if (!apiKey) {
      res.status(503).json({
        error: 'BREVO_API_KEY is not configured on the server. Add BREVO_API_KEY to Secrets or environment variables.',
      });
      return;
    }

    const senderEmail = sanitizeText(req.body?.senderEmail || process.env.BREVO_SENDER_EMAIL, 160).toLowerCase();
    const senderName =
      sanitizeText(req.body?.senderName || process.env.BREVO_SENDER_NAME, 120) || 'SunMedX Biomedical Services';
    const replyToEmail = sanitizeText(req.body?.replyToEmail, 160).toLowerCase();
    const toEmail = sanitizeText(req.body?.toEmail, 160).toLowerCase();
    const subject = sanitizeText(req.body?.subject, 200) || 'SunMedX Biomedical Alert — Brevo Test';
    const message =
      sanitizeMultiline(req.body?.message, 2000) ||
      'This is a transactional email verification test from SunMedX Biomedical Services via Brevo.';

    if (!isValidEmail(senderEmail)) {
      res.status(400).json({ error: 'Please specify a valid verified Brevo sender email address.' });
      return;
    }
    if (!isValidEmail(toEmail)) {
      res.status(400).json({ error: 'Please specify a valid recipient email address.' });
      return;
    }
    if (replyToEmail && !isValidEmail(replyToEmail)) {
      res.status(400).json({ error: 'Reply-To email address is invalid.' });
      return;
    }

    const htmlContent = `
      <div style="font-family:Inter,Arial,sans-serif;max-width:560px;margin:0 auto;padding:24px;border:1px solid #e2e8f0;border-radius:12px;background:#ffffff;color:#0f172a;">
        <div style="font-size:12px;font-weight:700;color:#0B7CB8;text-transform:uppercase;letter-spacing:0.06em;">SunMedX Biomedical Services</div>
        <h2 style="margin:8px 0 12px;font-size:18px;color:#0f172a;">${escapeHtml(subject)}</h2>
        <p style="margin:0 0 16px;font-size:14px;line-height:1.6;color:#334155;white-space:pre-line;">${escapeHtml(message)}</p>
        <div style="padding-top:12px;border-top:1px solid #e2e8f0;font-size:12px;color:#64748b;">
          Dispatched via Brevo Transactional Email API
        </div>
      </div>
    `;

    try {
      const brevoPayload: Record<string, unknown> = {
        sender: { name: senderName, email: senderEmail },
        to: [{ email: toEmail }],
        subject,
        textContent: message,
        htmlContent,
      };
      if (replyToEmail) {
        brevoPayload.replyTo = { email: replyToEmail };
      }

      const brevoRes = await fetch('https://api.brevo.com/v3/smtp/email', {
        method: 'POST',
        headers: {
          'api-key': apiKey,
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        body: JSON.stringify(brevoPayload),
      });

      const body = (await brevoRes.json().catch(() => ({}))) as { messageId?: string; message?: string };
      if (!brevoRes.ok) {
        res.status(brevoRes.status === 401 ? 401 : 400).json({
          error: body.message || 'Brevo failed to send the test email. Verify your sender email is validated in Brevo.',
        });
        return;
      }

      res.json({
        ok: true,
        messageId: body.messageId || 'sent',
        sentAt: new Date().toISOString(),
      });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Brevo email dispatch error.';
      res.status(502).json({ error: msg });
    }
  });

  app.post('/api/ai-email-draft', requireAuth, requireSuperAdmin, async (req, res) => {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      res.status(503).json({
        error: 'GEMINI_API_KEY is not configured on the server. Add GEMINI_API_KEY in Secrets to draft campaigns with AI.',
      });
      return;
    }

    const campaignGoal = sanitizeText(req.body?.campaignGoal, 300);
    const segment = sanitizeText(req.body?.segment, 80) || 'All Subscribers';
    const brandName = sanitizeText(req.body?.brandBrief?.brandName, 80) || 'SunMedX';
    const voice = sanitizeText(req.body?.brandBrief?.voice, 240) || 'Calm, precise, evidence-led. No hype, no exclamation marks.';
    const positioning = sanitizeText(req.body?.brandBrief?.positioning, 400);
    const audience = sanitizeText(req.body?.brandBrief?.audience, 300);

    if (!campaignGoal) {
      res.status(400).json({ error: 'Please describe the email campaign goal or announcement topic.' });
      return;
    }

    try {
      const ai = new GoogleGenAI({
        apiKey,
        httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
      });

      const prompt = [
        `You are writing an email campaign on behalf of "${brandName}".`,
        `Brand Voice: ${voice}`,
        positioning ? `Brand Positioning: ${positioning}` : '',
        audience ? `Primary Audience: ${audience}` : '',
        `Target Segment: ${segment}`,
        `Campaign Goal / Topic: ${campaignGoal}`,
        'Write a crisp, high-trust email grounded strictly in the Brand Brief above. Keep paragraphs concise and actionable.',
      ]
        .filter(Boolean)
        .join('\n');

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: prompt,
        config: {
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              title: { type: Type.STRING, description: 'Short internal campaign title.' },
              subject: { type: Type.STRING, description: 'Clear email subject line matching brand voice.' },
              previewText: { type: Type.STRING, description: 'Short inbox preview preheader under 110 characters.' },
              body: { type: Type.STRING, description: 'Plain-text email body with clean paragraphs and sign-off.' },
            },
            required: ['title', 'subject', 'previewText', 'body'],
          },
        },
      });

      const text = response.text;
      if (!text) {
        res.status(502).json({ error: 'AI service returned an empty email draft.' });
        return;
      }

      res.json(JSON.parse(text));
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'AI email draft generation failed.';
      res.status(502).json({ error: msg });
    }
  });

  app.post('/api/brevo/send-campaign', requireAuth, requireSuperAdmin, async (req, res) => {
    const apiKey = process.env.BREVO_API_KEY?.trim();
    if (!apiKey) {
      res.status(503).json({
        error: 'BREVO_API_KEY is not configured on the server. Add BREVO_API_KEY in Secrets before sending campaigns.',
      });
      return;
    }

    const brandName = sanitizeText(req.body?.brandName, 80) || 'SunMedX';
    const senderEmail = sanitizeText(req.body?.senderEmail || process.env.BREVO_SENDER_EMAIL, 160).toLowerCase();
    const senderName =
      sanitizeText(req.body?.senderName || process.env.BREVO_SENDER_NAME, 120) || brandName;
    const replyToEmail = sanitizeText(req.body?.replyToEmail, 160).toLowerCase();
    const subject = sanitizeText(req.body?.subject, 200);
    const previewText = sanitizeText(req.body?.previewText, 200);
    const bodyText = sanitizeMultiline(req.body?.body, 6000);
    const rawRecipients = Array.isArray(req.body?.recipients) ? req.body.recipients.slice(0, 50) : [];

    if (!isValidEmail(senderEmail)) {
      res.status(400).json({ error: 'Configure a valid verified Brevo sender email in Brevo Setup first.' });
      return;
    }
    if (replyToEmail && !isValidEmail(replyToEmail)) {
      res.status(400).json({ error: 'Reply-To email address is invalid.' });
      return;
    }
    if (!subject || !bodyText) {
      res.status(400).json({ error: 'Email subject and message body are required.' });
      return;
    }

    const validRecipients = rawRecipients
      .map((r: unknown) => {
        const rec = (r && typeof r === 'object' ? r : {}) as Record<string, unknown>;
        return {
          name: sanitizeText(rec.name, 80) || 'Subscriber',
          email: sanitizeText(rec.email, 160).toLowerCase(),
        };
      })
      .filter((r: { name: string; email: string }) => isValidEmail(r.email));

    if (validRecipients.length === 0) {
      res.status(400).json({ error: 'Select at least one subscribed contact with a valid email address.' });
      return;
    }

    const htmlContent = `
      <div style="font-family:Inter,Arial,sans-serif;max-width:600px;margin:0 auto;padding:28px;border:1px solid #e2e8f0;border-radius:14px;background:#ffffff;color:#0f172a;">
        ${previewText ? `<div style="display:none;max-height:0;overflow:hidden;">${escapeHtml(previewText)}</div>` : ''}
        <div style="font-size:12px;font-weight:700;color:#0B7CB8;text-transform:uppercase;letter-spacing:0.06em;">${escapeHtml(brandName)}</div>
        <h2 style="margin:10px 0 16px;font-size:20px;line-height:1.3;color:#0f172a;">${escapeHtml(subject)}</h2>
        <div style="font-size:14px;line-height:1.7;color:#334155;white-space:pre-line;">${escapeHtml(bodyText)}</div>
        <div style="margin-top:24px;padding-top:14px;border-top:1px solid #e2e8f0;font-size:12px;color:#64748b;">
          Sent by ${escapeHtml(senderName)} via Brevo
        </div>
      </div>
    `;

    let sentCount = 0;
    let failedCount = 0;
    const messageIds: string[] = [];
    let lastError = '';

    for (const recipient of validRecipients) {
      try {
        const brevoPayload: Record<string, unknown> = {
          sender: { name: senderName, email: senderEmail },
          to: [{ email: recipient.email, name: recipient.name }],
          subject,
          textContent: bodyText,
          htmlContent,
        };
        if (replyToEmail) {
          brevoPayload.replyTo = { email: replyToEmail };
        }
        const brevoRes = await fetch('https://api.brevo.com/v3/smtp/email', {
          method: 'POST',
          headers: {
            'api-key': apiKey,
            'Content-Type': 'application/json',
            Accept: 'application/json',
          },
          body: JSON.stringify(brevoPayload),
        });
        const data = (await brevoRes.json().catch(() => ({}))) as { messageId?: string; message?: string };
        if (brevoRes.ok) {
          sentCount += 1;
          if (data.messageId) messageIds.push(data.messageId);
        } else {
          failedCount += 1;
          lastError = data.message || 'Brevo delivery rejected.';
        }
      } catch (err: unknown) {
        failedCount += 1;
        lastError = err instanceof Error ? err.message : 'Network error during Brevo dispatch.';
      }
    }

    if (sentCount === 0) {
      res.status(400).json({ error: lastError || 'Failed to send campaign emails via Brevo.' });
      return;
    }

    res.json({
      ok: true,
      sentCount,
      failedCount,
      messageIds,
      sentAt: new Date().toISOString(),
    });
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build output not found.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`SunMedX server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();
