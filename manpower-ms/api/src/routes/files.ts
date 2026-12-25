import { createHash, randomUUID } from 'crypto';
import { mkdir, writeFile } from 'fs/promises';
import path from 'path';
import { Router } from 'express';
import { prisma } from '../db';
import { env } from '../config/env';
import { requireAuth, requireRole } from '../auth/middleware';
import { HttpError } from '../lib/http';
import { h, idOf, serialize } from '../lib/routeKit';

export const filesRouter = Router();
const dir = path.resolve(process.cwd(), env.FILES_DIR);

filesRouter.use(requireAuth);

filesRouter.post('/', requireRole('CEO', 'STAFF'), h(async (req, res) => {
  const body = req.body;
  if (!Buffer.isBuffer(body) || !body.length) throw new HttpError(400, 'Upload a file.');
  const originalFileName = path.basename(String(req.get('x-file-name') ?? 'upload')).slice(0, 255);
  const mimeType = String(req.get('content-type') ?? 'application/octet-stream').slice(0, 100);
  const candidateId = req.query.profileFor === undefined ? null : idOf(String(req.query.profileFor));
  if (candidateId !== null) {
    const jpeg = mimeType === 'image/jpeg' && body.subarray(0, 3).equals(Buffer.from([255, 216, 255]));
    const png = mimeType === 'image/png' && body.subarray(0, 8).equals(Buffer.from([137,80,78,71,13,10,26,10]));
    if (!jpeg && !png) throw new HttpError(400, 'Choose a JPEG or PNG profile photo.');
    if (!await prisma.candidate.findUnique({ where: { id: candidateId }, select: { id: true } }))
      throw new HttpError(404, 'Applicant not found.');
  }
  const storageKey = randomUUID();
  await mkdir(dir, { recursive: true });
  await writeFile(path.join(dir, storageKey), body);
  const file = await prisma.storedFile.create({ data: {
    storageKey,
    originalFileName,
    mimeType,
    fileSize: BigInt(body.length),
    checksum: createHash('sha256').update(body).digest('hex'),
    uploadedById: req.auth!.user.id,
  } });
  if (candidateId !== null) await prisma.$transaction(async tx => {
    await tx.$queryRaw`SELECT id FROM candidate WHERE id = ${candidateId} FOR UPDATE`;
    const where = { candidateId, documentType: 'PROFILE_PHOTO' };
    const last = await tx.candidateDocument.aggregate({ where, _max: { versionNumber: true } });
    await tx.candidateDocument.updateMany({ where: { ...where, isCurrent: true }, data: { isCurrent: false } });
    await tx.candidateDocument.create({ data: {
      ...where, storedFileId: file.id, isCurrent: true, versionNumber: (last._max.versionNumber ?? 0) + 1,
    } });
  });
  res.status(201).json({ data: serialize({ id: file.id, originalFileName: file.originalFileName, mimeType: file.mimeType, fileSize: file.fileSize }) });
}));

async function linked(fileId: number, role: string) {
  if (role === 'CEO') return true;
  const [passport, candidateDocument, applicationDocument, payment] = await Promise.all([
    prisma.candidatePassport.findFirst({ where: { storedFileId: fileId }, select: { id: true } }),
    prisma.candidateDocument.findFirst({ where: { storedFileId: fileId }, select: { id: true } }),
    prisma.applicationDocument.findFirst({ where: { storedFileId: fileId }, select: { id: true } }),
    prisma.candidatePayment.findFirst({ where: { receiptFileId: fileId }, select: { id: true } }),
  ]);
  // Expense and refund receipts stay CEO-only, like the records they belong to.
  return Boolean(passport || candidateDocument || applicationDocument || payment);
}

filesRouter.get('/:id', h(async (req, res) => {
  const file = await prisma.storedFile.findUnique({ where: { id: idOf(req.params.id) } });
  if (!file) throw new HttpError(404, 'File not found.');
  if (!(await linked(file.id, req.auth!.user.role))) throw new HttpError(403, 'You cannot access this file.');
  res.download(path.join(dir, file.storageKey), file.originalFileName);
}));
