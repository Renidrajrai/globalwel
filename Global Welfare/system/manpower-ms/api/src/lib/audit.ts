import type { Request } from 'express';
import { prisma } from '../db';

export async function audit(
  req: Request,
  action: string,
  opts: { actorUserId?: number | null; entityType?: string; entityId?: string; detail?: object } = {},
) {
  try {
    await prisma.auditLog.create({
      data: {
        userId: opts.actorUserId ?? req.auth?.user.id ?? null,
        action,
        entityType: opts.entityType ?? 'SYSTEM',
        entityId: opts.entityId,
        afterData: opts.detail,
      },
    });
  } catch (err) {
    console.error('Audit write failed', err);
  }
}
