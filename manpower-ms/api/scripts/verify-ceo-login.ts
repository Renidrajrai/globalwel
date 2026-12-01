import 'dotenv/config';
import { Role } from '@prisma/client';
import { prisma } from '../src/db';
import { verifyPassword } from '../src/lib/password';

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message);
}

function maskEmail(email: string) {
  return `${email.slice(0, 1)}***${email.slice(email.indexOf('@'))}`;
}

async function main() {
  const email = process.env.CEO_EMAIL?.trim().toLowerCase();
  const password = process.env.CEO_PASSWORD;
  if (!email || !password) throw new Error('Set CEO_EMAIL and CEO_PASSWORD before verifying the CEO login.');

  const baseUrl = process.env.API_BASE_URL ?? 'http://127.0.0.1:4000';
  const origin = 'http://localhost:5173';
  const marker = '$argon2id$';

  const ceos = await prisma.user.findMany({
    where: { role: Role.CEO },
    select: { id: true, email: true, role: true, status: true, passwordHash: true },
  });
  assert(ceos.length === 1, 'Expected exactly one CEO account.');
  const ceo = ceos[0]!;
  assert(ceo.email === email, 'The configured CEO email is not the stored CEO email.');
  assert(ceo.status === 'ACTIVE', 'The CEO account is not ACTIVE.');
  assert(ceo.passwordHash.startsWith(marker), 'The CEO password hash is not Argon2id.');
  assert(await verifyPassword(ceo.passwordHash, password), 'The configured CEO password did not verify.');

  async function login(passwordToUse: string) {
    const response = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', Origin: origin },
      body: JSON.stringify({ email, password: passwordToUse }),
    });
    const body = await response.json().catch(() => null);
    return { response, body } as const;
  }

  const loginResult = await login(password);
  assert(loginResult.response.status === 200, 'CEO login failed.');
  assert(loginResult.body?.role === 'CEO', 'Login response did not return the CEO role.');
  assert(typeof loginResult.body?.csrfToken === 'string' && loginResult.body.csrfToken.length > 0, 'Login response did not return a CSRF token.');

  const cookies = (loginResult.response.headers as Headers & { getSetCookie?: () => string[] }).getSetCookie?.() ?? [];
  const cookieHeader = cookies
    .map((value) => value.split(';')[0])
    .filter((value) => value.startsWith('sid='))
    .join('; ');
  assert(cookieHeader.length > 0, 'Login response did not set a session cookie.');

  async function authedGet(path: string) {
    return fetch(`${baseUrl}${path}`, { headers: { Cookie: cookieHeader, Origin: origin } });
  }

  const meResponse = await authedGet('/api/auth/me');
  assert(meResponse.status === 200, 'Authenticated /auth/me failed.');
  const me = await meResponse.json().catch(() => null);
  assert(me?.role === 'CEO', 'Authenticated session did not resolve to CEO.');

  const financeResponse = await authedGet('/api/finance/overview');
  assert(financeResponse.status === 200, 'CEO-only finance overview was not accessible.');
  const usersResponse = await authedGet('/api/admin/users');
  assert(usersResponse.status === 200, 'CEO-only admin users was not accessible.');

  const invalidLogin = await login(`${password}invalid`);
  assert(invalidLogin.response.status === 401, 'Invalid CEO password was not rejected.');

  const logoutResponse = await fetch(`${baseUrl}/api/auth/logout`, {
    method: 'POST',
    headers: { Cookie: cookieHeader, Origin: origin, 'x-csrf-token': loginResult.body.csrfToken },
  });
  assert(logoutResponse.status === 200, 'Logout failed.');
  const afterLogout = await authedGet('/api/auth/me');
  assert(afterLogout.status === 401, 'Logged-out session was still valid.');

  console.log(JSON.stringify({
    ceo: { id: ceo.id, email: maskEmail(ceo.email), role: ceo.role, status: ceo.status, passwordHashValid: true },
    login: 'ok',
    cookieAndCsrf: 'ok',
    ceoOnlyRoutes: ['/auth/me', '/finance/overview', '/admin/users'],
    invalidPassword: 'rejected',
    logout: 'ok',
  }, null, 2));
}

main()
  .catch((error) => {
    console.error(error instanceof Error ? error.message : 'CEO verification failed.');
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
