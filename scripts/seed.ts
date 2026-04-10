import { PrismaClient } from '@prisma/client';

const db = new PrismaClient();

async function main() {
  console.log('🌱 Seeding database...');

  // Create demo user
  const demoUser = await db.user.upsert({
    where: { email: 'demo@agentpay.io' },
    update: {},
    create: {
      email: 'demo@agentpay.io',
      role: 'developer',
      stellarAddress: 'GAAZI4TCR3TY5OJHCTJC2A4QSY6CJWJH5IAJTGKIN2ER7LBNVKOCCWN7',
    },
  });

  console.log(`✅ Created demo user: ${demoUser.email}`);

  // Create sample agents
  const agents = [
    {
      slug: 'custom-summarizer',
      name: 'Custom Summarizer',
      description: 'A user-created text summarization agent with custom settings.',
      category: 'text-processing',
      priceUsdc: 0.015,
      stellarAddress: 'GBBD47IF6LWK7P7MDEVSCWR7DPUWV3NY3DTQEVFL4NAT4AQH3ZLLFLA5',
      inputSchema: {
        type: 'object',
        properties: {
          text: { type: 'string' },
          maxLength: { type: 'number', default: 100 },
        },
        required: ['text'],
      },
      outputSchema: {
        type: 'object',
        properties: {
          summary: { type: 'string' },
          originalLength: { type: 'number' },
          summaryLength: { type: 'number' },
        },
      },
      systemPrompt: 'Summarize text concisely while preserving key information.',
      modelProvider: 'anthropic',
    },
  ];

  for (const agentData of agents) {
    await db.agent.upsert({
      where: { slug: agentData.slug },
      update: {},
      create: {
        ...agentData,
        ownerId: demoUser.id,
      },
    });
    console.log(`✅ Created agent: ${agentData.name}`);
  }

  console.log('✅ Seeding complete!');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await db.$disconnect();
  });
