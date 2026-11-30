import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  console.log('--- Seeding Membership Plans, Memberships, Payments, Attendance & Logs ---');

  const gym = await prisma.gym.findFirst({ where: { status: 'active' } });
  if (!gym) throw new Error('No active gym found');

  const staffUser = await prisma.user.findFirst({ where: { gymId: gym.id } });

  // 1. Create or ensure standard Membership Plans
  const planData = [
    {
      name: 'Monthly General Fitness',
      description: 'Access to general gym floor and cardio equipment for 30 days',
      durationValue: 1,
      durationUnit: 'months',
      price: 1500,
    },
    {
      name: 'Quarterly Strength & Cardio',
      description: 'Full access for 3 months including locker and free initial fitness assessment',
      durationValue: 3,
      durationUnit: 'months',
      price: 4000,
    },
    {
      name: 'Half-Yearly Elite Gym & Spa',
      description: '6 months full access, steam & sauna access, 2 guest passes per month',
      durationValue: 6,
      durationUnit: 'months',
      price: 7500,
    },
    {
      name: 'Annual VIP All-Access',
      description: '12 months unlimited gym, spa, group fitness classes, and nutritional consultation',
      durationValue: 12,
      durationUnit: 'months',
      price: 13500,
    },
  ];

  const plans = [];
  for (const p of planData) {
    let plan = await prisma.membershipPlan.findFirst({
      where: { gymId: gym.id, name: p.name },
    });
    if (!plan) {
      plan = await prisma.membershipPlan.create({
        data: {
          gymId: gym.id,
          name: p.name,
          description: p.description,
          durationValue: p.durationValue,
          durationUnit: p.durationUnit,
          price: p.price,
          status: 'active',
        },
      });
    }
    plans.push(plan);
  }
  console.log(`Seeded ${plans.length} membership plans.`);

  // 2. Fetch all members in this gym
  const members = await prisma.member.findMany({
    where: { gymId: gym.id },
  });

  const bloodGroups = ['O+', 'B+', 'A+', 'AB+', 'O-', 'A+'];
  const fitnessGoals = [
    'Muscle Hypertrophy & Strength',
    'Fat Loss & Body Recomposition',
    'Cardiovascular Endurance',
    'General Health & Mobility',
    'Athletic Conditioning',
  ];
  const experiences = ['Beginner (0-6 months)', 'Intermediate (1-3 years)', 'Advanced (3+ years)'];
  const tagList = [
    ['VIP Member', 'Morning Batch', 'Personal Training'],
    ['Evening Batch', 'Cardio Regular'],
    ['Weekend Warrior', 'Spa Access'],
    ['Diet Plan', 'High Value Client'],
  ];

  let receiptSeq = 1001;
  let memSeq = 101;

  for (let i = 0; i < members.length; i++) {
    const member = members[i];
    const bg = bloodGroups[i % bloodGroups.length];
    const goal = fitnessGoals[i % fitnessGoals.length];
    const exp = experiences[i % experiences.length];
    const memberTags = tagList[i % tagList.length];

    // Update enriched member profile
    await prisma.member.update({
      where: { id: member.id },
      data: {
        bloodGroup: bg,
        height: `${165 + (i % 25)} cm`,
        weight: `${60 + (i % 35)} kg`,
        fitnessGoal: goal,
        medicalConditions: i % 4 === 0 ? 'Mild asthma (inhaler on hand)' : 'None reported',
        injuries: i % 3 === 0 ? 'Past knee strain (healed, cleared by physio)' : 'None',
        allergies: i % 5 === 0 ? 'Peanuts & dairy sensitivity' : 'None',
        fitnessExperience: exp,
        referredBy: i % 2 === 0 ? 'Sambhav Jain' : 'Walk-in / Billboard',
        emergencyContactName: member.emergencyContactName || 'Rajesh Sharma',
        emergencyContactRelation: member.emergencyContactRelation || 'Parent / Spouse',
        emergencyContactPhone: member.emergencyContactPhone || '9876543210',
        tags: memberTags,
        address: member.address || 'Flat 402, Royal Residency, MG Road',
        pincode: member.pincode || '452001',
      },
    });

    // Check if member already has memberships
    const existingMems = await prisma.memberMembership.count({
      where: { memberId: member.id },
    });

    if (existingMems === 0) {
      // 1. Expired historical membership (last year)
      const pastPlan = plans[i % 2]; // Monthly or Quarterly
      const pastStart = new Date();
      pastStart.setMonth(pastStart.getMonth() - 5);
      const pastEnd = new Date(pastStart);
      pastEnd.setMonth(pastEnd.getMonth() + pastPlan.durationValue);

      const pastMem = await prisma.memberMembership.create({
        data: {
          gymId: gym.id,
          memberId: member.id,
          planId: pastPlan.id,
          membershipCode: `MEMB-${pastStart.getFullYear()}-${memSeq++}`,
          startDate: pastStart,
          endDate: pastEnd,
          planNameSnapshot: pastPlan.name,
          planPriceSnapshot: pastPlan.price,
          finalAmount: pastPlan.price,
          discountAmount: 0,
          status: 'expired',
          assignedById: staffUser?.id || null,
        },
      });

      // Payment for past membership
      await prisma.payment.create({
        data: {
          gymId: gym.id,
          memberId: member.id,
          membershipId: pastMem.id,
          receiptNumber: `REC-${receiptSeq++}`,
          amount: pastPlan.price,
          paymentMethod: 'upi',
          transactionReference: `UPI-TXN-${receiptSeq}091`,
          status: 'successful',
          receivedAt: pastStart,
          recordedById: staffUser?.id || null,
          notes: 'Full payment received at subscription creation',
        },
      });

      // 2. Active current membership
      const currentPlan = plans[(i + 1) % plans.length];
      const curStart = new Date();
      curStart.setDate(curStart.getDate() - 15);
      const curEnd = new Date(curStart);
      curEnd.setMonth(curEnd.getMonth() + currentPlan.durationValue);

      const discount = i % 2 === 0 ? 500 : 0;
      const finalAmt = Number(currentPlan.price) - discount;

      const currentMem = await prisma.memberMembership.create({
        data: {
          gymId: gym.id,
          memberId: member.id,
          planId: currentPlan.id,
          membershipCode: `MEMB-${curStart.getFullYear()}-${memSeq++}`,
          startDate: curStart,
          endDate: curEnd,
          planNameSnapshot: currentPlan.name,
          planPriceSnapshot: currentPlan.price,
          finalAmount: finalAmt,
          discountAmount: discount,
          status: 'active',
          assignedById: staffUser?.id || null,
        },
      });

      // Payments for current membership (partial or full)
      const isPartial = i % 3 === 0;
      const paidAmt = isPartial ? Math.round(finalAmt / 2) : finalAmt;

      await prisma.payment.create({
        data: {
          gymId: gym.id,
          memberId: member.id,
          membershipId: currentMem.id,
          receiptNumber: `REC-${receiptSeq++}`,
          amount: paidAmt,
          paymentMethod: i % 2 === 0 ? 'upi' : 'card',
          transactionReference: `TXN-${receiptSeq}9843`,
          status: 'successful',
          receivedAt: curStart,
          recordedById: staffUser?.id || null,
          notes: isPartial ? 'First installment paid. Balance due.' : 'Full payment cleared.',
        },
      });

      // 3. Attendance records (past 14 days)
      for (let dayOffset = 1; dayOffset <= 12; dayOffset += (i % 2 === 0 ? 1 : 2)) {
        const checkIn = new Date();
        checkIn.setDate(checkIn.getDate() - dayOffset);
        checkIn.setHours(7 + (i % 3), 15 + (dayOffset * 3) % 40, 0, 0);

        const checkOut = new Date(checkIn);
        checkOut.setMinutes(checkOut.getMinutes() + 65 + (i % 30));

        await prisma.attendance.create({
          data: {
            gymId: gym.id,
            memberId: member.id,
            checkInAt: checkIn,
            checkOutAt: checkOut,
            method: dayOffset % 2 === 0 ? 'qr' : 'manual',
            status: 'present',
            markedById: staffUser?.id || null,
            notes: 'Session completed normally',
          },
        });
      }

      // 4. Audit Log timeline
      await prisma.auditLog.createMany({
        data: [
          {
            gymId: gym.id,
            userId: staffUser?.id || null,
            action: 'member_registered',
            entityType: 'member',
            entityId: member.id,
            newValues: { memberCode: member.memberCode, fullName: member.fullName },
            createdAt: pastStart,
          },
          {
            gymId: gym.id,
            userId: staffUser?.id || null,
            action: 'membership_assigned',
            entityType: 'member_membership',
            entityId: pastMem.id,
            newValues: { plan: pastPlan.name, status: 'active' },
            createdAt: pastStart,
          },
          {
            gymId: gym.id,
            userId: staffUser?.id || null,
            action: 'membership_renewed',
            entityType: 'member_membership',
            entityId: currentMem.id,
            newValues: { plan: currentPlan.name, status: 'active' },
            createdAt: curStart,
          },
          {
            gymId: gym.id,
            userId: staffUser?.id || null,
            action: 'payment_recorded',
            entityType: 'payment',
            entityId: member.id,
            newValues: { amount: paidAmt, method: 'upi' },
            createdAt: curStart,
          },
        ],
      });
    }
  }

  console.log('--- Successfully seeded enriched profiles, memberships, payments, attendance & audit logs ---');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
