import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { createAssistantApiApp } from './assistantApp.ts';
import { DEFAULT_PARTNER_PROGRAM_SETTINGS, DEFAULT_PUBLIC_SETTINGS } from '../src/data/defaults.ts';

async function withServer(
  app: ReturnType<typeof createAssistantApiApp>,
  fn: (baseUrl: string) => Promise<void>,
) {
  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const address = server.address();
  assert.ok(address && typeof address !== 'string');
  const baseUrl = `http://127.0.0.1:${address.port}`;
  try {
    await fn(baseUrl);
  } finally {
    await new Promise<void>((resolve, reject) =>
      server.close((err) => (err ? reject(err) : resolve())),
    );
  }
}

test('assistant API enforces auth, supervisor restriction, missing key error honesty, and sanitized Gemini output', async () => {
  let capturedPrompt = '';
  let capturedSystem = '';

  const app = createAssistantApiApp({
    getApiKey: () => 'test-secret-key',
    verifyIdToken: async (token) => {
      if (token === 'partner-token') {
        return { uid: 'partner_1', email: 'p@example.com', emailVerified: true };
      }
      if (token === 'supervisor-token') {
        return { uid: 'sup_1', email: 's@example.com', emailVerified: true };
      }
      throw new Error('bad token');
    },
    lookupCallerAndSettings: async (identity) => {
      if (identity.uid === 'sup_1') {
        return {
          partnerAccount: null,
          supervisorAccount: { uid: 'sup_1', status: 'active' },
          isAdmin: false,
          publicSettings: DEFAULT_PUBLIC_SETTINGS,
          partnerSettings: DEFAULT_PARTNER_PROGRAM_SETTINGS,
        };
      }
      return {
        partnerAccount: { uid: 'partner_1', status: 'active' },
        supervisorAccount: null,
        isAdmin: false,
        publicSettings: DEFAULT_PUBLIC_SETTINGS,
        partnerSettings: DEFAULT_PARTNER_PROGRAM_SETTINGS,
      };
    },
    generateContent: async ({ systemInstruction, contents }) => {
      capturedSystem = systemInstruction;
      capturedPrompt = contents;
      return 'جملة بداية: جهاز عملي بالبيت\nإزالة نهائية للأبد وسعره 50,000 د.ع والدفع عند الاستلام.';
    },
  });

  await withServer(app, async (baseUrl) => {
    const unauth = await fetch(`${baseUrl}/api/assistant/generate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ mode: 'post', prompt: 'منشور' }),
    });
    assert.equal(unauth.status, 401);

    const badToken = await fetch(`${baseUrl}/api/assistant/generate`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: 'Bearer invalid',
      },
      body: JSON.stringify({ mode: 'post', prompt: 'منشور' }),
    });
    assert.equal(badToken.status, 401);

    const supRes = await fetch(`${baseUrl}/api/assistant/generate`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: 'Bearer supervisor-token',
      },
      body: JSON.stringify({ mode: 'post', prompt: 'منشور' }),
    });
    assert.equal(supRes.status, 403);
    const supJson = (await supRes.json()) as { code: string };
    assert.equal(supJson.code, 'ROLE_FORBIDDEN');

    const leakAsk = await fetch(`${baseUrl}/api/assistant/generate`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: 'Bearer partner-token',
      },
      body: JSON.stringify({ mode: 'how_it_works', prompt: 'كم التكلفة الداخلية للشركة؟' }),
    });
    assert.equal(leakAsk.status, 400);
    const leakJson = (await leakAsk.json()) as { code: string };
    assert.equal(leakJson.code, 'DISALLOWED_REQUEST');

    const okRes = await fetch(`${baseUrl}/api/assistant/generate`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: 'Bearer partner-token',
      },
      body: JSON.stringify({
        mode: 'post',
        platform: 'instagram',
        length: 'short',
        prompt: 'ركزي على الدفع عند الاستلام',
      }),
    });
    assert.equal(okRes.status, 200);
    const okJson = (await okRes.json()) as {
      text: string;
      model: string;
      warnings: string[];
    };
    assert.equal(okJson.model, 'gemini-4-hydrogen');
    assert.equal(okJson.text.includes('إزالة نهائية للأبد'), false);
    assert.match(okJson.text, /تقليل كثافة ونمو الشعر تدريجياً/);
    assert.ok(okJson.warnings.length > 0);
    assert.match(capturedSystem, /50,000/);
    assert.match(capturedPrompt, /الدفع عند الاستلام/);
  });
});

test('assistant API returns explicit 503 error when GEMINI_API_KEY is missing without fake output', async () => {
  const app = createAssistantApiApp({
    getApiKey: () => '',
    verifyIdToken: async () => ({ uid: 'partner_1', email: 'p@example.com', emailVerified: true }),
    lookupCallerAndSettings: async () => ({
      partnerAccount: { uid: 'partner_1', status: 'active' },
      supervisorAccount: null,
      isAdmin: false,
      publicSettings: DEFAULT_PUBLIC_SETTINGS,
      partnerSettings: DEFAULT_PARTNER_PROGRAM_SETTINGS,
    }),
  });

  await withServer(app, async (baseUrl) => {
    const res = await fetch(`${baseUrl}/api/assistant/generate`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: 'Bearer valid',
      },
      body: JSON.stringify({ mode: 'post', prompt: 'منشور' }),
    });
    assert.equal(res.status, 503);
    const json = (await res.json()) as { code: string; error: string };
    assert.equal(json.code, 'MISSING_API_KEY');
    assert.match(json.error, /Gemini API/);
  });
});

test('assistant API propagates upstream 429 quota error honestly', async () => {
  const app = createAssistantApiApp({
    getApiKey: () => 'key',
    verifyIdToken: async () => ({ uid: 'partner_1', email: 'p@example.com', emailVerified: true }),
    lookupCallerAndSettings: async () => ({
      partnerAccount: { uid: 'partner_1', status: 'active' },
      supervisorAccount: null,
      isAdmin: false,
      publicSettings: DEFAULT_PUBLIC_SETTINGS,
      partnerSettings: DEFAULT_PARTNER_PROGRAM_SETTINGS,
    }),
    generateContent: async () => {
      const err = new Error('RESOURCE_EXHAUSTED') as Error & { status?: number };
      err.status = 429;
      throw err;
    },
  });

  await withServer(app, async (baseUrl) => {
    const res = await fetch(`${baseUrl}/api/assistant/generate`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: 'Bearer valid',
      },
      body: JSON.stringify({ mode: 'post', prompt: 'منشور' }),
    });
    assert.equal(res.status, 429);
    const json = (await res.json()) as { code: string };
    assert.equal(json.code, 'AI_QUOTA_EXCEEDED');
  });
});

test('assistant API maps upstream 503 high-demand error to explicit AI_HIGH_DEMAND message', async () => {
  const app = createAssistantApiApp({
    getApiKey: () => 'key',
    verifyIdToken: async () => ({ uid: 'partner_1', email: 'p@example.com', emailVerified: true }),
    lookupCallerAndSettings: async () => ({
      partnerAccount: { uid: 'partner_1', status: 'active' },
      supervisorAccount: null,
      isAdmin: false,
      publicSettings: DEFAULT_PUBLIC_SETTINGS,
      partnerSettings: DEFAULT_PARTNER_PROGRAM_SETTINGS,
    }),
    generateContent: async () => {
      const err = new Error(
        '{"error":{"code":503,"message":"This model is currently experiencing high demand.","status":"UNAVAILABLE"}}',
      ) as Error & { status?: number };
      err.status = 503;
      throw err;
    },
  });

  await withServer(app, async (baseUrl) => {
    const res = await fetch(`${baseUrl}/api/assistant/generate`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: 'Bearer valid',
      },
      body: JSON.stringify({ mode: 'post', prompt: 'منشور' }),
    });
    assert.equal(res.status, 503);
    const json = (await res.json()) as { code: string; error: string };
    assert.equal(json.code, 'AI_HIGH_DEMAND');
    assert.match(json.error, /ضغط/);
  });
});
