import { Router } from 'express';
import { z } from 'zod';
import { Role, UserStatus } from '@prisma/client';
import { prisma } from '../db';
import { requireCeo } from '../auth/middleware';
import { A, h, idOf, parse } from '../lib/routeKit';
import { HttpError } from '../lib/http';
import { hashPassword } from '../lib/password';

export const adminRouter = Router();

const createUser = z.object({
  email: z.string().trim().toLowerCase().email().max(254),
  fullName: z.string().trim().min(2).max(200),
  password: z.string().min(12).max(256),
  role: z.nativeEnum(Role).default('STAFF'),
});
const updateUser = z.object({
  fullName: z.string().trim().min(2).max(200).optional(),
  status: z.nativeEnum(UserStatus).optional(),
  role: z.nativeEnum(Role).optional(),
  password: z.string().min(12).max(256).optional(),
});

adminRouter.use(requireCeo);

adminRouter.get('/users', h(async (_req, res) => {
  const users = await prisma.user.findMany({
    orderBy: { id: 'asc' },
    select: { id: true, email: true, fullName: true, role: true, status: true, lastLoginAt: true },
  });
  res.json({ data: users });
}));

adminRouter.post('/users', h(async (req, res) => {
  const body = parse(createUser, req.body);
  const user = await prisma.user.create({
    data: { ...body, passwordHash: await hashPassword(body.password) },
    select: { id: true, email: true, fullName: true, role: true, status: true },
  });
  await A(req, 'USER_CREATED', 'user', user.id, { role: user.role });
  res.status(201).json({ data: user });
}));

adminRouter.patch('/users/:id', h(async (req, res) => {
  const body = parse(updateUser, req.body);
  const { password, ...fields } = body;
  const id = idOf(req.params.id);
  // A CEO changing their own role or status could leave nobody able to manage users.
  if (id === req.auth!.user.id && ((fields.role && fields.role !== 'CEO') || (fields.status && fields.status !== 'ACTIVE')))
    throw new HttpError(409, 'You cannot remove your own CEO access or deactivate your own account.');
  const user = await prisma.$transaction(async (tx) => {
    const updated = await tx.user.update({
      where: { id },
      data: { ...fields, ...(password ? { passwordHash: await hashPassword(password) } : {}) },
      select: { id: true, email: true, fullName: true, role: true, status: true },
    });
    // A new password signs the user out everywhere else.
    if (password) await tx.session.updateMany({ where: { userId: id, revokedAt: null, ...(id === req.auth!.user.id ? { id: { not: req.auth!.session.id } } : {}) }, data: { revokedAt: new Date() } });
    return updated;
  });
  await A(req, 'USER_UPDATED', 'user', id, { fields: Object.keys(fields), passwordChanged: Boolean(password) });
  res.json({ data: user });
}));
