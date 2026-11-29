import { GoogleGenAI, Type } from '@google/genai';

interface WorkerEnv {
  ASSETS: { fetch(request: Request): Promise<Response> };
  GEMINI_API_KEY?: string;
  BREVO_API_KEY?: string;
  BREVO_SENDER_EMAIL?: string;
  BREVO_SENDER_NAME?: string;
  SESSION_SECRET?: string;
}

interface SessionPayload {
  name: string;
  email: string;
  role: string;
  hospitalName: string;
  exp: number;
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

const VALID_ROLES = new Set(['super_admin', 'hospital_admin', 'bme_admin', 'clinical_user']);
const textEncoder = new TextEncoder();
const textDecoder = new TextDecoder();
let fallbackSessionSecretBytes: Uint8Array | null = null;

function getSecretBytes(env: WorkerEnv): Uint8Array {
  const configured = env.SESSION_SECRET?.trim();
  if (configured) {
    return textEncoder.encode(configured);
  }
  if (!fallbackSessionSecretBytes) {
    fallbackSessionSecretBytes = crypto.getRandomValues(new Uint8Array(32));
  }
  return fallbackSessionSecretBytes;
}

function toBase64Url(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function fromBase64Url(str: string): Uint8Array {
  const padded = str.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((str.length + 3) % 4);
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

async function importHmacKey(secretBytes: Uint8Array): Promise<CryptoKey> {
  const keyCopy = new Uint8Array(secretBytes);
  return crypto.subtle.importKey(
    'raw',
    keyCopy.buffer,
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign', 'verify']
  );
}

async function signSessionToken(payload: SessionPayload, env: WorkerEnv): Promise<string> {
  const encoded = toBase64Url(textEncoder.encode(JSON.stringify(payload)));
  const key = await importHmacKey(getSecretBytes(env));
  const sigBuf = await crypto.subtle.sign('HMAC', key, textEncoder.encode(encoded));
  const sig = toBase64Url(new Uint8Array(sigBuf));
  return `${encoded}.${sig}`;
}

async function verifySessionToken(token: string, env: WorkerEnv): Promise<SessionPayload | null> {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;
  try {
    const key = await importHmacKey(getSecretBytes(env));
    const sigBytes = fromBase64Url(sig);
    const sigCopy = new Uint8Array(sigBytes);
    const ok = await crypto.subtle.verify('HMAC', key, sigCopy.buffer, textEncoder.encode(encoded));
    if (!ok) return null;
    const parsed = JSON.parse(textDecoder.decode(fromBase64Url(encoded))) as SessionPayload;
    if (!parsed || typeof parsed.exp !== 'number' || Date.now() > parsed.exp) return null;
    if (!VALID_ROLES.has(parsed.role)) return null;
    return parsed;
  } catch {
    return null;
  }
}

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
  });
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

async function requireAuth(request: Request, env: WorkerEnv): Promise<SessionPayload | Response> {
  const authHeader = request.headers.get('authorization') || '';
  if (!authHeader.startsWith('Bearer ')) {
    return jsonResponse({ error: 'Authentication required. Please sign in.' }, 401);
  }
  const token = authHeader.slice(7).trim();
  const session = await verifySessionToken(token, env);
  if (!session) {
    return jsonResponse({ error: 'Session expired or invalid. Please sign in again.' }, 401);
  }
  return session;
}

export default {
  async fetch(request: Request, env: WorkerEnv): Promise<Response> {
    const url = new URL(request.url);
    const { pathname } = url;

    if (!pathname.startsWith('/api/')) {
      return env.ASSETS.fetch(request);
    }

    if (pathname === '/api/health' && request.method === 'GET') {
      return jsonResponse({ ok: true, aiConfigured: Boolean(env.GEMINI_API_KEY?.trim()) });
    }

    if (pathname === '/api/auth/session' && request.method === 'POST') {
      const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
      const name = sanitizeText(body?.name, 80);
      const email = sanitizeText(body?.email, 120).toLowerCase();
      const role = sanitizeText(body?.role, 32);
      const hospitalName = sanitizeText(body?.hospitalName, 120) || 'SunMedX Biomedical Services';

      if (!name || !email || !email.includes('@')) {
        return jsonResponse({ error: 'Valid staff name and work email are required.' }, 400);
      }
      if (!VALID_ROLES.has(role)) {
        return jsonResponse({ error: 'Invalid access role selected.' }, 400);
      }

      const payload: SessionPayload = {
        name,
        email,
        role,
        hospitalName,
        exp: Date.now() + 12 * 60 * 60 * 1000,
      };
      const token = await signSessionToken(payload, env);
      return jsonResponse({
        token,
        user: {
          name: payload.name,
          email: payload.email,
          role: payload.role,
          hospitalName: payload.hospitalName,
        },
      });
    }

    if (pathname === '/api/predictive-maintenance' && request.method === 'POST') {
      const auth = await requireAuth(request, env);
      if (auth instanceof Response) return auth;

      const apiKey = env.GEMINI_API_KEY?.trim();
      if (!apiKey) {
        return jsonResponse(
          {
            error:
              'GEMINI_API_KEY is not configured on the server. Add GEMINI_API_KEY in Cloudflare Secrets to enable AI Predictive Maintenance.',
          },
          503
        );
      }

      const body = (await request.json().catch(() => ({}))) as { equipments?: unknown[] };
      const rawList = body?.equipments;
      if (!Array.isArray(rawList) || rawList.length === 0) {
        return jsonResponse(
          { error: 'Register at least one active biomedical equipment unit to run predictive analysis.' },
          400
        );
      }

      const equipments: EquipmentInput[] = rawList.slice(0, 60).map((raw) => {
        const item = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
        return {
          assetTag: sanitizeText(item.assetTag, 40) || 'UNKNOWN',
          name: sanitizeText(item.name, 80) || 'Medical Equipment',
          equipmentType: sanitizeText(item.equipmentType, 80) || 'General Biomedical',
          manufacturer: sanitizeText(item.manufacturer, 60),
          model: sanitizeText(item.model, 60),
          department: sanitizeText(item.department, 60),
          criticality: sanitizeText(item.criticality, 40),
          status: sanitizeText(item.status, 30),
          operatingHours: Math.max(0, Math.min(200000, Number(item.operatingHours) || 0)),
          failureCount: Math.max(0, Math.min(500, Number(item.failureCount) || 0)),
          totalDowntimeHours: Math.max(0, Math.min(50000, Number(item.totalDowntimeHours) || 0)),
          lastPmDate: sanitizeText(item.lastPmDate, 20),
          nextCalDate: sanitizeText(item.nextCalDate, 20),
          calStatus: sanitizeText(item.calStatus, 25),
          recentFaults: Array.isArray(item.recentFaults)
            ? item.recentFaults.slice(0, 5).map((f) => sanitizeText(f, 120)).filter(Boolean)
            : [],
        };
      });

      try {
        const ai = new GoogleGenAI({ apiKey });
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
                fleetSummary: { type: Type.STRING },
                highestRiskAssetTag: { type: Type.STRING },
                preventivePriorities: { type: Type.ARRAY, items: { type: Type.STRING } },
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
          return jsonResponse({ error: 'AI service returned an empty diagnostic response.' }, 502);
        }
        return jsonResponse({ generatedAt: new Date().toISOString(), ...JSON.parse(text) });
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : 'Predictive maintenance AI analysis failed.';
        return jsonResponse({ error: msg }, 502);
      }
    }

    if (pathname === '/api/ai-course-builder' && request.method === 'POST') {
      const auth = await requireAuth(request, env);
      if (auth instanceof Response) return auth;

      const apiKey = env.GEMINI_API_KEY?.trim();
      if (!apiKey) {
        return jsonResponse(
          {
            error:
              'GEMINI_API_KEY is not configured on the server. Add GEMINI_API_KEY in Cloudflare Secrets to use AI Course Builder.',
          },
          503
        );
      }

      const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
      const topic = sanitizeText(body?.topic, 160);
      const audience = sanitizeText(body?.audience, 80) || 'Multidisciplinary Clinical Team';
      const level = body?.level === 'Advanced' ? 'Advanced' : 'Basic';
      const mode = body?.mode === 'Classroom + Lab' ? 'Classroom + Lab' : 'Hands-On Clinical';
      const focusNotes = sanitizeText(body?.focusNotes, 300);

      if (!topic) {
        return jsonResponse({ error: 'Please enter an equipment category or clinical training topic.' }, 400);
      }

      try {
        const ai = new GoogleGenAI({ apiKey });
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
                title: { type: Type.STRING },
                category: {
                  type: Type.STRING,
                  enum: ['Equipment Operational Training', 'Application Training', 'NABH Training'],
                },
                recommendedSeats: { type: Type.INTEGER },
                syllabus: { type: Type.STRING },
                modules: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      moduleNo: { type: Type.INTEGER },
                      title: { type: Type.STRING },
                      durationMinutes: { type: Type.INTEGER },
                      keyObjectives: { type: Type.ARRAY, items: { type: Type.STRING } },
                    },
                    required: ['moduleNo', 'title', 'durationMinutes', 'keyObjectives'],
                  },
                },
                competencyChecklist: { type: Type.ARRAY, items: { type: Type.STRING } },
              },
              required: ['title', 'category', 'recommendedSeats', 'syllabus', 'modules', 'competencyChecklist'],
            },
          },
        });

        const text = response.text;
        if (!text) {
          return jsonResponse({ error: 'AI service returned an empty curriculum response.' }, 502);
        }
        return jsonResponse({ generatedAt: new Date().toISOString(), level, mode, ...JSON.parse(text) });
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : 'AI course curriculum generation failed.';
        return jsonResponse({ error: msg }, 502);
      }
    }

    if (pathname.startsWith('/api/brevo/')) {
      const auth = await requireAuth(request, env);
      if (auth instanceof Response) return auth;
      if (auth.role !== 'super_admin') {
        return jsonResponse({ error: 'Super Admin access is required to manage Brevo email configuration.' }, 403);
      }

      if (pathname === '/api/brevo/status' && request.method === 'GET') {
        return jsonResponse({
          apiKeyConfigured: Boolean(env.BREVO_API_KEY?.trim()),
          defaultSenderEmail: sanitizeText(env.BREVO_SENDER_EMAIL, 160),
          defaultSenderName: sanitizeText(env.BREVO_SENDER_NAME, 120) || 'SunMedX Biomedical Services',
        });
      }

      if (pathname === '/api/brevo/verify' && request.method === 'POST') {
        const apiKey = env.BREVO_API_KEY?.trim();
        if (!apiKey) {
          return jsonResponse(
            {
              error:
                'BREVO_API_KEY is not configured on the server. Add BREVO_API_KEY in Cloudflare Worker Secrets first.',
            },
            503
          );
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
            return jsonResponse(
              { error: errBody.message || 'Brevo rejected the configured API key.' },
              acctRes.status === 401 ? 401 : 502
            );
          }

          const acctData = (await acctRes.json()) as {
            email?: string;
            companyName?: string;
            plan?: Array<{ type?: string }>;
          };
          const sendersData = sendersRes.ok
            ? ((await sendersRes.json()) as {
                senders?: Array<{ id?: number; name?: string; email?: string; active?: boolean }>;
              })
            : { senders: [] };

          return jsonResponse({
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
          return jsonResponse({ error: msg }, 502);
        }
      }

      if (pathname === '/api/brevo/send-test' && request.method === 'POST') {
        const apiKey = env.BREVO_API_KEY?.trim();
        if (!apiKey) {
          return jsonResponse(
            {
              error:
                'BREVO_API_KEY is not configured on the server. Add BREVO_API_KEY in Cloudflare Worker Secrets.',
            },
            503
          );
        }

        const reqBody = (await request.json().catch(() => ({}))) as Record<string, unknown>;
        const senderEmail = sanitizeText(reqBody?.senderEmail || env.BREVO_SENDER_EMAIL, 160).toLowerCase();
        const senderName =
          sanitizeText(reqBody?.senderName || env.BREVO_SENDER_NAME, 120) || 'SunMedX Biomedical Services';
        const replyToEmail = sanitizeText(reqBody?.replyToEmail, 160).toLowerCase();
        const toEmail = sanitizeText(reqBody?.toEmail, 160).toLowerCase();
        const subject = sanitizeText(reqBody?.subject, 200) || 'SunMedX Biomedical Alert — Brevo Test';
        const message =
          sanitizeMultiline(reqBody?.message, 2000) ||
          'This is a transactional email verification test from SunMedX Biomedical Services via Brevo.';

        if (!isValidEmail(senderEmail)) {
          return jsonResponse({ error: 'Please specify a valid verified Brevo sender email address.' }, 400);
        }
        if (!isValidEmail(toEmail)) {
          return jsonResponse({ error: 'Please specify a valid recipient email address.' }, 400);
        }
        if (replyToEmail && !isValidEmail(replyToEmail)) {
          return jsonResponse({ error: 'Reply-To email address is invalid.' }, 400);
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

          const resBody = (await brevoRes.json().catch(() => ({}))) as { messageId?: string; message?: string };
          if (!brevoRes.ok) {
            return jsonResponse(
              {
                error:
                  resBody.message || 'Brevo failed to send the test email. Verify your sender email in Brevo.',
              },
              brevoRes.status === 401 ? 401 : 400
            );
          }

          return jsonResponse({
            ok: true,
            messageId: resBody.messageId || 'sent',
            sentAt: new Date().toISOString(),
          });
        } catch (err: unknown) {
          const msg = err instanceof Error ? err.message : 'Brevo email dispatch error.';
          return jsonResponse({ error: msg }, 502);
        }
      }

      if (pathname === '/api/brevo/send-campaign' && request.method === 'POST') {
        const apiKey = env.BREVO_API_KEY?.trim();
        if (!apiKey) {
          return jsonResponse(
            {
              error:
                'BREVO_API_KEY is not configured on the server. Add BREVO_API_KEY in Cloudflare Worker Secrets before sending campaigns.',
            },
            503
          );
        }

        const reqBody = (await request.json().catch(() => ({}))) as Record<string, unknown>;
        const brandName = sanitizeText(reqBody?.brandName, 80) || 'SunMedX';
        const senderEmail = sanitizeText(reqBody?.senderEmail || env.BREVO_SENDER_EMAIL, 160).toLowerCase();
        const senderName =
          sanitizeText(reqBody?.senderName || env.BREVO_SENDER_NAME, 120) || brandName;
        const replyToEmail = sanitizeText(reqBody?.replyToEmail, 160).toLowerCase();
        const subject = sanitizeText(reqBody?.subject, 200);
        const previewText = sanitizeText(reqBody?.previewText, 200);
        const bodyText = sanitizeMultiline(reqBody?.body, 6000);
        const rawRecipients = Array.isArray(reqBody?.recipients) ? reqBody.recipients.slice(0, 50) : [];

        if (!isValidEmail(senderEmail)) {
          return jsonResponse({ error: 'Configure a valid verified Brevo sender email in Brevo Setup first.' }, 400);
        }
        if (replyToEmail && !isValidEmail(replyToEmail)) {
          return jsonResponse({ error: 'Reply-To email address is invalid.' }, 400);
        }
        if (!subject || !bodyText) {
          return jsonResponse({ error: 'Email subject and message body are required.' }, 400);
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
          return jsonResponse({ error: 'Select at least one subscribed contact with a valid email address.' }, 400);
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
          return jsonResponse({ error: lastError || 'Failed to send campaign emails via Brevo.' }, 400);
        }

        return jsonResponse({
          ok: true,
          sentCount,
          failedCount,
          messageIds,
          sentAt: new Date().toISOString(),
        });
      }
    }

    if (pathname === '/api/ai-email-draft' && request.method === 'POST') {
      const auth = await requireAuth(request, env);
      if (auth instanceof Response) return auth;
      if (auth.role !== 'super_admin') {
        return jsonResponse({ error: 'Super Admin access is required to draft email campaigns.' }, 403);
      }

      const apiKey = env.GEMINI_API_KEY?.trim();
      if (!apiKey) {
        return jsonResponse(
          {
            error:
              'GEMINI_API_KEY is not configured on the server. Add GEMINI_API_KEY in Cloudflare Secrets to draft campaigns with AI.',
          },
          503
        );
      }

      const reqBody = (await request.json().catch(() => ({}))) as Record<string, unknown>;
      const brandBrief = (reqBody?.brandBrief && typeof reqBody.brandBrief === 'object'
        ? reqBody.brandBrief
        : {}) as Record<string, unknown>;

      const campaignGoal = sanitizeText(reqBody?.campaignGoal, 300);
      const segment = sanitizeText(reqBody?.segment, 80) || 'All Subscribers';
      const brandName = sanitizeText(brandBrief.brandName, 80) || 'SunMedX';
      const voice =
        sanitizeText(brandBrief.voice, 240) || 'Calm, precise, evidence-led. No hype, no exclamation marks.';
      const positioning = sanitizeText(brandBrief.positioning, 400);
      const audience = sanitizeText(brandBrief.audience, 300);

      if (!campaignGoal) {
        return jsonResponse({ error: 'Please describe the email campaign goal or announcement topic.' }, 400);
      }

      try {
        const ai = new GoogleGenAI({ apiKey });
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
                title: { type: Type.STRING },
                subject: { type: Type.STRING },
                previewText: { type: Type.STRING },
                body: { type: Type.STRING },
              },
              required: ['title', 'subject', 'previewText', 'body'],
            },
          },
        });

        const text = response.text;
        if (!text) {
          return jsonResponse({ error: 'AI service returned an empty email draft.' }, 502);
        }
        return jsonResponse(JSON.parse(text));
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : 'AI email draft generation failed.';
        return jsonResponse({ error: msg }, 502);
      }
    }

    return jsonResponse({ error: 'API endpoint not found.' }, 404);
  },
};
