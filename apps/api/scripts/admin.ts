/**
 * Outil de secours du compte administrateur, à lancer sur le serveur.
 * Il n'existe volontairement aucune route web pour ces actions.
 *
 *   npm run admin -- reset-2fa <email>         téléphone perdu : nouvel enrôlement
 *   npm run admin -- reset-password <email>    nouveau mot de passe aléatoire
 *   npm run admin -- set-email <ancien> <nouveau>
 *   npm run admin -- unlock <email>            débloque après trop d'échecs
 *
 * Chaque action ferme toutes les sessions ouvertes et est inscrite au journal.
 */
import { randomBytes } from 'node:crypto';
import argon2 from 'argon2';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../src/generated/prisma/client.js';

const USAGE = `Usage :
  npm run admin -- reset-2fa <email>
  npm run admin -- reset-password <email>
  npm run admin -- set-email <ancien-email> <nouvel-email>
  npm run admin -- unlock <email>`;

const databaseUrl = process.env.DATABASE_URL;
if (!databaseUrl) {
  console.error(
    'DATABASE_URL manquante : lancez la commande depuis la racine du dépôt avec le .env.',
  );
  process.exit(1);
}
const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: databaseUrl }),
});

const normalize = (email: string) => email.trim().toLowerCase();

async function findAdmin(email: string | undefined) {
  if (!email) throw new Error(USAGE);
  const admin = await prisma.admin.findUnique({
    where: { email: normalize(email) },
  });
  if (!admin) throw new Error(`Aucun administrateur avec l'e-mail ${email}.`);
  return admin;
}

async function closeSessions(adminId: string) {
  const { count } = await prisma.session.updateMany({
    where: { adminId, revokedAt: null },
    data: { revokedAt: new Date() },
  });
  return count;
}

async function audit(adminId: string, action: string, details?: object) {
  await prisma.auditLog.create({
    data: { adminId, action, details: { source: 'cli', ...details } },
  });
}

async function main(command: string | undefined, args: string[]) {
  switch (command) {
    case 'reset-2fa': {
      const admin = await findAdmin(args[0]);
      await prisma.admin.update({
        where: { id: admin.id },
        data: { totpEnabled: false, totpSecret: null, totpLastUsedStep: null },
      });
      const closed = await closeSessions(admin.id);
      await audit(admin.id, 'admin.totp.reset', { closed });
      console.log(
        `2FA réinitialisée pour ${admin.email}. ${closed} session(s) fermée(s).`,
      );
      console.log('À la prochaine connexion, un nouveau QR code sera proposé.');
      return;
    }
    case 'reset-password': {
      const admin = await findAdmin(args[0]);
      const password = randomBytes(15).toString('base64url');
      await prisma.admin.update({
        where: { id: admin.id },
        data: {
          passwordHash: await argon2.hash(password, { type: argon2.argon2id }),
          passwordChangedAt: new Date(),
          failedLoginCount: 0,
          lockedUntil: null,
        },
      });
      const closed = await closeSessions(admin.id);
      await audit(admin.id, 'admin.password.reset', { closed });
      console.log(
        `Nouveau mot de passe de ${admin.email} (affiché une seule fois) :\n\n  ${password}\n`,
      );
      console.log('Changez-le depuis le back office après connexion.');
      return;
    }
    case 'set-email': {
      const admin = await findAdmin(args[0]);
      const next = args[1] && normalize(args[1]);
      if (!next || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(next))
        throw new Error(USAGE);
      await prisma.admin.update({
        where: { id: admin.id },
        data: { email: next },
      });
      const closed = await closeSessions(admin.id);
      await audit(admin.id, 'admin.email.changed', {
        from: admin.email,
        to: next,
        closed,
      });
      console.log(
        `E-mail changé : ${admin.email} → ${next}. ${closed} session(s) fermée(s).`,
      );
      return;
    }
    case 'unlock': {
      const admin = await findAdmin(args[0]);
      await prisma.admin.update({
        where: { id: admin.id },
        data: { failedLoginCount: 0, lockedUntil: null },
      });
      await audit(admin.id, 'admin.unlocked');
      console.log(`Compte ${admin.email} débloqué.`);
      return;
    }
    default:
      throw new Error(USAGE);
  }
}

try {
  await main(process.argv[2], process.argv.slice(3));
} catch (error) {
  console.error((error as Error).message);
  process.exitCode = 1;
} finally {
  await prisma.$disconnect();
}
