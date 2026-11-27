import { Router } from 'express';
import { z } from 'zod';
import { Role, UserStatus } from '@prisma/client';
import { prisma } from '../db';
import { requireCeo } from '../auth/middleware';
import { h, parse } from '../lib/routeKit';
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
  res.status(201).json({ data: user });
}));

adminRouter.patch('/users/:id', h(async (req, res) => {
  const body = parse(updateUser, req.body);
  const { password, ...fields } = body;
  const user = await prisma.user.update({
    where: { id: Number(req.params.id) },
    data: { ...fields, ...(password ? { passwordHash: await hashPassword(password) } : {}) },
    select: { id: true, email: true, fullName: true, role: true, status: true },
  });
  res.json({ data: user });
}));
