import type { NextFunction, Request, Response } from 'express';
import { Prisma } from '@prisma/client';
import type { z } from 'zod';
import { HttpError } from './http';
import { audit } from './audit';

export const h =
  (fn: (req: Request, res: Response) => Promise<unknown>) =>
  (req: Request, res: Response, next: NextFunction) => {
    fn(req, res).catch((err: unknown) => {
      if (err instanceof HttpError)
        return res.status(err.status).json({ error: err.message, ...(err.fields ? { fields: err.fields } : {}), ...(err.details !== undefined ? { details: err.details } : {}) });
      if (err instanceof Prisma.PrismaClientKnownRequestError) {
        if (err.code === 'P2025') return res.status(404).json({ error: 'Record not found.' });
        if (err.code === 'P2034') return res.status(409).json({ error: 'Someone else changed this at the same moment. Nothing was saved. Try again.' });
        if (err.code === 'P2002') return res.status(409).json({ error: 'A record with these details already exists.' });
        if (err.code === 'P2023' || err.code === 'P2003' || err.code === 'P2014')
          return res.status(400).json({ error: 'A selected record could not be found. Choose it again and save.' });
      }
      next(err);
    });
  };

export function parse<T extends z.ZodTypeAny>(schema: T, body: unknown): z.infer<T> {
  const result = schema.safeParse(body);
  if (result.success) return result.data;
  const fields: Record<string, string> = {};
  for (const issue of result.error.issues) fields[issue.path.join('.') || '_'] ??= issue.message;
  throw new HttpError(400, 'Please correct the highlighted fields.', fields);
}

export const actorId = (req: Request) => req.auth!.user.id;

export const A = (req: Request, action: string, entityType: string, entityId: number | null, detail: object = {}) =>
  audit(req, action, { entityType, entityId: entityId?.toString(), detail });

export const idOf = (value: string) => {
  const id = Number(value);
  if (!Number.isSafeInteger(id) || id <= 0) throw new HttpError(400, 'Invalid identifier.');
  return id;
};

export function serialize(value: any): any {
  if (value instanceof Date) return value.toISOString();
  if (typeof value === 'bigint') return value.toString();
  if (value instanceof Prisma.Decimal) return value.toString();
  if (Array.isArray(value)) return value.map(serialize);
  if (value && typeof value === 'object')
    return Object.fromEntries(Object.entries(value).filter(([key]) => key !== 'passwordHash').map(([key, item]) => [key, serialize(item)]));
  return value;
}
