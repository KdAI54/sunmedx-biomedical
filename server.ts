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
  authProvider?: 'firebase' | 'cloudflare_access' | 'staff_session';
  exp: number;
}

const FIREBASE_PROJECT_ID = 'gen-lang-client-0652346751';

interface VendorTokenPayload {
  kind: 'vendor_portal';
  orgId: string;
  vendorName: string;
  allowedAssetTag: string;
  workOrderRef: string;
  issuedBy: string;
  exp: number;
}

interface JwkKey extends crypto.JsonWebKey {
  kid?: string;
}

const jwksCache = new Map<string, { keys: JwkKey[]; fetchedAt: number }>();

async function fetchJwksKeys(jwksUrl: string): Promise<JwkKey[]> {
  const cached = jwksCache.get(jwksUrl);
  if (cached && Date.now() - cached.fetchedAt < 10 * 60 * 1000) {
    return cached.keys;
  }
  const res = await fetch(jwksUrl);
  if (!res.ok) {
    throw new Error(`Unable to fetch JWKS (${res.status})`);
  }
  const data = (await res.json()) as { keys?: JwkKey[] };
  const keys = Array.isArray(data.keys) ? data.keys : [];
  jwksCache.set(jwksUrl, { keys, fetchedAt: Date.now() });
  return keys;
}

async function verifyRs256Jwt(
  jwt: string,
  jwksUrl: string,
  expectedAud: string,
  expectedIss?: string
): Promise<Record<string, unknown> | null> {
  const parts = jwt.split('.');
  if (parts.length !== 3) return null;
  const [headerB64, payloadB64, sigB64] = parts;
  try {
    const header = JSON.parse(Buffer.from(headerB64, 'base64url').toString('utf8')) as { alg?: string; kid?: string };
    const payload = JSON.parse(Buffer.from(payloadB64, 'base64url').toString('utf8')) as Record<string, unknown>;
    if (header.alg !== 'RS256') return null;

    const exp = Number(payload.exp || 0);
    if (!exp || exp * 1000 <= Date.now()) return null;

    const aud = payload.aud;
    const audMatches = Array.isArray(aud) ? aud.includes(expectedAud) : aud === expectedAud;
    if (!audMatches) return null;

    if (expectedIss && payload.iss !== expectedIss) return null;

    const keys = await fetchJwksKeys(jwksUrl);
    const matchingKey = keys.find((k) => k.kty === 'RSA' && (!header.kid || k.kid === header.kid));
    if (!matchingKey) return null;

    const publicKey = crypto.createPublicKey({ key: matchingKey, format: 'jwk' });
    const sigBuf = Buffer.from(sigB64, 'base64url');
    const ok = crypto.verify('RSA-SHA256', Buffer.from(`${headerB64}.${payloadB64}`), publicKey, sigBuf);
    return ok ? payload : null;
  } catch {
    return null;
  }
}

async function verifyCloudflareAccessAssertion(req: Request): Promise<string | null> {
  const jwt = sanitizeText(req.headers['cf-access-jwt-assertion'], 4096);
  const teamDomain = process.env.CLOUDFLARE_ACCESS_TEAM_DOMAIN?.trim().replace(/^https?:\/\//, '').replace(/\/+$/, '');
  const aud = process.env.CLOUDFLARE_ACCESS_AUD?.trim();
  if (!jwt || !teamDomain || !aud) return null;
  const payload = await verifyRs256Jwt(jwt, `https://${teamDomain}/cdn-cgi/access/certs`, aud);
  const email = sanitizeText(payload?.email, 160).toLowerCase();
  return email && isValidEmail(email) ? email : null;
}

function sha256Hex(input: string): string {
  return crypto.createHash('sha256').update(input).digest('hex');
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

function signVendorToken(payload: VendorTokenPayload): string {
  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(encoded).digest('base64url');
  return `${encoded}.${sig}`;
}

function verifyVendorToken(token: string): VendorTokenPayload | null {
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
    const parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as VendorTokenPayload;
    if (!parsed || parsed.kind !== 'vendor_portal' || typeof parsed.exp !== 'number' || Date.now() > parsed.exp) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

async function requireAuth(req: Request, res: Response, next: NextFunction) {
  const authHeader = req.headers.authorization || '';
  if (authHeader.startsWith('Bearer ')) {
    const token = authHeader.slice(7).trim();
    const session = verifySessionToken(token);
    if (session) {
      (req as Request & { session?: SessionPayload }).session = session;
      next();
      return;
    }
  }
  const cfJwt = sanitizeText(req.headers['cf-access-jwt-assertion'], 4096);
  const cfEmail = sanitizeText(req.headers['cf-access-authenticated-user-email'], 160).toLowerCase();
  const cfAccessEnforced = Boolean(process.env.CLOUDFLARE_ACCESS_TEAM_DOMAIN?.trim() && process.env.CLOUDFLARE_ACCESS_AUD?.trim());
  if (cfJwt) {
    if (cfAccessEnforced) {
      const verifiedEmail = await verifyCloudflareAccessAssertion(req);
      if (!verifiedEmail) {
        res.status(401).json({ error: 'Invalid or expired Cloudflare Access Zero Trust assertion.' });
        return;
      }
      (req as Request & { session?: SessionPayload }).session = {
        name: verifiedEmail.split('@')[0] || 'Zero Trust Staff',
        email: verifiedEmail,
        role: 'super_admin',
        hospitalName: 'SunMedX Biomedical Services',
        authProvider: 'cloudflare_access',
        exp: Date.now() + 60 * 60 * 1000,
      };
      next();
      return;
    }
    if (cfEmail && isValidEmail(cfEmail)) {
      (req as Request & { session?: SessionPayload }).session = {
        name: cfEmail.split('@')[0] || 'Zero Trust Staff',
        email: cfEmail,
        role: 'super_admin',
        hospitalName: 'SunMedX Biomedical Services',
        authProvider: 'cloudflare_access',
        exp: Date.now() + 60 * 60 * 1000,
      };
      next();
      return;
    }
  }
  res.status(401).json({ error: 'Zero Trust authentication required. Please sign in.' });
}

async function resolveStaffOrVendorCaller(
  req: Request
): Promise<{ kind: 'staff'; session: SessionPayload } | { kind: 'vendor'; vendor: VendorTokenPayload } | null> {
  const authHeader = req.headers.authorization || '';
  if (authHeader.startsWith('Bearer ')) {
    const token = authHeader.slice(7).trim();
    const session = verifySessionToken(token);
    if (session) return { kind: 'staff', session };
    const vendorFromBearer = verifyVendorToken(token);
    if (vendorFromBearer) return { kind: 'vendor', vendor: vendorFromBearer };
  }
  const vendorHeader = sanitizeText(
    req.headers['x-vendor-token'] || req.query?.vendorToken,
    1024
  );
  if (vendorHeader) {
    const vendor = verifyVendorToken(vendorHeader);
    if (vendor) return { kind: 'vendor', vendor };
    return null;
  }
  const cfJwt = sanitizeText(req.headers['cf-access-jwt-assertion'], 4096);
  const cfEmail = sanitizeText(req.headers['cf-access-authenticated-user-email'], 160).toLowerCase();
  const cfAccessEnforced = Boolean(process.env.CLOUDFLARE_ACCESS_TEAM_DOMAIN?.trim() && process.env.CLOUDFLARE_ACCESS_AUD?.trim());
  if (cfJwt) {
    if (cfAccessEnforced) {
      const verifiedEmail = await verifyCloudflareAccessAssertion(req);
      if (verifiedEmail) {
        return {
          kind: 'staff',
          session: {
            name: verifiedEmail.split('@')[0] || 'Zero Trust Staff',
            email: verifiedEmail,
            role: 'super_admin',
            hospitalName: 'SunMedX Biomedical Services',
            authProvider: 'cloudflare_access',
            exp: Date.now() + 60 * 60 * 1000,
          },
        };
      }
      return null;
    }
    if (cfEmail && isValidEmail(cfEmail)) {
      return {
        kind: 'staff',
        session: {
          name: cfEmail.split('@')[0] || 'Zero Trust Staff',
          email: cfEmail,
          role: 'super_admin',
          hospitalName: 'SunMedX Biomedical Services',
          authProvider: 'cloudflare_access',
          exp: Date.now() + 60 * 60 * 1000,
        },
      };
    }
  }
  return null;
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
  app.use(express.json({ limit: '4mb' }));

  const devAuditLedger = new Map<string, Array<Record<string, unknown>>>();
  const devWorkspaceSnapshots = new Map<string, { state: unknown; updatedAt: string; updatedBy: string }>();
  const devR2Objects = new Map<string, { buffer: Buffer; contentType: string; fileName: string }>();

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, aiConfigured: Boolean(process.env.GEMINI_API_KEY) });
  });

  app.get('/api/cloud/status', (req, res) => {
    const cfEmail = sanitizeText(req.headers['cf-access-authenticated-user-email'], 160);
    const cfJwtPresent = Boolean(req.headers['cf-access-jwt-assertion']);
    res.json({
      ok: true,
      runtime: 'express-node-dev',
      firebaseConfigured: true,
      cloudflareD1Configured: false,
      cloudflareKvConfigured: false,
      cloudflareR2Configured: false,
      cloudflareAccessConfigured: Boolean(process.env.CLOUDFLARE_ACCESS_TEAM_DOMAIN?.trim() && process.env.CLOUDFLARE_ACCESS_AUD?.trim()),
      cfAccessHeaderDetected: Boolean(cfEmail || cfJwtPresent),
      cfAccessEmail: cfEmail || null,
      aiConfigured: Boolean(process.env.GEMINI_API_KEY?.trim()),
      brevoConfigured: Boolean(process.env.BREVO_API_KEY?.trim()),
      deploymentMode: process.env.DEPLOYMENT_MODE || 'public_saas',
      dataResidency: process.env.DATA_RESIDENCY || 'IN-DPDP-2023',
    });
  });

  app.post('/api/auth/session', async (req, res) => {
    const cfAccessEnforced = Boolean(process.env.CLOUDFLARE_ACCESS_TEAM_DOMAIN?.trim() && process.env.CLOUDFLARE_ACCESS_AUD?.trim());
    let verifiedCfEmail: string | null = null;
    if (cfAccessEnforced && req.headers['cf-access-jwt-assertion']) {
      verifiedCfEmail = await verifyCloudflareAccessAssertion(req);
      if (!verifiedCfEmail) {
        res.status(401).json({ error: 'Cloudflare Access JWT signature verification failed.' });
        return;
      }
    }

    const cfEmail =
      verifiedCfEmail || sanitizeText(req.headers['cf-access-authenticated-user-email'], 160).toLowerCase();
    let name = sanitizeText(req.body?.name, 80) || (cfEmail ? cfEmail.split('@')[0] : '');
    let email = verifiedCfEmail || sanitizeText(req.body?.email, 120).toLowerCase() || cfEmail;
    const role = sanitizeText(req.body?.role, 32) || 'super_admin';
    const hospitalName = sanitizeText(req.body?.hospitalName, 120) || 'SunMedX Biomedical Services';
    const rawProvider = sanitizeText(req.body?.authProvider, 32);
    const firebaseIdToken = typeof req.body?.firebaseIdToken === 'string' ? req.body.firebaseIdToken.trim() : '';

    if (rawProvider === 'firebase' && firebaseIdToken) {
      const fbPayload = await verifyRs256Jwt(
        firebaseIdToken,
        'https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com',
        FIREBASE_PROJECT_ID,
        `https://securetoken.google.com/${FIREBASE_PROJECT_ID}`
      );
      if (!fbPayload) {
        res.status(401).json({ error: 'Firebase ID token verification failed.' });
        return;
      }
      const fbEmail = sanitizeText(fbPayload.email, 160).toLowerCase();
      if (fbEmail && isValidEmail(fbEmail)) email = fbEmail;
      const fbName = sanitizeText(fbPayload.name, 80);
      if (fbName) name = fbName;
    }

    const authProvider: SessionPayload['authProvider'] =
      rawProvider === 'firebase'
        ? 'firebase'
        : cfEmail || rawProvider === 'cloudflare_access'
          ? 'cloudflare_access'
          : 'staff_session';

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
      authProvider,
      exp: Date.now() + 12 * 60 * 60 * 1000,
    };
    const token = signSessionToken(payload);
    res.json({
      token,
      user: {
        name: payload.name,
        email: payload.email,
        role: payload.role,
        hospitalName: payload.hospitalName,
        authProvider: payload.authProvider,
      },
    });
  });

  app.post('/api/vendor-portal/token', requireAuth, (req, res) => {
    const auth = (req as Request & { session?: SessionPayload }).session!;
    if (auth.role === 'clinical_user') {
      res.status(403).json({ error: 'Biomedical or Admin authority is required to issue vendor tokens.' });
      return;
    }
    const orgId = sanitizeText(req.body?.orgId, 80) || 'sunmedx-default-org';
    const vendorName = sanitizeText(req.body?.vendorName, 120);
    const allowedAssetTag = sanitizeText(req.body?.allowedAssetTag, 60) || '*';
    const workOrderRef = sanitizeText(req.body?.workOrderRef, 80) || '';
    const validHours = Math.max(1, Math.min(168, Number(req.body?.validHours) || 72));
    if (!vendorName) {
      res.status(400).json({ error: 'Vendor name is required to issue a scoped vendor token.' });
      return;
    }
    const exp = Date.now() + validHours * 60 * 60 * 1000;
    const token = signVendorToken({
      kind: 'vendor_portal',
      orgId,
      vendorName,
      allowedAssetTag,
      workOrderRef,
      issuedBy: auth.email,
      exp,
    });
    res.json({
      ok: true,
      token,
      expiresAt: new Date(exp).toISOString(),
      vendorName,
      allowedAssetTag,
      workOrderRef,
    });
  });

  app.get('/api/vendor-portal/session', (req, res) => {
    const token = sanitizeText(req.query?.token, 1024);
    if (!token) {
      res.status(400).json({ error: 'Vendor token query parameter is required.' });
      return;
    }
    const vendor = verifyVendorToken(token);
    if (!vendor) {
      res.status(401).json({ error: 'Vendor portal link is invalid or expired.' });
      return;
    }
    res.json({
      ok: true,
      session: {
        orgId: vendor.orgId,
        vendorName: vendor.vendorName,
        allowedAssetTag: vendor.allowedAssetTag,
        workOrderRef: vendor.workOrderRef,
        expiresAt: new Date(vendor.exp).toISOString(),
      },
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

  app.post('/api/work-orders/close', requireAuth, (req, res) => {
    const auth = (req as Request & { session?: SessionPayload }).session!;
    if (auth.role === 'clinical_user') {
      res.status(403).json({ error: 'Biomedical or Hospital Admin authority is required to close CAPA work orders.' });
      return;
    }

    const breakdownId = sanitizeText(req.body?.breakdownId, 80);
    const complaintCode = sanitizeText(req.body?.complaintCode, 60);
    const assetTag = sanitizeText(req.body?.assetTag, 60);
    const assetCriticality = sanitizeText(req.body?.assetCriticality, 60);
    const rcaSummary = sanitizeMultiline(req.body?.rcaSummary, 1000);
    const correctiveAction = sanitizeMultiline(req.body?.correctiveAction, 1000);
    const verificationTestResult = sanitizeMultiline(req.body?.verificationTestResult, 600);
    const returnedToServiceAt = sanitizeText(req.body?.returnedToServiceAt, 40) || new Date().toISOString().slice(0, 16);
    const effectivenessVerificationDate = sanitizeText(req.body?.effectivenessVerificationDate, 20);
    const prevHash = sanitizeText(req.body?.prevHash, 64) || '0'.repeat(64);

    const rawWhys = Array.isArray(req.body?.fiveWhys) ? req.body.fiveWhys : [];
    const fiveWhys = rawWhys.map((w: unknown) => sanitizeText(w, 280)).filter((w: string) => w.length >= 3);

    const requiresStrictCapa =
      assetCriticality.includes('Life-Support') ||
      assetCriticality.includes('High Risk') ||
      assetCriticality.includes('Diagnostic') ||
      assetCriticality.includes('Medium Risk');

    if (!breakdownId || !complaintCode) {
      res.status(400).json({ error: 'Breakdown ID and complaint code are required.' });
      return;
    }
    if (!rcaSummary || !correctiveAction || !verificationTestResult) {
      res.status(400).json({ error: 'Root cause summary, corrective action, and post-repair verification test are required.' });
      return;
    }
    if (requiresStrictCapa && fiveWhys.length < 5) {
      res.status(400).json({
        error:
          'CAPA Gate Rejected: Life-Support / Diagnostic equipment requires all 5 completed 5-Whys root cause steps before closure.',
      });
      return;
    }
    if (requiresStrictCapa && !effectivenessVerificationDate) {
      res.status(400).json({
        error:
          'CAPA Gate Rejected: Please schedule a 30-day Effectiveness Verification follow-up date before closing this work order.',
      });
      return;
    }

    const closedAt = new Date().toISOString();
    const canonical = JSON.stringify({
      seq: 'CAPA_CLOSE',
      breakdownId,
      complaintCode,
      assetTag,
      actor: auth.email,
      fiveWhys,
      effectivenessVerificationDate,
      closedAt,
      prevHash,
    });
    const entryHash = sha256Hex(`${prevHash}:${canonical}`);

    res.json({
      ok: true,
      serverClosed: true,
      breakdownId,
      complaintCode,
      fiveWhys,
      effectivenessVerificationDate: effectivenessVerificationDate || '',
      effectivenessStatus: effectivenessVerificationDate ? 'Scheduled' : 'Verified Effective',
      returnedToServiceAt,
      closedAt,
      auditHash: entryHash,
      prevHash,
    });
  });

  app.post('/api/audit/append', requireAuth, (req, res) => {
    const auth = (req as Request & { session?: SessionPayload }).session!;
    const actionType = sanitizeText(req.body?.actionType, 80);
    const entityRef = sanitizeText(req.body?.entityRef, 80);
    const summary = sanitizeText(req.body?.summary, 400);
    const orgId = sanitizeText(req.body?.orgId, 80) || 'default-org';
    const seq = Math.max(1, Number(req.body?.seq) || 1);
    const prevHash = sanitizeText(req.body?.prevHash, 64) || '0'.repeat(64);
    const timestamp = new Date().toISOString();

    if (!actionType || !summary) {
      res.status(400).json({ error: 'actionType and summary are required to append to the audit ledger.' });
      return;
    }

    const canonical = JSON.stringify({
      seq,
      timestamp,
      actorEmail: auth.email,
      actorRole: auth.role,
      actionType,
      entityRef,
      summary,
    });
    const entryHash = sha256Hex(`${prevHash}:${canonical}`);
    const entry = {
      id: `AUD-${crypto.randomUUID().slice(0, 8).toUpperCase()}`,
      seq,
      timestamp,
      actorName: auth.name,
      actorEmail: auth.email,
      actorRole: auth.role,
      actionType,
      entityRef,
      summary,
      prevHash,
      entryHash,
    };

    const existing = devAuditLedger.get(orgId) || [];
    devAuditLedger.set(orgId, [entry, ...existing].slice(0, 500));

    res.json({ ok: true, entry });
  });

  app.get('/api/audit/list', requireAuth, (req, res) => {
    const orgId = sanitizeText(req.query?.orgId, 80) || 'default-org';
    res.json({ ok: true, source: 'express-memory', entries: devAuditLedger.get(orgId) || [] });
  });

  app.get('/api/cloud/workspace', requireAuth, (req, res) => {
    const orgId = sanitizeText(req.query?.orgId, 80) || 'default-org';
    const found = devWorkspaceSnapshots.get(orgId);
    res.json({
      ok: true,
      d1Bound: false,
      updatedAt: found?.updatedAt || null,
      updatedBy: found?.updatedBy || null,
      snapshot: found?.state || null,
    });
  });

  app.put('/api/cloud/workspace', requireAuth, (req, res) => {
    const auth = (req as Request & { session?: SessionPayload }).session!;
    const orgId = sanitizeText(req.body?.orgId, 80) || 'default-org';
    const state = req.body?.state;
    if (!state || typeof state !== 'object') {
      res.status(400).json({ error: 'Workspace state payload is required.' });
      return;
    }
    const updatedAt = new Date().toISOString();
    devWorkspaceSnapshots.set(orgId, { state, updatedAt, updatedBy: auth.email });
    res.json({ ok: true, syncedToD1: false, cachedInKv: false, updatedAt });
  });

  app.post('/api/iot/telemetry', requireAuth, (req, res) => {
    const equipmentId = sanitizeText(req.body?.equipmentId, 80);
    const assetTag = sanitizeText(req.body?.assetTag, 60);
    const vibrationRms = Math.max(0, Math.min(50, Number(req.body?.vibrationRms) || 0));
    const tempCelsius = Math.max(-20, Math.min(120, Number(req.body?.tempCelsius) || 24));
    const pressureDrift = Math.max(0, Math.min(50, Number(req.body?.pressureDrift) || 0));
    const calStatusRaw = sanitizeText(req.body?.calStatus, 25);
    const calStatus = calStatusRaw === 'Overdue' || calStatusRaw === 'Expiring Soon' ? calStatusRaw : 'Valid';
    const operatingHours = Math.max(0, Math.min(300000, Number(req.body?.operatingHours) || 0));
    const failureCount = Math.max(0, Math.min(500, Number(req.body?.failureCount) || 0));

    if (!equipmentId || !assetTag) {
      res.status(400).json({ error: 'equipmentId and assetTag are required.' });
      return;
    }

    const vibScore = Math.round(Math.min(30, vibrationRms * 5.5));
    const thermalPressureScore = Math.round(
      Math.min(25, Math.max(0, tempCelsius - 34) * 1.6 + Math.max(0, pressureDrift) * 1.2)
    );
    const wearScore = Math.round(Math.min(20, (operatingHours / 12000) * 20));
    const faultScore = Math.round(Math.min(15, failureCount * 4));
    const calScore = calStatus === 'Overdue' ? 10 : calStatus === 'Expiring Soon' ? 5 : 0;
    const riskScore = Math.round(Math.min(100, vibScore + thermalPressureScore + wearScore + faultScore + calScore));
    const breakdown = { vibScore, thermalPressureScore, wearScore, faultScore, calScore };
    const recordedAt = new Date().toISOString();

    res.json({
      ok: true,
      reading: {
        id: `IOT-${crypto.randomUUID().slice(0, 8).toUpperCase()}`,
        equipmentId,
        assetTag,
        vibrationRms,
        tempCelsius,
        pressureDrift,
        calStatus,
        operatingHours,
        riskScore,
        breakdown,
        recordedAt,
      },
    });
  });

  app.post('/api/vendor-portal/submit', async (req, res) => {
    const caller = await resolveStaffOrVendorCaller(req);
    if (!caller) {
      res.status(401).json({ error: 'Authentication or valid External Vendor Portal token is required.' });
      return;
    }

    const vendorName =
      caller.kind === 'vendor' ? caller.vendor.vendorName : sanitizeText(req.body?.vendorName, 120);
    const assetTag = sanitizeText(req.body?.assetTag, 60);
    const workOrderRef =
      caller.kind === 'vendor' && caller.vendor.workOrderRef
        ? caller.vendor.workOrderRef
        : sanitizeText(req.body?.workOrderRef, 80);
    const certificateNo = sanitizeText(req.body?.certificateNo, 100);
    const summary = sanitizeMultiline(req.body?.summary, 800);
    const postServiceTestPassed = Boolean(req.body?.postServiceTestPassed);
    const attachmentKey = sanitizeText(req.body?.attachmentKey, 200);
    const attachmentName = sanitizeText(req.body?.attachmentName, 120);

    if (
      caller.kind === 'vendor' &&
      caller.vendor.allowedAssetTag !== '*' &&
      assetTag !== caller.vendor.allowedAssetTag
    ) {
      res.status(403).json({
        error: `Vendor token is scoped strictly to asset ${caller.vendor.allowedAssetTag}.`,
      });
      return;
    }

    if (!vendorName || !assetTag || !certificateNo || !summary) {
      res.status(400).json({ error: 'Vendor name, asset tag, NABL/OEM certificate number, and service summary are required.' });
      return;
    }

    res.json({
      ok: true,
      submission: {
        id: `VSUB-${crypto.randomUUID().slice(0, 8).toUpperCase()}`,
        vendorName,
        assetTag,
        workOrderRef,
        certificateNo,
        summary,
        postServiceTestPassed,
        status: 'Pending BME Verification',
        submittedAt: new Date().toISOString(),
        attachmentKey: attachmentKey || undefined,
        attachmentName: attachmentName || undefined,
      },
    });
  });

  app.post('/api/cloud/r2-upload', async (req, res) => {
    const caller = await resolveStaffOrVendorCaller(req);
    if (!caller) {
      res.status(401).json({ error: 'Authentication or valid External Vendor Portal token is required.' });
      return;
    }
    const fileName = sanitizeText(req.body?.fileName, 120).replace(/[^a-zA-Z0-9._-]/g, '_');
    const orgId = caller.kind === 'vendor' ? caller.vendor.orgId : sanitizeText(req.body?.orgId, 60) || 'default-org';
    const contentType = sanitizeText(req.body?.contentType, 80) || 'application/pdf';
    const contentBase64 = typeof req.body?.contentBase64 === 'string' ? req.body.contentBase64.slice(0, 2_500_000) : '';
    if (!fileName || !contentBase64) {
      res.status(400).json({ error: 'fileName and contentBase64 are required.' });
      return;
    }
    const objectKey = `${orgId}/${Date.now()}-${fileName}`;
    const buffer = Buffer.from(contentBase64, 'base64');
    if (devR2Objects.size >= 25) {
      const oldestKey = devR2Objects.keys().next().value;
      if (oldestKey) devR2Objects.delete(oldestKey);
    }
    devR2Objects.set(objectKey, { buffer, contentType, fileName });

    res.json({
      ok: true,
      storedInR2: true,
      objectKey,
      fileName,
      uploadedAt: new Date().toISOString(),
    });
  });

  app.get('/api/cloud/r2-object', async (req, res) => {
    const caller = await resolveStaffOrVendorCaller(req);
    if (!caller) {
      res.status(401).json({ error: 'Authentication or valid External Vendor Portal token is required.' });
      return;
    }
    const key = sanitizeText(req.query?.key, 240);
    if (!key || key.includes('..')) {
      res.status(400).json({ error: 'Valid object key is required.' });
      return;
    }
    const found = devR2Objects.get(key);
    if (!found) {
      res.status(404).json({ error: 'Attachment object not found in preview cache (re-upload or deploy with DOCS_R2 binding).' });
      return;
    }
    res.setHeader('Content-Type', found.contentType);
    res.setHeader('Content-Disposition', `inline; filename="${found.fileName}"`);
    res.send(found.buffer);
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
