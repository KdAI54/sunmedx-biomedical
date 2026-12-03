import { GoogleGenAI, Type } from '@google/genai';

interface D1PreparedStatementLike {
  bind(...values: unknown[]): D1PreparedStatementLike;
  first<T = Record<string, unknown>>(): Promise<T | null>;
  all<T = Record<string, unknown>>(): Promise<{ results?: T[] }>;
  run(): Promise<unknown>;
}

interface D1DatabaseLike {
  prepare(query: string): D1PreparedStatementLike;
}

interface KVNamespaceLike {
  get(key: string): Promise<string | null>;
  put(key: string, value: string, options?: { expirationTtl?: number }): Promise<void>;
}

interface R2ObjectBodyLike {
  arrayBuffer(): Promise<ArrayBuffer>;
  httpMetadata?: { contentType?: string };
}

interface R2BucketLike {
  put(key: string, value: ArrayBuffer | Uint8Array | string, options?: { httpMetadata?: { contentType?: string } }): Promise<unknown>;
  get(key: string): Promise<R2ObjectBodyLike | null>;
}

interface WorkerEnv {
  ASSETS: { fetch(request: Request): Promise<Response> };
  DB?: D1DatabaseLike;
  RISK_KV?: KVNamespaceLike;
  DOCS_R2?: R2BucketLike;
  GEMINI_API_KEY?: string;
  BREVO_API_KEY?: string;
  BREVO_SENDER_EMAIL?: string;
  BREVO_SENDER_NAME?: string;
  SESSION_SECRET?: string;
  CLOUDFLARE_ACCESS_TEAM_DOMAIN?: string;
  CLOUDFLARE_ACCESS_AUD?: string;
  DEPLOYMENT_MODE?: string;
  DATA_RESIDENCY?: string;
}

interface SessionPayload {
  name: string;
  email: string;
  role: string;
  hospitalName: string;
  authProvider?: 'firebase' | 'cloudflare_access' | 'staff_session';
  exp: number;
}

interface VendorTokenPayload {
  kind: 'vendor_portal';
  orgId: string;
  vendorName: string;
  allowedAssetTag: string;
  workOrderRef: string;
  issuedBy: string;
  exp: number;
}

interface JwkKey extends JsonWebKey {
  kid?: string;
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

async function sha256Hex(input: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', textEncoder.encode(input));
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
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

const FIREBASE_PROJECT_ID = 'gen-lang-client-0652346751';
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
    const header = JSON.parse(textDecoder.decode(fromBase64Url(headerB64))) as { alg?: string; kid?: string };
    const payload = JSON.parse(textDecoder.decode(fromBase64Url(payloadB64))) as Record<string, unknown>;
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

    const cryptoKey = await crypto.subtle.importKey(
      'jwk',
      matchingKey,
      { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' },
      false,
      ['verify']
    );
    const sigBytes = new Uint8Array(fromBase64Url(sigB64));
    const ok = await crypto.subtle.verify(
      'RSASSA-PKCS1-v1_5',
      cryptoKey,
      sigBytes.buffer,
      textEncoder.encode(`${headerB64}.${payloadB64}`)
    );
    return ok ? payload : null;
  } catch {
    return null;
  }
}

async function verifyCloudflareAccessAssertion(request: Request, env: WorkerEnv): Promise<string | null> {
  const jwt = request.headers.get('cf-access-jwt-assertion')?.trim();
  const teamDomain = env.CLOUDFLARE_ACCESS_TEAM_DOMAIN?.trim().replace(/^https?:\/\//, '').replace(/\/+$/, '');
  const aud = env.CLOUDFLARE_ACCESS_AUD?.trim();
  if (!jwt || !teamDomain || !aud) return null;
  const payload = await verifyRs256Jwt(jwt, `https://${teamDomain}/cdn-cgi/access/certs`, aud);
  const email = sanitizeText(payload?.email, 160).toLowerCase();
  return email && isValidEmail(email) ? email : null;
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

async function signVendorToken(payload: VendorTokenPayload, env: WorkerEnv): Promise<string> {
  const encoded = toBase64Url(textEncoder.encode(JSON.stringify(payload)));
  const key = await importHmacKey(getSecretBytes(env));
  const sigBuf = await crypto.subtle.sign('HMAC', key, textEncoder.encode(encoded));
  const sig = toBase64Url(new Uint8Array(sigBuf));
  return `${encoded}.${sig}`;
}

async function verifyVendorToken(token: string, env: WorkerEnv): Promise<VendorTokenPayload | null> {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;
  try {
    const key = await importHmacKey(getSecretBytes(env));
    const sigBytes = fromBase64Url(sig);
    const sigCopy = new Uint8Array(sigBytes);
    const ok = await crypto.subtle.verify('HMAC', key, sigCopy.buffer, textEncoder.encode(encoded));
    if (!ok) return null;
    const parsed = JSON.parse(textDecoder.decode(fromBase64Url(encoded))) as VendorTokenPayload;
    if (!parsed || parsed.kind !== 'vendor_portal' || typeof parsed.exp !== 'number' || Date.now() > parsed.exp) {
      return null;
    }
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
  if (authHeader.startsWith('Bearer ')) {
    const token = authHeader.slice(7).trim();
    const session = await verifySessionToken(token, env);
    if (session) return session;
  }
  const cfJwt = request.headers.get('cf-access-jwt-assertion')?.trim();
  const cfEmail = sanitizeText(request.headers.get('cf-access-authenticated-user-email'), 160).toLowerCase();
  const cfAccessEnforced = Boolean(env.CLOUDFLARE_ACCESS_TEAM_DOMAIN?.trim() && env.CLOUDFLARE_ACCESS_AUD?.trim());
  if (cfJwt) {
    if (cfAccessEnforced) {
      const verifiedCfEmail = await verifyCloudflareAccessAssertion(request, env);
      if (!verifiedCfEmail) {
        return jsonResponse({ error: 'Invalid or expired Cloudflare Access Zero Trust assertion.' }, 401);
      }
      return {
        name: verifiedCfEmail.split('@')[0] || 'Zero Trust Staff',
        email: verifiedCfEmail,
        role: 'super_admin',
        hospitalName: 'SunMedX Biomedical Services',
        authProvider: 'cloudflare_access',
        exp: Date.now() + 60 * 60 * 1000,
      };
    }
    if (cfEmail && isValidEmail(cfEmail)) {
      return {
        name: cfEmail.split('@')[0] || 'Zero Trust Staff',
        email: cfEmail,
        role: 'super_admin',
        hospitalName: 'SunMedX Biomedical Services',
        authProvider: 'cloudflare_access',
        exp: Date.now() + 60 * 60 * 1000,
      };
    }
  }
  return jsonResponse({ error: 'Zero Trust authentication required. Please sign in.' }, 401);
}

async function requireStaffOrVendorAuth(
  request: Request,
  env: WorkerEnv,
  url: URL
): Promise<{ kind: 'staff'; session: SessionPayload } | { kind: 'vendor'; vendor: VendorTokenPayload } | Response> {
  const authHeader = request.headers.get('authorization') || '';
  if (authHeader.startsWith('Bearer ')) {
    const token = authHeader.slice(7).trim();
    const session = await verifySessionToken(token, env);
    if (session) return { kind: 'staff', session };
    const vendorFromBearer = await verifyVendorToken(token, env);
    if (vendorFromBearer) return { kind: 'vendor', vendor: vendorFromBearer };
  }
  const vendorHeader = request.headers.get('x-vendor-token')?.trim() || url.searchParams.get('vendorToken')?.trim() || '';
  if (vendorHeader) {
    const vendor = await verifyVendorToken(vendorHeader, env);
    if (vendor) return { kind: 'vendor', vendor };
    return jsonResponse({ error: 'Invalid or expired External Vendor Portal token.' }, 401);
  }
  const staff = await requireAuth(request, env);
  if (staff instanceof Response) return staff;
  return { kind: 'staff', session: staff };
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

    if (pathname === '/api/cloud/status' && request.method === 'GET') {
      const cfEmail = sanitizeText(request.headers.get('cf-access-authenticated-user-email'), 160);
      const cfJwtPresent = Boolean(request.headers.get('cf-access-jwt-assertion'));
      return jsonResponse({
        ok: true,
        runtime: 'cloudflare-worker',
        firebaseConfigured: true,
        cloudflareD1Configured: Boolean(env.DB),
        cloudflareKvConfigured: Boolean(env.RISK_KV),
        cloudflareR2Configured: Boolean(env.DOCS_R2),
        cloudflareAccessConfigured: Boolean(env.CLOUDFLARE_ACCESS_TEAM_DOMAIN?.trim() && env.CLOUDFLARE_ACCESS_AUD?.trim()),
        cfAccessHeaderDetected: Boolean(cfEmail || cfJwtPresent),
        cfAccessEmail: cfEmail || null,
        aiConfigured: Boolean(env.GEMINI_API_KEY?.trim()),
        brevoConfigured: Boolean(env.BREVO_API_KEY?.trim()),
        deploymentMode: env.DEPLOYMENT_MODE || 'public_saas',
        dataResidency: env.DATA_RESIDENCY || 'IN-DPDP-2023',
      });
    }

    if (pathname === '/api/auth/session' && request.method === 'POST') {
      const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
      const cfAccessEnforced = Boolean(env.CLOUDFLARE_ACCESS_TEAM_DOMAIN?.trim() && env.CLOUDFLARE_ACCESS_AUD?.trim());
      let verifiedCfEmail: string | null = null;
      if (cfAccessEnforced && request.headers.get('cf-access-jwt-assertion')) {
        verifiedCfEmail = await verifyCloudflareAccessAssertion(request, env);
        if (!verifiedCfEmail) {
          return jsonResponse({ error: 'Cloudflare Access JWT signature verification failed.' }, 401);
        }
      }

      const cfEmail =
        verifiedCfEmail || sanitizeText(request.headers.get('cf-access-authenticated-user-email'), 160).toLowerCase();
      let name = sanitizeText(body?.name, 80) || (cfEmail ? cfEmail.split('@')[0] : '');
      let email = verifiedCfEmail || sanitizeText(body?.email, 120).toLowerCase() || cfEmail;
      const role = sanitizeText(body?.role, 32) || 'super_admin';
      const hospitalName = sanitizeText(body?.hospitalName, 120) || 'SunMedX Biomedical Services';
      const rawProvider = sanitizeText(body?.authProvider, 32);
      const firebaseIdToken = typeof body?.firebaseIdToken === 'string' ? body.firebaseIdToken.trim() : '';

      if (rawProvider === 'firebase' && firebaseIdToken) {
        const fbPayload = await verifyRs256Jwt(
          firebaseIdToken,
          'https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com',
          FIREBASE_PROJECT_ID,
          `https://securetoken.google.com/${FIREBASE_PROJECT_ID}`
        );
        if (!fbPayload) {
          return jsonResponse({ error: 'Firebase ID token verification failed.' }, 401);
        }
        const fbEmail = sanitizeText(fbPayload.email, 160).toLowerCase();
        if (fbEmail && isValidEmail(fbEmail)) {
          email = fbEmail;
        }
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
        authProvider,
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
          authProvider: payload.authProvider,
        },
      });
    }

    if (pathname === '/api/vendor-portal/token' && request.method === 'POST') {
      const auth = await requireAuth(request, env);
      if (auth instanceof Response) return auth;
      if (auth.role === 'clinical_user') {
        return jsonResponse({ error: 'Biomedical or Admin authority is required to issue vendor tokens.' }, 403);
      }
      const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
      const orgId = sanitizeText(body?.orgId, 80) || 'sunmedx-default-org';
      const vendorName = sanitizeText(body?.vendorName, 120);
      const allowedAssetTag = sanitizeText(body?.allowedAssetTag, 60) || '*';
      const workOrderRef = sanitizeText(body?.workOrderRef, 80) || '';
      const validHours = Math.max(1, Math.min(168, Number(body?.validHours) || 72));
      if (!vendorName) {
        return jsonResponse({ error: 'Vendor name is required to issue a scoped vendor token.' }, 400);
      }
      const exp = Date.now() + validHours * 60 * 60 * 1000;
      const payload: VendorTokenPayload = {
        kind: 'vendor_portal',
        orgId,
        vendorName,
        allowedAssetTag,
        workOrderRef,
        issuedBy: auth.email,
        exp,
      };
      const token = await signVendorToken(payload, env);
      return jsonResponse({
        ok: true,
        token,
        expiresAt: new Date(exp).toISOString(),
        vendorName,
        allowedAssetTag,
        workOrderRef,
      });
    }

    if (pathname === '/api/vendor-portal/session' && request.method === 'GET') {
      const token = url.searchParams.get('token')?.trim() || '';
      if (!token) {
        return jsonResponse({ error: 'Vendor token query parameter is required.' }, 400);
      }
      const vendor = await verifyVendorToken(token, env);
      if (!vendor) {
        return jsonResponse({ error: 'Vendor portal link is invalid or expired.' }, 401);
      }
      return jsonResponse({
        ok: true,
        session: {
          orgId: vendor.orgId,
          vendorName: vendor.vendorName,
          allowedAssetTag: vendor.allowedAssetTag,
          workOrderRef: vendor.workOrderRef,
          expiresAt: new Date(vendor.exp).toISOString(),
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

    if (pathname === '/api/work-orders/close' && request.method === 'POST') {
      const auth = await requireAuth(request, env);
      if (auth instanceof Response) return auth;
      if (auth.role === 'clinical_user') {
        return jsonResponse({ error: 'Biomedical or Hospital Admin authority is required to close CAPA work orders.' }, 403);
      }

      const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
      const breakdownId = sanitizeText(body?.breakdownId, 80);
      const equipmentId = sanitizeText(body?.equipmentId, 80) || breakdownId;
      const complaintCode = sanitizeText(body?.complaintCode, 60);
      const assetTag = sanitizeText(body?.assetTag, 60);
      const assetCriticality = sanitizeText(body?.assetCriticality, 60);
      const rcaSummary = sanitizeMultiline(body?.rcaSummary, 1000);
      const correctiveAction = sanitizeMultiline(body?.correctiveAction, 1000);
      const verificationTestResult = sanitizeMultiline(body?.verificationTestResult, 600);
      const returnedToServiceAt = sanitizeText(body?.returnedToServiceAt, 40) || new Date().toISOString().slice(0, 16);
      const effectivenessVerificationDate = sanitizeText(body?.effectivenessVerificationDate, 20);
      const prevHash = sanitizeText(body?.prevHash, 64) || '0'.repeat(64);

      const rawWhys = Array.isArray(body?.fiveWhys) ? body.fiveWhys : [];
      const fiveWhys = rawWhys.map((w) => sanitizeText(w, 280)).filter((w) => w.length >= 3);

      const requiresStrictCapa =
        assetCriticality.includes('Life-Support') ||
        assetCriticality.includes('High Risk') ||
        assetCriticality.includes('Diagnostic') ||
        assetCriticality.includes('Medium Risk');

      if (!breakdownId || !complaintCode) {
        return jsonResponse({ error: 'Breakdown ID and complaint code are required.' }, 400);
      }
      if (!rcaSummary || !correctiveAction || !verificationTestResult) {
        return jsonResponse({ error: 'Root cause summary, corrective action, and post-repair verification test are required.' }, 400);
      }
      if (requiresStrictCapa && fiveWhys.length < 5) {
        return jsonResponse(
          {
            error:
              'CAPA Gate Rejected: Life-Support / Diagnostic equipment requires all 5 completed 5-Whys root cause steps before closure.',
          },
          400
        );
      }
      if (requiresStrictCapa && !effectivenessVerificationDate) {
        return jsonResponse(
          {
            error:
              'CAPA Gate Rejected: Please schedule a 30-day Effectiveness Verification follow-up date before closing this work order.',
          },
          400
        );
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
      const entryHash = await sha256Hex(`${prevHash}:${canonical}`);

      if (env.DB) {
        try {
          await env.DB.prepare(
            `INSERT OR REPLACE INTO work_order_closures
              (id, org_id, complaint_code, equipment_id, asset_tag, equipment_criticality, rca_summary, corrective_action, five_whys_json, effectiveness_date, closed_by, entry_hash, closed_at)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
          )
            .bind(
              breakdownId,
              sanitizeText(body?.orgId, 80) || 'default-org',
              complaintCode,
              equipmentId,
              assetTag,
              assetCriticality,
              rcaSummary,
              correctiveAction,
              JSON.stringify(fiveWhys),
              effectivenessVerificationDate || '',
              auth.email,
              entryHash,
              closedAt
            )
            .run();

          await env.DB.prepare(
            `INSERT INTO immutable_audit_logs
              (id, org_id, seq, timestamp, actor_name, actor_email, actor_role, action_type, entity_ref, summary, prev_hash, entry_hash)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
          )
            .bind(
              `AUD-${crypto.randomUUID().slice(0, 8)}`,
              sanitizeText(body?.orgId, 80) || 'default-org',
              Number(body?.nextSeq) || 1,
              closedAt,
              auth.name,
              auth.email,
              auth.role,
              'CAPA_WORK_ORDER_CLOSED',
              complaintCode,
              `Closed ${complaintCode} (${assetTag}) with ${fiveWhys.length}-step 5-Whys RCA; Effectiveness check due ${effectivenessVerificationDate || 'N/A'}.`,
              prevHash,
              entryHash
            )
            .run();
        } catch {
          // Non-fatal if D1 table is not provisioned yet
        }
      }

      return jsonResponse({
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
    }

    if (pathname === '/api/audit/append' && request.method === 'POST') {
      const auth = await requireAuth(request, env);
      if (auth instanceof Response) return auth;

      const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
      const actionType = sanitizeText(body?.actionType, 80);
      const entityRef = sanitizeText(body?.entityRef, 80);
      const summary = sanitizeText(body?.summary, 400);
      const orgId = sanitizeText(body?.orgId, 80) || 'default-org';
      const seq = Math.max(1, Number(body?.seq) || 1);
      const prevHash = sanitizeText(body?.prevHash, 64) || '0'.repeat(64);
      const timestamp = new Date().toISOString();

      if (!actionType || !summary) {
        return jsonResponse({ error: 'actionType and summary are required to append to the audit ledger.' }, 400);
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
      const entryHash = await sha256Hex(`${prevHash}:${canonical}`);
      const id = `AUD-${crypto.randomUUID().slice(0, 8).toUpperCase()}`;

      if (env.DB) {
        try {
          await env.DB.prepare(
            `INSERT INTO immutable_audit_logs
              (id, org_id, seq, timestamp, actor_name, actor_email, actor_role, action_type, entity_ref, summary, prev_hash, entry_hash)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
          )
            .bind(id, orgId, seq, timestamp, auth.name, auth.email, auth.role, actionType, entityRef, summary, prevHash, entryHash)
            .run();
        } catch {
          // Graceful fallback when D1 isn't bound
        }
      }

      return jsonResponse({
        ok: true,
        entry: {
          id,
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
        },
      });
    }

    if (pathname === '/api/audit/list' && request.method === 'GET') {
      const auth = await requireAuth(request, env);
      if (auth instanceof Response) return auth;
      const orgId = sanitizeText(url.searchParams.get('orgId'), 80) || 'default-org';

      if (!env.DB) {
        return jsonResponse({ ok: true, source: 'edge-memory', entries: [] });
      }
      try {
        const result = await env.DB.prepare(
          `SELECT id, seq, timestamp, actor_name as actorName, actor_email as actorEmail, actor_role as actorRole,
                  action_type as actionType, entity_ref as entityRef, summary, prev_hash as prevHash, entry_hash as entryHash
           FROM immutable_audit_logs WHERE org_id = ? ORDER BY seq DESC LIMIT 200`
        )
          .bind(orgId)
          .all();
        return jsonResponse({ ok: true, source: 'cloudflare-d1', entries: result.results || [] });
      } catch {
        return jsonResponse({ ok: true, source: 'cloudflare-d1-uninitialized', entries: [] });
      }
    }

    if (pathname === '/api/cloud/workspace' && request.method === 'GET') {
      const auth = await requireAuth(request, env);
      if (auth instanceof Response) return auth;
      const orgId = sanitizeText(url.searchParams.get('orgId'), 80) || 'default-org';

      if (!env.DB) {
        return jsonResponse({ ok: true, d1Bound: false, snapshot: null });
      }
      try {
        const row = await env.DB.prepare(
          `SELECT payload_json as payloadJson, updated_at as updatedAt, updated_by as updatedBy FROM workspace_snapshots WHERE org_id = ?`
        )
          .bind(orgId)
          .first<{ payloadJson?: string; updatedAt?: string; updatedBy?: string }>();
        if (!row || !row.payloadJson) {
          return jsonResponse({ ok: true, d1Bound: true, snapshot: null });
        }
        return jsonResponse({
          ok: true,
          d1Bound: true,
          updatedAt: row.updatedAt,
          updatedBy: row.updatedBy,
          snapshot: JSON.parse(row.payloadJson),
        });
      } catch (err: unknown) {
        return jsonResponse({ error: err instanceof Error ? err.message : 'Unable to load workspace from D1.' }, 500);
      }
    }

    if (pathname === '/api/cloud/workspace' && request.method === 'PUT') {
      const auth = await requireAuth(request, env);
      if (auth instanceof Response) return auth;

      const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
      const orgId = sanitizeText(body?.orgId, 80) || 'default-org';
      const state = body?.state;
      if (!state || typeof state !== 'object') {
        return jsonResponse({ error: 'Workspace state payload is required.' }, 400);
      }

      const updatedAt = new Date().toISOString();
      if (env.DB) {
        await env.DB.prepare(
          `INSERT OR REPLACE INTO workspace_snapshots (org_id, payload_json, updated_at, updated_by) VALUES (?, ?, ?, ?)`
        )
          .bind(orgId, JSON.stringify(state), updatedAt, auth.email)
          .run();
      }
      if (env.RISK_KV) {
        const eqCount = Array.isArray((state as Record<string, unknown>).equipments)
          ? ((state as Record<string, unknown>).equipments as unknown[]).length
          : 0;
        await env.RISK_KV.put(
          `org:${orgId}:meta`,
          JSON.stringify({ updatedAt, updatedBy: auth.email, equipmentCount: eqCount }),
          { expirationTtl: 86400 * 30 }
        );
      }

      return jsonResponse({
        ok: true,
        syncedToD1: Boolean(env.DB),
        cachedInKv: Boolean(env.RISK_KV),
        updatedAt,
      });
    }

    if (pathname === '/api/iot/telemetry' && request.method === 'POST') {
      const auth = await requireAuth(request, env);
      if (auth instanceof Response) return auth;

      const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
      const equipmentId = sanitizeText(body?.equipmentId, 80);
      const assetTag = sanitizeText(body?.assetTag, 60);
      const vibrationRms = Math.max(0, Math.min(50, Number(body?.vibrationRms) || 0));
      const tempCelsius = Math.max(-20, Math.min(120, Number(body?.tempCelsius) || 24));
      const pressureDrift = Math.max(0, Math.min(50, Number(body?.pressureDrift) || 0));
      const calStatusRaw = sanitizeText(body?.calStatus, 25);
      const calStatus = calStatusRaw === 'Overdue' || calStatusRaw === 'Expiring Soon' ? calStatusRaw : 'Valid';
      const operatingHours = Math.max(0, Math.min(300000, Number(body?.operatingHours) || 0));
      const failureCount = Math.max(0, Math.min(500, Number(body?.failureCount) || 0));

      if (!equipmentId || !assetTag) {
        return jsonResponse({ error: 'equipmentId and assetTag are required.' }, 400);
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
      const id = `IOT-${crypto.randomUUID().slice(0, 8).toUpperCase()}`;

      if (env.DB) {
        try {
          await env.DB.prepare(
            `INSERT INTO iot_telemetry (id, org_id, equipment_id, asset_tag, vibration_rms, temp_celsius, pressure_drift, operating_hours, cal_status, risk_score, breakdown_json, recorded_at)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
          )
            .bind(
              id,
              sanitizeText(body?.orgId, 80) || 'default-org',
              equipmentId,
              assetTag,
              vibrationRms,
              tempCelsius,
              pressureDrift,
              operatingHours,
              calStatus,
              riskScore,
              JSON.stringify(breakdown),
              recordedAt
            )
            .run();
        } catch {
          // Graceful fallback if D1 isn't bound
        }
      }
      if (env.RISK_KV) {
        await env.RISK_KV.put(
          `risk:${assetTag}`,
          JSON.stringify({ riskScore, vibrationRms, tempCelsius, pressureDrift, calStatus, operatingHours, breakdown, recordedAt }),
          { expirationTtl: 86400 * 7 }
        );
      }

      return jsonResponse({
        ok: true,
        reading: {
          id,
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
    }

    if (pathname === '/api/vendor-portal/submit' && request.method === 'POST') {
      const caller = await requireStaffOrVendorAuth(request, env, url);
      if (caller instanceof Response) return caller;

      const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
      const vendorName =
        caller.kind === 'vendor' ? caller.vendor.vendorName : sanitizeText(body?.vendorName, 120);
      const assetTag = sanitizeText(body?.assetTag, 60);
      const workOrderRef =
        caller.kind === 'vendor' && caller.vendor.workOrderRef
          ? caller.vendor.workOrderRef
          : sanitizeText(body?.workOrderRef, 80);
      const certificateNo = sanitizeText(body?.certificateNo, 100);
      const summary = sanitizeMultiline(body?.summary, 800);
      const postServiceTestPassed = Boolean(body?.postServiceTestPassed);
      const attachmentKey = sanitizeText(body?.attachmentKey, 200);
      const attachmentName = sanitizeText(body?.attachmentName, 120);

      if (
        caller.kind === 'vendor' &&
        caller.vendor.allowedAssetTag !== '*' &&
        assetTag !== caller.vendor.allowedAssetTag
      ) {
        return jsonResponse(
          { error: `Vendor token is scoped strictly to asset ${caller.vendor.allowedAssetTag}.` },
          403
        );
      }

      if (!vendorName || !assetTag || !certificateNo || !summary) {
        return jsonResponse(
          { error: 'Vendor name, asset tag, NABL/OEM certificate number, and service summary are required.' },
          400
        );
      }

      const id = `VSUB-${crypto.randomUUID().slice(0, 8).toUpperCase()}`;
      const submittedAt = new Date().toISOString();
      const orgId = caller.kind === 'vendor' ? caller.vendor.orgId : sanitizeText(body?.orgId, 80) || 'default-org';

      if (env.DB) {
        try {
          await env.DB.prepare(
            `INSERT INTO vendor_submissions
              (id, org_id, vendor_name, asset_tag, work_order_ref, certificate_no, summary, r2_object_key, attachment_name, post_service_passed, status, submitted_at)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
          )
            .bind(
              id,
              orgId,
              vendorName,
              assetTag,
              workOrderRef,
              certificateNo,
              summary,
              attachmentKey || null,
              attachmentName || null,
              postServiceTestPassed ? 1 : 0,
              'Pending BME Verification',
              submittedAt
            )
            .run();
        } catch {
          // Fallback if D1 isn't bound
        }
      }

      return jsonResponse({
        ok: true,
        submission: {
          id,
          vendorName,
          assetTag,
          workOrderRef,
          certificateNo,
          summary,
          postServiceTestPassed,
          status: 'Pending BME Verification',
          submittedAt,
          attachmentKey: attachmentKey || undefined,
          attachmentName: attachmentName || undefined,
        },
      });
    }

    if (pathname === '/api/cloud/r2-upload' && request.method === 'POST') {
      const caller = await requireStaffOrVendorAuth(request, env, url);
      if (caller instanceof Response) return caller;

      const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
      const fileName = sanitizeText(body?.fileName, 120).replace(/[^a-zA-Z0-9._-]/g, '_');
      const contentBase64 = typeof body?.contentBase64 === 'string' ? body.contentBase64.slice(0, 2_500_000) : '';
      const contentType = sanitizeText(body?.contentType, 80) || 'application/pdf';
      const orgId = caller.kind === 'vendor' ? caller.vendor.orgId : sanitizeText(body?.orgId, 60) || 'default-org';

      if (!fileName || !contentBase64) {
        return jsonResponse({ error: 'fileName and contentBase64 are required.' }, 400);
      }

      const key = `${orgId}/${Date.now()}-${fileName}`;
      if (env.DOCS_R2) {
        const binary = atob(contentBase64);
        const bytes = new Uint8Array(binary.length);
        for (let i = 0; i < binary.length; i++) {
          bytes[i] = binary.charCodeAt(i);
        }
        await env.DOCS_R2.put(key, bytes, { httpMetadata: { contentType } });
      }

      return jsonResponse({
        ok: true,
        storedInR2: Boolean(env.DOCS_R2),
        objectKey: key,
        fileName,
        uploadedAt: new Date().toISOString(),
      });
    }

    if (pathname === '/api/cloud/r2-object' && request.method === 'GET') {
      const caller = await requireStaffOrVendorAuth(request, env, url);
      if (caller instanceof Response) return caller;
      const key = sanitizeText(url.searchParams.get('key'), 240);
      if (!key || key.includes('..')) {
        return jsonResponse({ error: 'Valid R2 object key is required.' }, 400);
      }
      if (!env.DOCS_R2) {
        return jsonResponse({ error: 'DOCS_R2 bucket binding is not configured in this environment.' }, 404);
      }
      const obj = await env.DOCS_R2.get(key);
      if (!obj) {
        return jsonResponse({ error: 'Requested compliance attachment was not found in R2.' }, 404);
      }
      const buf = await obj.arrayBuffer();
      const safeDownloadName = key.split('/').pop()?.replace(/[^a-zA-Z0-9._-]/g, '_') || 'document';
      return new Response(buf, {
        status: 200,
        headers: {
          'Content-Type': obj.httpMetadata?.contentType || 'application/octet-stream',
          'Content-Disposition': `inline; filename="${safeDownloadName}"`,
        },
      });
    }

    return jsonResponse({ error: 'API endpoint not found.' }, 404);
  },
};
