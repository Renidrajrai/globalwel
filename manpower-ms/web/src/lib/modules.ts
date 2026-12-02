import {
  CalendarCheck, FileText, ShieldCheck, Users, UsersThree, Wallet,
} from '@phosphor-icons/react';
import type { Icon } from '@phosphor-icons/react';
import type { Role } from '../lib/api';

export const APP_NAME = import.meta.env.VITE_APP_NAME ?? 'Global Welfare HR Solution';

export const ROLE_LABELS: Record<Role, string> = {
  CEO: 'CEO',
  STAFF: 'Staff',
};

export type ModuleDef = {
  key: string;
  title: string;
  description: string;
  icon: Icon;
  anyOf: Role[];
  path?: string;
};

export const MODULES: ModuleDef[] = [
  { key: 'agencies', title: 'Agencies', description: 'Manage overseas agencies and agency-company links.', icon: UsersThree, anyOf: ['CEO', 'STAFF'], path: '/agencies' },
  { key: 'demands', title: 'Demands', description: 'Manage demands, job postings, and price versions.', icon: Wallet, anyOf: ['CEO', 'STAFF'], path: '/demands' },
  { key: 'candidates', title: 'Applicants', description: 'Register applicants and manage passport records.', icon: Users, anyOf: ['CEO', 'STAFF'], path: '/candidates' },
  { key: 'applications', title: 'Applications', description: 'Track preferences, placement, documents, and interviews.', icon: FileText, anyOf: ['CEO', 'STAFF'], path: '/applications' },
  { key: 'interviews', title: 'Interviews', description: 'Schedule interviews and record applicant results.', icon: CalendarCheck, anyOf: ['CEO', 'STAFF'], path: '/interviews' },
  { key: 'finance', title: 'Finance', description: 'Receipts, installments, charges, expenses, settlements, and commissions.', icon: Wallet, anyOf: ['CEO', 'STAFF'], path: '/finance' },
  { key: 'users', title: 'Users', description: 'Manage CEO and staff accounts.', icon: UsersThree, anyOf: ['CEO'], path: '/users' },
  { key: 'audit', title: 'Audit log', description: 'Review recorded system activity.', icon: ShieldCheck, anyOf: ['CEO'], path: '/audit' },
];
