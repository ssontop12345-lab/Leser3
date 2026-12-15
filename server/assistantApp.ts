import express, { type Express, type Request, type Response } from 'express';
import fs from 'node:fs';
import { GoogleGenAI, ThinkingLevel } from '@google/genai';
import { getApp, getApps, initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { DEFAULT_PARTNER_PROGRAM_SETTINGS, DEFAULT_PUBLIC_SETTINGS } from '../src/data/defaults.ts';
import { isPrimaryAdminUser } from '../src/utils/adminAuth.ts';
import {
  ASSISTANT_MODEL_NAME,
  auditGeneratedAssistantText,
  buildAssistantSystemPrompt,
  buildAssistantUserPrompt,
  resolveMarketingAssistantAccess,
  validateAssistantPayload,
} from '../src/utils/marketingAssistant.ts';
import type { PartnerProgramSettings, PublicSettings } from '../src/types/index.ts';

const firebaseConfig = JSON.parse(
  fs.readFileSync(new URL('../firebase-applet-config.json', import.meta.url), 'utf8'),
) as {
  projectId: string;
  firestoreDatabaseId?: string;
};

export interface VerifiedCallerIdentity {
  uid: string;
  email: string | null;
  emailVerified: boolean;
}

export interface CallerRoleLookupResult {
  partnerAccount: { uid: string; status: 'active' | 'paused' } | null;
  supervisorAccount: { uid: string; status: 'active' | 'paused' } | null;
  isAdmin: boolean;
  publicSettings: PublicSettings;
  partnerSettings: PartnerProgramSettings;
}

export interface AssistantAppDependencies {
  getApiKey?: () => string | undefined;
  verifyIdToken?: (token: string) => Promise<VerifiedCallerIdentity>;
  lookupCallerAndSettings?: (
    identity: VerifiedCallerIdentity,
    idToken: string,
  ) => Promise<CallerRoleLookupResult>;
  generateContent?: (params: {
    apiKey: string;
    model: string;
    systemInstruction: string;
    contents: string;
    temperature: number;
  }) => Promise<string>;
}

const VALID_DOC_ID_RE = /^[a-zA-Z0-9_-]{1,128}$/;

function getAdminApp() {
  return getApps().length
    ? getApp()
    : initializeApp({ projectId: firebaseConfig.projectId });
}

async function defaultVerifyIdToken(token: string): Promise<VerifiedCallerIdentity> {
  const auth = getAuth(getAdminApp());
  const decoded = await auth.verifyIdToken(token);
  return {
    uid: decoded.uid,
    email: typeof decoded.email === 'string' ? decoded.email : null,
    emailVerified: decoded.email_verified === true,
  };
}

interface FirestoreRestValue {
  stringValue?: string;
  integerValue?: string;
  doubleValue?: number;
  booleanValue?: boolean;
  nullValue?: null;
  mapValue?: { fields?: Record<string, FirestoreRestValue> };
  arrayValue?: { values?: FirestoreRestValue[] };
}

function decodeFirestoreRestValue(val: FirestoreRestValue | undefined): unknown {
  if (!val) return undefined;
  if ('stringValue' in val) return val.stringValue;
  if ('integerValue' in val) return Number(val.integerValue);
  if ('doubleValue' in val) return Number(val.doubleValue);
  if ('booleanValue' in val) return val.booleanValue;
  if ('nullValue' in val) return null;
  if ('mapValue' in val) {
    const out: Record<string, unknown> = {};
    const fields = val.mapValue?.fields ?? {};
    for (const [k, v] of Object.entries(fields)) {
      out[k] = decodeFirestoreRestValue(v);
    }
    return out;
  }
  if ('arrayValue' in val) {
    return (val.arrayValue?.values ?? []).map((item) => decodeFirestoreRestValue(item));
  }
  return undefined;
}

async function fetchFirestoreDocAsCaller(
  docPath: string,
  idToken: string,
): Promise<Record<string, unknown> | null> {
  const databaseId = firebaseConfig.firestoreDatabaseId || '(default)';
  const url = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(firebaseConfig.projectId)}/databases/${encodeURIComponent(databaseId)}/documents/${docPath}`;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 6000);
  try {
    const res = await fetch(url, {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${idToken}`,
      },
      signal: controller.signal,
    });
    if (res.status === 404 || res.status === 403) {
      return null;
    }
    if (!res.ok) {
      throw new Error(`Firestore REST error ${res.status}`);
    }
    const json = (await res.json()) as { fields?: Record<string, FirestoreRestValue> };
    if (!json.fields) return null;
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(json.fields)) {
      out[k] = decodeFirestoreRestValue(v);
    }
    return out;
  } finally {
    clearTimeout(timer);
  }
}

async function defaultLookupCallerAndSettings(
  identity: VerifiedCallerIdentity,
  idToken: string,
): Promise<CallerRoleLookupResult> {
  if (!VALID_DOC_ID_RE.test(identity.uid)) {
    throw new Error('INVALID_UID');
  }

  const isAdmin = isPrimaryAdminUser({
    email: identity.email,
    emailVerified: identity.emailVerified,
  });

  const [partnerDoc, supervisorDoc, publicDoc, partnerProgramDoc] = await Promise.all([
    fetchFirestoreDocAsCaller(`salesPartners/${encodeURIComponent(identity.uid)}`, idToken),
    fetchFirestoreDocAsCaller(`recruitmentSupervisors/${encodeURIComponent(identity.uid)}`, idToken),
    fetchFirestoreDocAsCaller('systemSettings/public', idToken).catch(() => null),
    fetchFirestoreDocAsCaller('systemSettings/partnerProgram', idToken).catch(() => null),
  ]);

  const partnerAccount =
    partnerDoc && typeof partnerDoc.status === 'string'
      ? {
          uid: identity.uid,
          status: (partnerDoc.status === 'paused' ? 'paused' : 'active') as 'active' | 'paused',
        }
      : null;

  const supervisorAccount =
    supervisorDoc && typeof supervisorDoc.status === 'string'
      ? {
          uid: identity.uid,
          status: (supervisorDoc.status === 'paused' ? 'paused' : 'active') as 'active' | 'paused',
        }
      : null;

  const publicSettings: PublicSettings = publicDoc
    ? {
        ...DEFAULT_PUBLIC_SETTINGS,
        ...(publicDoc as Partial<PublicSettings>),
        specs: {
          ...DEFAULT_PUBLIC_SETTINGS.specs,
          ...((publicDoc.specs as Partial<PublicSettings['specs']>) ?? {}),
        },
        faqs:
          Array.isArray(publicDoc.faqs) && publicDoc.faqs.length > 0
            ? (publicDoc.faqs as PublicSettings['faqs'])
            : DEFAULT_PUBLIC_SETTINGS.faqs,
      }
    : DEFAULT_PUBLIC_SETTINGS;

  const partnerSettings: PartnerProgramSettings = partnerProgramDoc
    ? {
        ...DEFAULT_PARTNER_PROGRAM_SETTINGS,
        ...(partnerProgramDoc as Partial<PartnerProgramSettings>),
        rewardTiers:
          Array.isArray(partnerProgramDoc.rewardTiers) && partnerProgramDoc.rewardTiers.length > 0
            ? (partnerProgramDoc.rewardTiers as PartnerProgramSettings['rewardTiers'])
            : DEFAULT_PARTNER_PROGRAM_SETTINGS.rewardTiers,
      }
    : DEFAULT_PARTNER_PROGRAM_SETTINGS;

  return {
    partnerAccount,
    supervisorAccount,
    isAdmin,
    publicSettings,
    partnerSettings,
  };
}

function extractTextFromResponse(response: {
  text?: string;
  candidates?: Array<{
    content?: {
      parts?: Array<{ text?: string; thought?: boolean }>;
    };
  }>;
}): string {
  if (typeof response.text === 'string' && response.text.trim()) {
    return response.text.trim();
  }
  const parts = response.candidates?.[0]?.content?.parts;
  if (Array.isArray(parts)) {
    const joined = parts
      .filter((p) => !p?.thought && typeof p?.text === 'string')
      .map((p) => p.text ?? '')
      .join('')
      .trim();
    if (joined) return joined;
  }
  return '';
}

async function defaultGenerateContent(params: {
  apiKey: string;
  model: string;
  systemInstruction: string;
  contents: string;
  temperature: number;
}): Promise<string> {
  const ai = new GoogleGenAI({
    apiKey: params.apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });

  const runOnce = async () => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 30000);
    try {
      const response = await ai.models.generateContent({
        model: params.model,
        contents: params.contents,
        config: {
          systemInstruction: params.systemInstruction,
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          abortSignal: controller.signal,
        },
      });
      return extractTextFromResponse(
        response as {
          text?: string;
          candidates?: Array<{
            content?: { parts?: Array<{ text?: string; thought?: boolean }> };
          }>;
        },
      );
    } finally {
      clearTimeout(timer);
    }
  };

  const retryDelays = [700, 1500];
  let lastError: unknown;
  for (let attempt = 0; attempt <= retryDelays.length; attempt += 1) {
    try {
      return await runOnce();
    } catch (err) {
      lastError = err;
      const status = (err as { status?: number })?.status;
      if (status && status >= 400 && status < 500 && status !== 429) {
        throw err;
      }
      if (attempt < retryDelays.length) {
        await new Promise((resolve) => setTimeout(resolve, retryDelays[attempt]));
      }
    }
  }
  throw lastError;
}

export function mapUpstreamAiError(err: unknown): {
  status: number;
  code: string;
  error: string;
} {
  const status = (err as { status?: number })?.status;
  const msg = (err instanceof Error ? err.message : String(err)).toLowerCase();

  if (status === 400 || msg.includes('api_key_invalid') || msg.includes('api key not valid')) {
    return {
      status: 503,
      code: 'AI_KEY_INVALID',
      error: 'مفتاح خدمة الذكاء الاصطناعي غير صالح حالياً. تحققي من إعداد GEMINI_API_KEY في الخادم.',
    };
  }
  if (status === 403 || msg.includes('permission_denied')) {
    return {
      status: 503,
      code: 'AI_PERMISSION_DENIED',
      error: 'تم رفض الاتصال بخدمة الذكاء الاصطناعي من المزود. راجعي صلاحية مفتاح الخادم.',
    };
  }
  if (status === 429 || msg.includes('resource_exhausted') || msg.includes('quota')) {
    return {
      status: 429,
      code: 'AI_QUOTA_EXCEEDED',
      error: 'وصلت الخدمة للحد المؤقت من الطلبات. حاولي مرة ثانية بعد دقيقة.',
    };
  }
  if (status === 503 || msg.includes('unavailable') || msg.includes('high demand')) {
    return {
      status: 503,
      code: 'AI_HIGH_DEMAND',
      error:
        'نموذج الذكاء الاصطناعي يشهد ضغط طلبات مؤقتاً لدى المزود حالياً. انتظري بضع ثوانٍ وحاولي مجدداً.',
    };
  }
  if (status === 404 || msg.includes('not_found')) {
    return {
      status: 502,
      code: 'AI_MODEL_UNAVAILABLE',
      error: 'النموذج المطلوب غير متاح حالياً لدى المزود.',
    };
  }
  if (msg.includes('abort') || msg.includes('timeout')) {
    return {
      status: 504,
      code: 'AI_TIMEOUT',
      error: 'استغرق الرد وقتاً أطول من المعتاد. حاولي إعادة الطلب بنص أقصر.',
    };
  }
  return {
    status: 502,
    code: 'AI_UPSTREAM_ERROR',
    error: 'تعذّر الاتصال بخدمة الذكاء الاصطناعي حالياً. باقي أجزاء الموقع تعمل بشكل طبيعي.',
  };
}

export function createAssistantApiApp(deps: AssistantAppDependencies = {}): Express {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '64kb' }));

  const getApiKey = deps.getApiKey ?? (() => process.env.GEMINI_API_KEY);
  const verifyIdToken = deps.verifyIdToken ?? defaultVerifyIdToken;
  const lookupCallerAndSettings =
    deps.lookupCallerAndSettings ?? defaultLookupCallerAndSettings;
  const generateContent = deps.generateContent ?? defaultGenerateContent;

  app.get('/api/assistant/health', (_req: Request, res: Response) => {
    const keyConfigured = Boolean(getApiKey()?.trim());
    res.json({
      ok: true,
      model: ASSISTANT_MODEL_NAME,
      configured: keyConfigured,
    });
  });

  app.post('/api/assistant/generate', async (req: Request, res: Response) => {
    const authHeader = req.headers.authorization;
    const token =
      typeof authHeader === 'string' && authHeader.startsWith('Bearer ')
        ? authHeader.slice(7).trim()
        : '';

    if (!token || token.length > 4096) {
      res.status(401).json({
        code: 'AUTH_REQUIRED',
        error: 'يلزم تسجيل الدخول بحساب موثّق لاستخدام المساعد التسويقي الذكي.',
      });
      return;
    }

    let identity: VerifiedCallerIdentity;
    try {
      identity = await verifyIdToken(token);
    } catch {
      res.status(401).json({
        code: 'INVALID_TOKEN',
        error: 'انتهت صلاحية الجلسة أو تعذر التحقق من الحساب. أعيدي تسجيل الدخول وحاولي مجدداً.',
      });
      return;
    }

    if (!identity.emailVerified) {
      res.status(403).json({
        code: 'EMAIL_NOT_VERIFIED',
        error: 'يجب أن يكون البريد الإلكتروني للحساب موثّقاً لاستخدام المساعد.',
      });
      return;
    }

    let callerInfo: CallerRoleLookupResult;
    try {
      callerInfo = await lookupCallerAndSettings(identity, token);
    } catch {
      res.status(503).json({
        code: 'ROLE_LOOKUP_FAILED',
        error: 'تعذّر التحقق من صلاحية الحساب حالياً. تحققي من الاتصال وحاولي مجدداً.',
      });
      return;
    }

    const access = resolveMarketingAssistantAccess({
      isAuthenticated: true,
      isAdmin: callerInfo.isAdmin,
      partnerAccount: callerInfo.partnerAccount,
      supervisorAccount: callerInfo.supervisorAccount,
    });

    if (!access.canAccess) {
      res.status(403).json({
        code: 'ROLE_FORBIDDEN',
        error:
          access.statusMessage ??
          'غير مصرح لهذا الحساب باستخدام المساعد التسويقي الخاص بشريكات المبيعات.',
      });
      return;
    }

    const validated = validateAssistantPayload(req.body);
    if (!validated.ok || !validated.value) {
      res.status(400).json({
        code: validated.code ?? 'INVALID_INPUT',
        error: validated.error ?? 'الطلب غير صالح.',
      });
      return;
    }

    const apiKey = getApiKey()?.trim();
    if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
      res.status(503).json({
        code: 'MISSING_API_KEY',
        error:
          'خدمة المساعد الذكي غير مفعّلة بعد على الخادم لأن مفتاح Gemini API غير مضبوط. تبقى مكتبة التسويق والردود الجاهزة متوفرة بالكامل.',
      });
      return;
    }

    const systemInstruction = buildAssistantSystemPrompt({
      publicSettings: callerInfo.publicSettings,
      partnerSettings: callerInfo.partnerSettings,
      mode: validated.value.mode,
      platform: validated.value.platform,
      length: validated.value.length,
    });
    const contents = buildAssistantUserPrompt(validated.value);

    try {
      const rawText = await generateContent({
        apiKey,
        model: ASSISTANT_MODEL_NAME,
        systemInstruction,
        contents,
        temperature: validated.value.mode === 'diversify' ? 0.85 : 0.55,
      });

      const audited = auditGeneratedAssistantText(rawText, 17000);
      if (!audited.safe) {
        res.status(502).json({
          code: audited.blockedReason ?? 'OUTPUT_FILTERED',
          error:
            'تعذّر اعتماد صياغة النص الناتج لمخالفته ضوابط السرية أو الصدق. حاولي تعديل الصيغة والمحاولة مجدداً.',
        });
        return;
      }

      res.json({
        text: audited.sanitizedText,
        mode: validated.value.mode,
        model: ASSISTANT_MODEL_NAME,
        warnings: audited.warnings,
      });
    } catch (err) {
      const mapped = mapUpstreamAiError(err);
      res.status(mapped.status).json({
        code: mapped.code,
        error: mapped.error,
      });
    }
  });

  return app;
}
