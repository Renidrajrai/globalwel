import type { Prisma } from '@prisma/client';
export function applicationSearch(q:string): Prisma.ApplicationWhereInput[] {
  const contains = (value: string) => ({ contains: value, mode: 'insensitive' as const });
  return [
    { applicationCode: contains(q) },
    { candidate: {phone: contains(q)} },
    { candidate: { AND: q.split(' ').slice(0, 5).map((term) => ({ OR: [{ firstName: contains(term) }, { lastName: contains(term) }] })) } },
    { selectedJobPosting: { demand: { link: { agency: { name: contains(q) } } } } },
    { selectedJobPosting: { demand: { link: { company: { name: contains(q) } } } } },
    { preferences: { some: { jobPosting: { demand: { link: { agency: { name: contains(q) } } } } } } },
    { preferences: { some: { jobPosting: { demand: { link: { company: { name: contains(q) } } } } } } },
  ];
}
