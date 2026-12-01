import type { Role } from '@prisma/client';

export const ROLES: { code: Role; name: string }[] = [
  { code: 'CEO', name: 'CEO' },
  { code: 'STAFF', name: 'Staff' },
];

export const roleCodes = ROLES.map((role) => role.code);
