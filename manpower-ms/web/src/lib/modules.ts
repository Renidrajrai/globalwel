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
  { key: 'intake', title: 'Register applicant', description: 'Register a person or start an application.', icon: Users, anyOf: ['CEO', 'STAFF'], path: '/intake' },
  { key: 'candidates', title: 'Applicants', description: 'Register applicants and manage passport records.', icon: Users, anyOf: ['CEO', 'STAFF'], path: '/candidates' },
  { key: 'applications', title: 'Applications', description: 'See each applicant’s progress.', icon: FileText, anyOf: ['CEO', 'STAFF'], path: '/applications' },
  { key: 'interviews', title: 'Interviews', description: 'Schedule interviews and record applicant results.', icon: CalendarCheck, anyOf: ['CEO', 'STAFF'], path: '/interviews' },
  { key: 'demands', title: 'Job orders', description: 'Manage job orders, jobs, and prices.', icon: Wallet, anyOf: ['CEO', 'STAFF'], path: '/demands' },
  { key: 'job-titles', title: 'Job titles', description: 'Add or change job titles.', icon: FileText, anyOf: ['CEO', 'STAFF'], path: '/job-titles' },
  { key: 'companies', title: 'Companies', description: 'Find and update company records.', icon: UsersThree, anyOf: ['CEO', 'STAFF'], path: '/companies' },
  { key: 'agencies', title: 'Agencies', description: 'Manage foreign agencies and agency-company links.', icon: UsersThree, anyOf: ['CEO', 'STAFF'], path: '/agencies' },
  { key: 'finance', title: 'Finance', description: 'Record payments, costs and refunds.', icon: Wallet, anyOf: ['CEO', 'STAFF'], path: '/finance' },
  { key: 'users', title: 'Users', description: 'Manage CEO and staff accounts.', icon: UsersThree, anyOf: ['CEO'], path: '/users' },
  { key: 'audit', title: 'Activity record', description: 'Review recorded system activity.', icon: ShieldCheck, anyOf: ['CEO'], path: '/audit' },
];
