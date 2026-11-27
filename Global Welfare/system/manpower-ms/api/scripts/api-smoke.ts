import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { once } from 'node:events';
import { unlink } from 'node:fs/promises';
import type { AddressInfo } from 'node:net';
import path from 'node:path';
import 'dotenv/config';
import { app } from '../src/app';
import { prisma } from '../src/db';
import { env } from '../src/config/env';
import { hashPassword } from '../src/lib/password';

async function run() {
  const server = app.listen(0);
  await once(server, 'listening');
  const { port } = server.address() as AddressInfo;
  const base = `http://127.0.0.1:${port}`;
  const origin = 'http://localhost:5173';
  const email = `api-smoke-${randomUUID()}@example.invalid`;
  const password = randomUUID();
  const user = await prisma.user.create({ data: {
    fullName: 'API Smoke',
    email,
    passwordHash: await hashPassword(password),
    role: 'CEO',
    status: 'ACTIVE',
  } });
  let uploaded: { id: number; storageKey: string } | null = null;

  try {
    assert.equal((await fetch(`${base}/api/health`)).status, 200, 'health endpoint');
    assert.equal((await fetch(`${base}/api/auth/me`, { headers: { origin } })).status, 401, 'unauthenticated /me');

    const login = await fetch(`${base}/api/auth/login`, {
      method: 'POST',
      headers: { origin, 'content-type': 'application/json' },
      body: JSON.stringify({ email, password }),
    });
    assert.equal(login.status, 200, 'CEO login');
    const cookie = login.headers.get('set-cookie')?.split(';')[0];
    assert.ok(cookie, 'session cookie');
    const auth = (await login.json()) as { role: string; csrfToken: string };
    assert.equal(auth.role, 'CEO');
    const headers = { origin, cookie, 'x-csrf-token': auth.csrfToken };

    for (const endpoint of ['/api/auth/me', '/api/resource/countries?pageSize=1', '/api/catalogue/options', '/api/finance/overview', '/api/analytics/summary']) {
      const response = await fetch(`${base}${endpoint}`, { headers });
      assert.equal(response.status, 200, `GET ${endpoint}`);
    }

    const upload = await fetch(`${base}/api/files`, {
      method: 'POST',
      headers: { ...headers, 'content-type': 'text/plain', 'x-file-name': 'api-smoke.txt' },
      body: 'api smoke',
    });
    assert.equal(upload.status, 201, 'private file upload');
    uploaded = ((await upload.json()) as { data: { id: number; storageKey: string } }).data;
    const download = await fetch(`${base}/api/files/${uploaded.id}`, { headers });
    assert.equal(download.status, 200, 'private file download');
    console.log('API smoke checks passed: auth, roles, catalogue, finance, analytics, and private files.');
  } finally {
    if (uploaded) {
      await prisma.storedFile.delete({ where: { id: uploaded.id } }).catch(() => undefined);
      await unlink(path.resolve(process.cwd(), env.FILES_DIR, uploaded.storageKey)).catch(() => undefined);
    }
    await prisma.user.delete({ where: { id: user.id } }).catch(() => undefined);
    server.close();
  }
}

run().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
});
