import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  console.log('--- Seeding Sample Members matching ERP image reference ---');

  const gym = await prisma.gym.findFirst({
    where: { status: 'active' },
  });

  if (!gym) {
    throw new Error('No active gym found! Please run core seed first.');
  }

  const sampleMembers = [
    {
      memberCode: 'MEM-26-27-0050',
      firstName: 'Sambhav',
      lastName: 'Jain',
      phone: '1486548965',
      alternatePhone: '1478963587',
      email: 'sambhav.jain@example.com',
      gender: 'male',
      city: 'Indore',
      state: 'Madhya Pradesh',
      occupation: 'Software Engineer',
      source: 'Walk-in',
      status: 'active',
      createdAt: new Date('2026-11-20T10:30:00Z'),
    },
    {
      memberCode: 'MEM-26-27-0049',
      firstName: 'Rahul',
      lastName: 'Sharma',
      phone: '9862799319',
      alternatePhone: '',
      email: 'rahul.agartala@example.com',
      gender: 'male',
      city: 'Agartala',
      state: 'Tripura',
      occupation: 'Bank Manager',
      source: 'Google',
      status: 'active',
      createdAt: new Date('2026-11-20T09:15:00Z'),
    },
    {
      memberCode: 'MEM-26-27-0044',
      firstName: 'Riya',
      lastName: 'Sendhwa',
      phone: '6803465845',
      alternatePhone: '7656802345',
      email: 'riya.sendhwa@example.com',
      gender: 'female',
      city: 'Sendhwa',
      state: 'Madhya Pradesh',
      occupation: 'Architect',
      source: 'Instagram',
      status: 'inactive',
      createdAt: new Date('2026-10-05T14:20:00Z'),
    },
    {
      memberCode: 'MEM-26-27-0043',
      firstName: 'Riya',
      lastName: 'Patel',
      phone: '6803465846',
      alternatePhone: '7656802346',
      email: 'riya.patel@example.com',
      gender: 'female',
      city: 'Sendhwa',
      state: 'Madhya Pradesh',
      occupation: 'Doctor',
      source: 'Friend Referral',
      status: 'active',
      createdAt: new Date('2026-10-05T11:00:00Z'),
    },
    {
      memberCode: 'MEM-26-27-0042',
      firstName: 'Amit',
      lastName: 'Verma',
      phone: '6803465847',
      alternatePhone: '7656802347',
      email: 'amit.verma@example.com',
      gender: 'male',
      city: 'Sendhwa',
      state: 'Madhya Pradesh',
      occupation: 'Business Owner',
      source: 'Walk-in',
      status: 'active',
      createdAt: new Date('2026-10-05T16:45:00Z'),
    },
    {
      memberCode: 'MEM-26-27-0041',
      firstName: 'Pooja',
      lastName: 'Kulkarni',
      phone: '6803465848',
      alternatePhone: '7656802348',
      email: 'pooja.k@example.com',
      gender: 'female',
      city: 'Sendhwa',
      state: 'Madhya Pradesh',
      occupation: 'Consultant',
      source: 'Flyer',
      status: 'inactive',
      createdAt: new Date('2026-10-06T12:30:00Z'),
    },
    {
      memberCode: 'MEM-26-27-0031',
      firstName: 'Achint',
      lastName: 'Jain',
      phone: '9826012345',
      alternatePhone: '9826054321',
      email: 'achint.jain@example.com',
      gender: 'male',
      city: 'Indore',
      state: 'Madhya Pradesh',
      occupation: 'Product Designer',
      source: 'Instagram',
      status: 'active',
      createdAt: new Date('2026-09-10T08:00:00Z'),
    },
    {
      memberCode: 'MEM-26-27-0030',
      firstName: 'Achint',
      lastName: 'Saxena',
      phone: '9826012346',
      alternatePhone: '',
      email: 'achint.saxena@example.com',
      gender: 'male',
      city: 'Bhopal',
      state: 'Madhya Pradesh',
      occupation: 'Fitness Enthusiast',
      source: 'Walk-in',
      status: 'inactive',
      createdAt: new Date('2026-09-10T11:30:00Z'),
    },
    {
      memberCode: 'MEM-26-27-0025',
      firstName: 'Vikram',
      lastName: 'Malhotra',
      phone: '9820044556',
      alternatePhone: '9820011223',
      email: 'vikram.m@example.com',
      gender: 'male',
      city: 'Mumbai',
      state: 'Maharashtra',
      occupation: 'Corporate Director',
      source: 'Corporate Tie-up',
      status: 'active',
      createdAt: new Date('2026-08-15T09:00:00Z'),
    },
    {
      memberCode: 'MEM-26-27-0020',
      firstName: 'Priya',
      lastName: 'Singh',
      phone: '9893011223',
      alternatePhone: '',
      email: 'priya.singh@example.com',
      gender: 'female',
      city: 'Bhopal',
      state: 'Madhya Pradesh',
      occupation: 'Professor',
      source: 'Google',
      status: 'active',
      createdAt: new Date('2026-08-01T15:20:00Z'),
    },
    {
      memberCode: 'MEM-26-27-0015',
      firstName: 'Neha',
      lastName: 'Gupta',
      phone: '9811122334',
      alternatePhone: '9811199887',
      email: 'neha.gupta@example.com',
      gender: 'female',
      city: 'Delhi',
      state: 'Delhi',
      occupation: 'HR Specialist',
      source: 'Instagram',
      status: 'active',
      createdAt: new Date('2026-07-20T10:10:00Z'),
    },
    {
      memberCode: 'MEM-26-27-0010',
      firstName: 'Karan',
      lastName: 'Mehta',
      phone: '9850066778',
      alternatePhone: '',
      email: 'karan.mehta@example.com',
      gender: 'male',
      city: 'Pune',
      state: 'Maharashtra',
      occupation: 'Civil Engineer',
      source: 'Friend Referral',
      status: 'active',
      createdAt: new Date('2026-07-05T18:00:00Z'),
    },
  ];

  for (const m of sampleMembers) {
    const existing = await prisma.member.findFirst({
      where: { gymId: gym.id, phone: m.phone },
    });

    if (!existing) {
      await prisma.member.create({
        data: {
          gymId: gym.id,
          memberCode: m.memberCode,
          firstName: m.firstName,
          lastName: m.lastName,
          fullName: `${m.firstName} ${m.lastName}`.trim(),
          phone: m.phone,
          alternatePhone: m.alternatePhone || null,
          email: m.email,
          gender: m.gender,
          city: m.city,
          state: m.state,
          occupation: m.occupation,
          source: m.source,
          status: m.status,
          createdAt: m.createdAt,
        },
      });
      console.log(`✓ Seeded member: ${m.firstName} ${m.lastName} (${m.memberCode})`);
    } else {
      console.log(`- Member already exists: ${m.firstName} ${m.lastName}`);
    }
  }

  const count = await prisma.member.count({ where: { gymId: gym.id } });
  console.log(`\nDone! Total members in ${gym.name}: ${count}`);
}

main()
  .catch((e) => {
    console.error('Member seed error:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
