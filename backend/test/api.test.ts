import { afterAll, beforeAll, describe, expect, it } from 'vitest';

process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'x'.repeat(48);
process.env.DATABASE_URL = 'file:./test.db';
// Never call real AI providers from tests, even if a developer's .env has keys.
process.env.GROQ_API_KEY = '';
process.env.GEMINI_API_KEY = '';

const { buildApp } = await import('../src/app.js');
const { prisma } = await import('../src/db.js');
const { screen } = await import('../src/routes/exercise.js');

let app: Awaited<ReturnType<typeof buildApp>>;
beforeAll(async () => {
  app = await buildApp();
});
afterAll(async () => {
  await app.close();
  await prisma.$disconnect();
});

const post = (url: string, payload: object, token?: string) =>
  app.inject({ method: 'POST', url: `/api/v1${url}`, payload, headers: token ? { authorization: `Bearer ${token}` } : {} });
const get = (url: string, token?: string) =>
  app.inject({ method: 'GET', url: `/api/v1${url}`, headers: token ? { authorization: `Bearer ${token}` } : {} });

async function register(email: string) {
  const res = await post('/auth/register', { email, password: 'password123', displayName: 'Asha' });
  expect(res.statusCode).toBe(201);
  return res.json() as { accessToken: string; refreshToken: string; user: { id: string } };
}

describe('auth', () => {
  it('registers, rejects duplicates, logs in and reads /me', async () => {
    const a = await register('Asha@Example.com');
    expect((await post('/auth/register', { email: 'asha@example.com', password: 'password123' })).statusCode).toBe(409);
    expect((await post('/auth/login', { email: 'asha@example.com', password: 'wrongpass1' })).statusCode).toBe(401);
    expect((await post('/auth/login', { email: 'asha@example.com', password: 'password123' })).statusCode).toBe(200);
    expect((await get('/me', a.accessToken)).json().email).toBe('asha@example.com');
    expect((await get('/me')).statusCode).toBe(401);
    expect((await post('/auth/register', { email: 'not-an-email', password: 'password123' })).statusCode).toBe(400);
  });

  it('rotates refresh tokens and revokes everything on reuse', async () => {
    const a = await register('rotate@example.com');
    const r1 = await post('/auth/refresh', { refreshToken: a.refreshToken });
    expect(r1.statusCode).toBe(200);
    expect((await post('/auth/refresh', { refreshToken: a.refreshToken })).statusCode).toBe(401);
    expect((await post('/auth/refresh', { refreshToken: r1.json().refreshToken })).statusCode).toBe(401);
  });
});

describe('sync', () => {
  it('pushes, pulls incrementally, resolves conflicts by last write, propagates deletes, isolates users', async () => {
    const a = await register('sync-a@example.com');
    const b = await register('sync-b@example.com');
    const t = a.accessToken;
    const entry = { id: 'e1', title: 'Scan', category: 'appointment', dayKey: '2026-12-01' };

    const push1 = await post('/sync/push', { changes: [{ collection: 'entries', id: 'e1', modifiedAt: 1000, data: entry }, { collection: 'documents', id: 'habits', modifiedAt: 1000, data: { list: [] } }] }, t);
    expect(push1.statusCode).toBe(200);
    expect(push1.json().accepted).toHaveLength(2);

    const pull1 = await get('/sync/pull?since=0', t);
    expect(pull1.json().changes).toHaveLength(2);
    const cursor = pull1.json().cursor as number;

    // An older write loses and the server copy comes back.
    const stale = await post('/sync/push', { changes: [{ collection: 'entries', id: 'e1', modifiedAt: 500, data: { ...entry, title: 'Old' } }] }, t);
    expect(stale.json().accepted).toHaveLength(0);
    expect(stale.json().conflicts[0].data.title).toBe('Scan');

    // A newer write wins and shows up in the next incremental pull only.
    await post('/sync/push', { changes: [{ collection: 'entries', id: 'e1', modifiedAt: 2000, data: { ...entry, title: 'Scan v2' } }] }, t);
    const pull2 = await get(`/sync/pull?since=${cursor}`, t);
    expect(pull2.json().changes).toHaveLength(1);
    expect(pull2.json().changes[0].data.title).toBe('Scan v2');

    // A delete becomes a tombstone.
    await post('/sync/push', { changes: [{ collection: 'entries', id: 'e1', modifiedAt: 3000, deleted: true }] }, t);
    const pull3 = await get(`/sync/pull?since=${pull2.json().cursor}`, t);
    expect(pull3.json().changes[0]).toMatchObject({ id: 'e1', deleted: true, data: null });

    // Another user sees nothing; unknown collections and missing data are rejected.
    expect((await get('/sync/pull', b.accessToken)).json().changes).toHaveLength(0);
    expect((await post('/sync/push', { changes: [{ collection: 'nope', id: 'x', modifiedAt: 1, data: {} }] }, t)).statusCode).toBe(400);
    expect((await post('/sync/push', { changes: [{ collection: 'entries', id: 'x', modifiedAt: 1 }] }, t)).statusCode).toBe(422);
  });

  it('deleting the account erases its data', async () => {
    const a = await register('gone@example.com');
    await post('/sync/push', { changes: [{ collection: 'entries', id: 'z', modifiedAt: 1, data: { id: 'z' } }] }, a.accessToken);
    const del = await app.inject({ method: 'DELETE', url: '/api/v1/me', headers: { authorization: `Bearer ${a.accessToken}` } });
    expect(del.statusCode).toBe(204);
    expect(await prisma.syncRecord.count({ where: { userId: a.user.id } })).toBe(0);
  });

  it('supports meals, chats, and readings collections', async () => {
    const a = await register('collections@example.com');
    const push = await post(
      '/sync/push',
      {
        changes: [
          { collection: 'meals', id: 'm1', modifiedAt: 100, data: { id: 'm1', name: 'Dal' } },
          { collection: 'chats', id: 'c1', modifiedAt: 100, data: { id: 'c1', turns: [] } },
          { collection: 'readings', id: 'r1', modifiedAt: 100, data: { id: 'r1', systolic: 118 } },
        ],
      },
      a.accessToken
    );
    expect(push.statusCode).toBe(200);
    expect(push.json().accepted).toEqual(['meals/m1', 'chats/c1', 'readings/r1']);
  });
});

describe('ai', () => {
  it('requires auth, validates input, and returns fallback nutrition and chat responses', async () => {
    const a = await register('ai@example.com');
    expect((await post('/ai/food-analyze', { description: 'Spinach dal' })).statusCode).toBe(401);
    expect((await post('/ai/food-analyze', {}, a.accessToken)).statusCode).toBe(400);

    const food = await post('/ai/food-analyze', { description: 'Spinach dal', dietaryPreference: 'vegetarian' }, a.accessToken);
    expect(food.statusCode).toBe(200);
    expect(food.json()).toMatchObject({
      source: 'fallback',
      disclaimer: expect.stringContaining('Estimate'),
      rdaTargets: { ironMg: 27, folateMcg: 600 },
    });

    expect((await post('/ai/chat', { messages: [{ role: 'user', text: 'Hi' }] })).statusCode).toBe(401);
    const chat = await post(
      '/ai/chat',
      {
        messages: [{ role: 'user', text: 'What foods help with iron?' }],
        contextSnapshot: { stage: 'pregnant', gestationalWeek: 24, trimester: 2 },
      },
      a.accessToken
    );
    expect(chat.statusCode).toBe(200);
    expect(chat.json().reply).toContain('not a medical diagnosis');
  });
});

describe('exercise plan', () => {
  const base = { stage: 'pregnant' as const, gestationalWeek: 24, trimester: 2, conditions: [], complications: [], recentSymptoms: [], recentMoods: [], recentReadings: [], upcomingCheckups: [] };

  it('screens red flags, conditions and readings before any AI is involved', () => {
    expect(screen(base).status).toBe('ok');
    expect(screen({ ...base, recentSymptoms: ['Spotting'] }).status).toBe('pause');
    expect(screen({ ...base, recentSymptoms: ['Reduced fetal movement'] }).status).toBe('pause');
    expect(screen({ ...base, recentReadings: [{ kind: 'bp', systolic: 146, diastolic: 88, daysAgo: 2 }] }).status).toBe('pause');
    expect(screen({ ...base, recentReadings: [{ kind: 'bp', systolic: 150, diastolic: 95, daysAgo: 30 }] }).status).toBe('ok');
    expect(screen({ ...base, conditions: ['Pre-eclampsia'] }).status).toBe('pause');
    // A past-pregnancy complication is a reason for care, not a stop.
    expect(screen({ ...base, complications: ['Pre-eclampsia'] }).status).toBe('caution');
    expect(screen({ ...base, complications: ['C-section delivery'] }).status).toBe('ok');
    expect(screen({ ...base, clinicalInstructions: 'Strict bed rest' }).status).toBe('pause');
    expect(screen({ ...base, conditions: ['Gestational diabetes'] }).status).toBe('caution');
    expect(screen({ ...base, multiplePregnancyType: 'twins' }).status).toBe('caution');
    expect(screen({ ...base, recentReadings: [{ kind: 'hemoglobin', value: 9.8 }] }).status).toBe('caution');
    expect(screen({ ...base, stage: 'postpartum', gestationalWeek: null, postpartumWeek: 3 }).status).toBe('caution');
    // The strictest finding wins.
    expect(screen({ ...base, conditions: ['Gestational diabetes'], recentSymptoms: ['Dizziness'] }).status).toBe('pause');
  });

  it('returns a rules-based plan without an AI key, and no sessions when paused', async () => {
    const a = await register('exercise@example.com');
    expect((await post('/ai/exercise-plan', base)).statusCode).toBe(401);

    const ok = await post('/ai/exercise-plan', { ...base, upcomingCheckups: [{ title: 'Anomaly scan', inDays: 3 }] }, a.accessToken);
    expect(ok.statusCode).toBe(200);
    const plan = ok.json();
    expect(plan).toMatchObject({ status: 'ok', source: 'rules' });
    expect(plan.sessions.length).toBeGreaterThan(0);
    expect(plan.checkupNote).toContain('Anomaly scan');
    expect(plan.warningSigns.length).toBeGreaterThan(0);

    const paused = await post('/ai/exercise-plan', { ...base, recentSymptoms: ['Bleeding'] }, a.accessToken);
    expect(paused.json()).toMatchObject({ status: 'pause', sessions: [] });

    expect((await post('/ai/exercise-plan', { stage: 'astronaut' }, a.accessToken)).statusCode).toBe(400);
  });
});

describe('files', () => {
  it('uploads, downloads, isolates users, validates mimeType, and deletes with account', async () => {
    const a = await register('files-a@example.com');
    const b = await register('files-b@example.com');

    const badMime = await post('/files', { filename: 'script.sh', mimeType: 'text/plain', dataBase64: 'aGk=' }, a.accessToken);
    expect(badMime.statusCode).toBe(400);

    const sampleB64 = Buffer.from('hello-vault-pdf').toString('base64');
    const up = await post('/files', { filename: 'lab-report.pdf', mimeType: 'application/pdf', dataBase64: sampleB64 }, a.accessToken);
    expect(up.statusCode).toBe(201);
    const fileId = up.json().id as string;

    const list = await get('/files', a.accessToken);
    expect(list.statusCode).toBe(200);
    expect(list.json().files).toHaveLength(1);

    const dlA = await get(`/files/${fileId}`, a.accessToken);
    expect(dlA.statusCode).toBe(200);
    expect(dlA.body).toBe('hello-vault-pdf');

    // User B cannot access user A's attachment.
    expect((await get(`/files/${fileId}`, b.accessToken)).statusCode).toBe(404);

    // Deleting user A erases their attachment rows too.
    const del = await app.inject({ method: 'DELETE', url: '/api/v1/me', headers: { authorization: `Bearer ${a.accessToken}` } });
    expect(del.statusCode).toBe(204);
    expect(await prisma.attachment.count({ where: { userId: a.user.id } })).toBe(0);
  });
});
