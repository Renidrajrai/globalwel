import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { z } from 'zod';
import { prisma } from '../db';
import { audit } from '../lib/audit';
import { dummyVerify, verifyPassword } from '../lib/password';
import { requireAuth } from '../auth/middleware';
import { SESSION_COOKIE, cookieOptions, createSession, resolveSession, revokeSession } from '../auth/session';

export const authRouter = Router();

const loginLimiter = rateLimit({
  windowMs: 15 * 60_000,
  limit: 20,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many attempts. Try again in a few minutes.' },
});

const loginBody = z.object({
  email: z.string().trim().toLowerCase().email().max(254),
  password: z.string().min(1).max(256),
});

const mePayload = (auth: NonNullable<Awaited<ReturnType<typeof resolveSession>>>) => ({
  user: { id: auth.user.id, email: auth.user.email, fullName: auth.user.fullName },
  role: auth.user.role,
  csrfToken: auth.session.csrfToken,
});

authRouter.post('/login', loginLimiter, async (req, res, next) => {
  try {
    const parsed = loginBody.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: 'Enter a valid email and password.' });
    const { email, password } = parsed.data;

    const user = await prisma.user.findUnique({ where: { email } });
    const ok = user?.status === 'ACTIVE' ? await verifyPassword(user.passwordHash, password) : (await dummyVerify(password), false);
    if (!user || !ok) {
      await audit(req, 'LOGIN_FAILED', { actorUserId: user?.id ?? null });
      return res.status(401).json({ error: 'Email or password is incorrect.' });
    }

    await prisma.user.update({ where: { id: user.id }, data: { lastLoginAt: new Date() } });
    const token = await createSession(user.id);
    const auth = await resolveSession(token);
    if (!auth) return res.status(500).json({ error: 'Could not start your session. Try again.' });

    res.cookie(SESSION_COOKIE, token, cookieOptions());
    await audit(req, 'LOGIN_SUCCESS', { actorUserId: user.id });
    res.json(mePayload(auth));
  } catch (err) {
    next(err);
  }
});

authRouter.get('/me', requireAuth, (req, res) => {
  const auth = req.auth!;
  res.json(mePayload(auth));
});

authRouter.post('/logout', requireAuth, async (req, res, next) => {
  try {
    await revokeSession(req.auth!.session.id);
    await audit(req, 'LOGOUT');
    res.clearCookie(SESSION_COOKIE, cookieOptions());
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});
