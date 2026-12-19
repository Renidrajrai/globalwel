import type { Prisma, PrismaClient } from '@prisma/client';

/** Application statuses that still count as open work (GW-REV-018). Candidate status is a different field. */
export const OPEN_APPLICATION_STATUSES = ['ACTIVE', 'ON_HOLD', 'STOPPED_PENDING_SETTLEMENT'] as const;
export const CLOSED_APPLICATION_STATUSES = ['CLOSED_SUCCESSFULLY', 'CLOSED_UNSUCCESSFULLY'] as const;

export const isOpenApplicationStatus = (status: string) =>
  (OPEN_APPLICATION_STATUSES as readonly string[]).includes(status);

export type OpenPostingApplication = { id: number; applicationCode: string; status: string };
export type OpenPosting = { jobPostingId: number; applications: OpenPostingApplication[] };

type Db = Prisma.TransactionClient | PrismaClient;

/**
 * Postings already covered by one of the candidate's open applications, either as a job choice
 * or as the final job. Every matching application is listed, so historical duplicates stay discoverable.
 */
export async function openPostingsForCandidate(db: Db, candidateId: number, onlyPostingIds?: number[]): Promise<OpenPosting[]> {
  const postingFilter = onlyPostingIds ? { in: onlyPostingIds } : undefined;
  const applications = await db.application.findMany({
    where: {
      candidateId,
      status: { in: [...OPEN_APPLICATION_STATUSES] },
      closedAt: null,
      ...(postingFilter ? { OR: [
        { selectedJobPostingId: postingFilter },
        { preferences: { some: { jobPostingId: postingFilter } } },
      ] } : {}),
    },
    select: {
      id: true, applicationCode: true, status: true, selectedJobPostingId: true,
      preferences: { select: { jobPostingId: true } },
    },
    orderBy: { id: 'asc' },
  });
  const byPosting = new Map<number, OpenPostingApplication[]>();
  for (const application of applications) {
    const ids = new Set(application.preferences.map((item) => item.jobPostingId));
    if (application.selectedJobPostingId) ids.add(application.selectedJobPostingId);
    for (const jobPostingId of ids) {
      if (onlyPostingIds && !onlyPostingIds.includes(jobPostingId)) continue;
      const list = byPosting.get(jobPostingId) ?? [];
      list.push({ id: application.id, applicationCode: application.applicationCode, status: application.status });
      byPosting.set(jobPostingId, list);
    }
  }
  return [...byPosting.entries()]
    .sort(([a], [b]) => a - b)
    .map(([jobPostingId, list]) => ({ jobPostingId, applications: list }));
}
