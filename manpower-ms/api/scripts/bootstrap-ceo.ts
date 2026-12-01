import 'dotenv/config';
import { Role } from '@prisma/client';
import { prisma } from '../src/db';
import { hashPassword } from '../src/lib/password';

function maskEmail(email: string) {
  return `${email.slice(0, 1)}***${email.slice(email.indexOf('@'))}`;
}

async function main() {
  const email = process.env.CEO_EMAIL?.trim().toLowerCase();
  const name = process.env.CEO_NAME?.trim();
  const password = process.env.CEO_PASSWORD;

  if (!email || !name || !password)
    throw new Error('Set CEO_EMAIL, CEO_NAME and CEO_PASSWORD before bootstrapping.');
  if (!/^\S+@\S+\.\S+$/.test(email))
    throw new Error('CEO_EMAIL must be a valid email address.');
  if (name.length < 2)
    throw new Error('CEO_NAME must be at least 2 characters.');
  if (password.length < 8)
    throw new Error('CEO_PASSWORD must be at least 8 characters.');

  const passwordHash = await hashPassword(password);
  const result = await prisma.$transaction(async (tx) => {
    const ceos = await tx.user.findMany({
      where: { role: Role.CEO },
      select: { id: true },
      orderBy: { id: 'asc' },
    });
    if (ceos.length > 1)
      throw new Error('More than one CEO exists; no credentials were changed.');

    const data = { email, fullName: name, passwordHash, role: Role.CEO, status: 'ACTIVE' as const };
    const select = { id: true, email: true, fullName: true, role: true, status: true };
    const existing = ceos[0];
    const user = existing
      ? await tx.user.update({ where: { id: existing.id }, data, select })
      : await tx.user.create({ data, select });
    return { action: existing ? 'updated' : 'created', user };
  });

  console.log(JSON.stringify({
    action: result.action,
    id: result.user.id,
    email: maskEmail(result.user.email),
    fullName: result.user.fullName,
    role: result.user.role,
    status: result.user.status,
  }, null, 2));
}

main()
  .catch((error) => {
    console.error(error instanceof Error ? error.message : 'CEO bootstrap failed.');
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
