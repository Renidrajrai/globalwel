import { Prisma } from '@prisma/client';
import { HttpError } from './http';
import { todayKathmandu, toDateOnly } from './dates';

export function availablePostingWhere(): Prisma.JobPostingWhereInput {
  const today = toDateOnly(todayKathmandu());
  return {
    status: 'ACTIVE',
    vacancies: { gt: 0 },
    jobTitle: { active: true },
    demand: {
      status: 'ACTIVE',
      OR: [{ expiresAt: null }, { expiresAt: { gte: today } }],
      link: { status: 'ACTIVE' },
    },
  };
}

export function currentPriceWhere(): Prisma.JobPriceVersionWhereInput {
  const today = toDateOnly(todayKathmandu());
  return {
    effectiveFrom: { lte: today },
    OR: [{ effectiveTo: null }, { effectiveTo: { gte: today } }],
  };
}

export const sumComponents = (components: { amount: Prisma.Decimal }[]) =>
  components.reduce((total, component) => total.plus(component.amount), new Prisma.Decimal(0));

export async function resolvePostingPrice(tx: Prisma.TransactionClient, postingId: number) {
  const posting = await tx.jobPosting.findFirst({
    where: { id: postingId, ...availablePostingWhere() },
    include: { demand: { include: { link: true } }, jobTitle: true },
  });
  if (!posting) throw new HttpError(400, 'This job posting is not open for applications.', { postingId: 'Not available.' });

  const selected = await tx.application.count({ where: { selectedJobPostingId: postingId } });
  if (selected >= posting.vacancies) throw new HttpError(409, 'This job posting has no vacancies remaining.', { postingId: 'Full.' });

  const price = await tx.jobPriceVersion.findFirst({
    where: { jobPostingId: postingId, ...currentPriceWhere() },
    orderBy: { effectiveFrom: 'desc' },
    include: { components: true },
  });
  if (!price) throw new HttpError(400, 'No effective price is available for this job posting.', { postingId: 'Price not available.' });

  const componentsTotal = sumComponents(price.components);
  if (!price.components.length) throw new HttpError(400, 'The effective price has no components.');
  if (!price.standardAmount.eq(componentsTotal)) {
    throw new HttpError(400, 'Price setup error: components do not add up to the standard amount.');
  }
  return { posting, price, currency: price.currency, total: price.standardAmount, components: price.components };
}
