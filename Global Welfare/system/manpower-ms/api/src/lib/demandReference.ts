import { randomBytes } from 'crypto';

export const formatDemandReference = (year: number, suffix: string) => `DMD-${year}-${suffix.toUpperCase()}`;

export const nextDemandReference = () =>
  formatDemandReference(new Date().getFullYear(), randomBytes(5).toString('hex').slice(0, 8));
