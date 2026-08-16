import { hash } from 'bcryptjs';
import { PrismaClient } from '@prisma/client';

const db = new PrismaClient();

async function main() {
  const demoPassword = process.env.DEMO_PASSWORD;
  if (!demoPassword) throw new Error('Set DEMO_PASSWORD before running the optional local seed.');
  const passwordHash = await hash(demoPassword, 12);
  const [kaneisha, maya, dev] = await Promise.all([
    db.user.upsert({ where: { email: 'kaneisha@relay.demo' }, update: {}, create: { email: 'kaneisha@relay.demo', username: 'kaneisha', displayName: 'Kaneisha', passwordHash } }),
    db.user.upsert({ where: { email: 'maya@relay.demo' }, update: {}, create: { email: 'maya@relay.demo', username: 'maya', displayName: 'Maya Chen', passwordHash } }),
    db.user.upsert({ where: { email: 'dev@relay.demo' }, update: {}, create: { email: 'dev@relay.demo', username: 'dev', displayName: 'Dev Patel', passwordHash } })
  ]);
  const workspace = await db.workspace.upsert({
    where: { slug: 'relay-studio' },
    update: {},
    create: {
      name: 'Relay Studio', slug: 'relay-studio',
      memberships: { create: [{ userId: kaneisha.id, role: 'OWNER' }, { userId: maya.id }, { userId: dev.id }] },
      channels: { create: [
        { name: 'general', description: 'Team announcements and conversation' },
        { name: 'product', description: 'Product decisions, research and releases' },
        { name: 'engineering', description: 'Architecture, incidents and code review' }
      ] }
    },
    include: { channels: true }
  });
  const general = workspace.channels.find((channel) => channel.name === 'general');
  if (general && await db.message.count({ where: { channelId: general.id } }) === 0) {
    await db.message.createMany({ data: [
      { authorId: kaneisha.id, channelId: general.id, text: 'Welcome to Relay Studio — the production collaboration demo.' },
      { authorId: maya.id, channelId: general.id, text: 'The new workspace and channels look great. Ready for launch! 🚀' }
    ] });
  }
  console.info('Seeded local demo users. The password came from DEMO_PASSWORD and was not logged.');
}

main().finally(() => db.$disconnect());
