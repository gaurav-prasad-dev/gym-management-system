import http from 'http';
import crypto from 'crypto';
import bcrypt from 'bcrypt';
import { app } from './app';
import { prisma } from './config/database';

function assert(condition: unknown, msg: string): asserts condition {
  if (!condition) {
    throw new Error(`ASSERTION FAILED: ${msg}`);
  }
}

async function run() {
  console.log('--- Starting Payment & Billing Module End-to-End Verification ---');

  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, resolve));
  const address = server.address();
  const port = typeof address === 'object' && address ? address.port : 5002;
  const baseUrl = `http://localhost:${port}`;

  let ownerToken = '';
  let trainerToken = '';
  let gymId = '';
  let testMemberId = '';
  let testPlanId = '';
  let testTrainerUserId = '';
  const createdInvoiceIds: string[] = [];
  const createdMembershipIds: string[] = [];

  try {
    // 1. Owner Login
    const loginRes = await fetch(`${baseUrl}/api/v1/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'owner@gym.com', password: 'Admin@123' }),
    });
    const loginJson: any = await loginRes.json();
    assert(loginJson.success && loginJson.data?.tokens?.accessToken, 'Owner login failed');
    ownerToken = loginJson.data.tokens.accessToken;
    gymId = loginJson.data.user.gymId;
    console.log('✓ 1. Owner authenticated');

    // Create a temporary Trainer user to verify RBAC restrictions
    const trainerRole = await prisma.role.findFirst({ where: { gymId, slug: 'trainer' } });
    assert(trainerRole, 'Trainer role not found');
    const trainerEmail = `test.trainer.${Date.now()}@gym.com`;
    const passwordHash = await bcrypt.hash('Trainer@123', 10);
    const trainerUser = await prisma.user.create({
      data: {
        gymId,
        fullName: 'Test Trainer RBAC',
        email: trainerEmail,
        passwordHash,
        status: 'active',
        roles: { create: { roleId: trainerRole.id } },
      },
    });
    testTrainerUserId = trainerUser.id;

    const trainerLoginRes = await fetch(`${baseUrl}/api/v1/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: trainerEmail, password: 'Trainer@123' }),
    });
    const trainerLoginJson: any = await trainerLoginRes.json();
    trainerToken = trainerLoginJson.data.tokens.accessToken;

    // 2. Test Permission Restrictions (401 without token when enforced, 403 for Trainer)
    const unauthRes = await fetch(`${baseUrl}/api/v1/payments`, {
      headers: { 'x-enforce-auth': 'true' },
    });
    assert(unauthRes.status === 401, `Expected 401 unauthenticated, got ${unauthRes.status}`);

    const trainerForbiddenRes = await fetch(`${baseUrl}/api/v1/payments`, {
      headers: { Authorization: `Bearer ${trainerToken}` },
    });
    assert(trainerForbiddenRes.status === 403, `Expected 403 for trainer on payments, got ${trainerForbiddenRes.status}`);
    console.log('✓ 2. Auth & RBAC permission restrictions verified (401 & 403)');

    // 3. Create Test Member & Plan
    const testPhone = `98${Math.floor(10000000 + Math.random() * 90000000)}`;
    const memberRes = await fetch(`${baseUrl}/api/v1/members`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${ownerToken}` },
      body: JSON.stringify({ firstName: 'Billing', lastName: 'Tester', phone: testPhone }),
    });
    const memberJson: any = await memberRes.json();
    assert(memberJson.success, `Failed creating test member: ${JSON.stringify(memberJson)}`);
    testMemberId = memberJson.data.id;

    const planRes = await fetch(`${baseUrl}/api/v1/memberships/plans`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${ownerToken}` },
      body: JSON.stringify({
        name: `Billing Test Plan ${Date.now()}`,
        durationValue: 1,
        durationUnit: 'months',
        price: 3000,
      }),
    });
    const planJson: any = await planRes.json();
    assert(planJson.success, `Failed creating test plan: ${JSON.stringify(planJson)}`);
    testPlanId = planJson.data.id;
    console.log('✓ 3. Test member & plan created');

    // 4. Scenario 1: Full Payment (₹3,000 -> PAID)
    const inv1Res = await fetch(`${baseUrl}/api/v1/invoices`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${ownerToken}` },
      body: JSON.stringify({
        memberId: testMemberId,
        items: [{ planId: testPlanId, description: 'Monthly Plan', quantity: 1, unitPrice: 3000 }],
      }),
    });
    const inv1Json: any = await inv1Res.json();
    assert(inv1Json.success, 'Invoice 1 creation failed');
    const inv1Id = inv1Json.data.id;
    createdInvoiceIds.push(inv1Id);

    const payFullRes = await fetch(`${baseUrl}/api/v1/payments/collect`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${ownerToken}` },
      body: JSON.stringify({
        memberId: testMemberId,
        invoiceId: inv1Id,
        amount: 3000,
        paymentMethod: 'upi',
        transactionReference: 'UPI-FULL-001',
      }),
    });
    const payFullJson: any = await payFullRes.json();
    assert(payFullJson.success && payFullJson.data.invoices[0].status === 'PAID', 'Full payment failed');
    assert(Number(payFullJson.data.invoices[0].paidAmount) === 3000, 'Expected paidAmount = 3000');
    console.log('✓ 4. Scenario 1: Full payment (₹3,000 -> PAID) verified');

    // 5. Scenario 2: Partial Payments (1000 -> 1000 -> 1000) & Overpayment Rejection
    const inv2Res = await fetch(`${baseUrl}/api/v1/invoices`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${ownerToken}` },
      body: JSON.stringify({
        memberId: testMemberId,
        items: [{ planId: testPlanId, description: 'Partial Plan', quantity: 1, unitPrice: 3000 }],
      }),
    });
    const inv2Id = ((await inv2Res.json()) as any).data.id;
    createdInvoiceIds.push(inv2Id);

    for (let step = 1; step <= 3; step++) {
      const pRes = await fetch(`${baseUrl}/api/v1/payments/collect`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${ownerToken}` },
        body: JSON.stringify({
          memberId: testMemberId,
          invoiceId: inv2Id,
          amount: 1000,
          paymentMethod: 'cash',
          notes: `Installment ${step}`,
        }),
      });
      const pJson: any = await pRes.json();
      assert(pJson.success, `Installment ${step} failed`);
      const expectedStatus = step < 3 ? 'PARTIALLY_PAID' : 'PAID';
      assert(pJson.data.invoices[0].status === expectedStatus, `Expected ${expectedStatus}, got ${pJson.data.invoices[0].status}`);
    }

    // Attempt invalid overpayment on settled invoice
    const overpayRes = await fetch(`${baseUrl}/api/v1/payments/collect`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${ownerToken}` },
      body: JSON.stringify({
        memberId: testMemberId,
        invoiceId: inv2Id,
        amount: 500,
        paymentMethod: 'cash',
      }),
    });
    assert(overpayRes.status === 400, `Expected 400 overpayment error, got ${overpayRes.status}`);

    // Attempt negative/zero payment
    const invalidAmtRes = await fetch(`${baseUrl}/api/v1/payments/collect`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${ownerToken}` },
      body: JSON.stringify({
        memberId: testMemberId,
        invoiceId: inv2Id,
        amount: -100,
        paymentMethod: 'cash',
      }),
    });
    assert(invalidAmtRes.status === 400, 'Expected 400 on negative amount');
    console.log('✓ 5. Scenario 2: Multiple partial payments + overpayment & invalid amount rejection verified');

    // 6. Scenario 3: Split Payment (UPI ₹1,000 + Cash ₹2,000) + Idempotency Protection
    const inv3Res = await fetch(`${baseUrl}/api/v1/invoices`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${ownerToken}` },
      body: JSON.stringify({
        memberId: testMemberId,
        items: [{ planId: testPlanId, description: 'Split Plan', quantity: 1, unitPrice: 3000 }],
      }),
    });
    const inv3Id = ((await inv3Res.json()) as any).data.id;
    createdInvoiceIds.push(inv3Id);

    const idemKey = `split-${crypto.randomUUID()}`;
    const splitRes = await fetch(`${baseUrl}/api/v1/payments/collect`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${ownerToken}` },
      body: JSON.stringify({
        memberId: testMemberId,
        invoiceId: inv3Id,
        idempotencyKey: idemKey,
        payments: [
          { amount: 1000, paymentMethod: 'upi', transactionReference: 'UPI-SPLIT-1' },
          { amount: 2000, paymentMethod: 'cash' },
        ],
      }),
    });
    const splitJson: any = await splitRes.json();
    assert(splitJson.success && splitJson.data.payments.length === 2, 'Split payment must create 2 transactions');
    assert(splitJson.data.payments[0].collectionBatchId === splitJson.data.payments[1].collectionBatchId, 'Batch ID mismatch');
    assert(splitJson.data.invoices[0].status === 'PAID', 'Split payment should settle invoice to PAID');

    // Duplicate idempotent retry
    const dupPayRes = await fetch(`${baseUrl}/api/v1/payments/collect`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${ownerToken}` },
      body: JSON.stringify({
        memberId: testMemberId,
        invoiceId: inv3Id,
        idempotencyKey: idemKey,
        payments: [
          { amount: 1000, paymentMethod: 'upi' },
          { amount: 2000, paymentMethod: 'cash' },
        ],
      }),
    });
    const dupPayJson: any = await dupPayRes.json();
    assert(dupPayJson.data.isDuplicate === true, 'Expected idempotent replay flag');
    console.log('✓ 6. Scenario 3: Split payment (UPI ₹1,000 + Cash ₹2,000) & duplicate submission protection verified');

    // 7. Pending & Failed Online Payment Handling + Verification
    const inv4Res = await fetch(`${baseUrl}/api/v1/invoices`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${ownerToken}` },
      body: JSON.stringify({
        memberId: testMemberId,
        items: [{ description: 'Online Plan', quantity: 1, unitPrice: 2000 }],
      }),
    });
    const inv4Id = ((await inv4Res.json()) as any).data.id;
    createdInvoiceIds.push(inv4Id);

    const onlineInitRes = await fetch(`${baseUrl}/api/v1/payments/collect`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${ownerToken}` },
      body: JSON.stringify({
        memberId: testMemberId,
        invoiceId: inv4Id,
        amount: 2000,
        paymentMethod: 'online',
        gatewayOrderId: 'ORD-TEST-1',
      }),
    });
    const onlineInitJson: any = await onlineInitRes.json();
    assert(onlineInitJson.data.primaryPayment.status === 'pending', 'Online payment must start as pending');
    assert(Number(onlineInitJson.data.invoices[0].paidAmount) === 0, 'Pending online payment must NOT increase paidAmount');

    const failOnlineRes = await fetch(`${baseUrl}/api/v1/payments/${onlineInitJson.data.primaryPayment.id}/verify`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${ownerToken}` },
      body: JSON.stringify({ status: 'failed', notes: 'Gateway declined' }),
    });
    assert(((await failOnlineRes.json()) as any).data.status === 'failed', 'Failed online status check failed');

    // Initiate second online payment and verify it successfully
    const online2Res = await fetch(`${baseUrl}/api/v1/payments/collect`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${ownerToken}` },
      body: JSON.stringify({
        memberId: testMemberId,
        invoiceId: inv4Id,
        amount: 2000,
        paymentMethod: 'online',
        gatewayOrderId: 'ORD-TEST-2',
      }),
    });
    const online2Id = ((await online2Res.json()) as any).data.primaryPayment.id;

    const verifyOnlineRes = await fetch(`${baseUrl}/api/v1/payments/${online2Id}/verify`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${ownerToken}` },
      body: JSON.stringify({ status: 'successful', gatewayPaymentId: 'PAY-GW-999' }),
    });
    assert(((await verifyOnlineRes.json()) as any).data.gatewayVerified === true, 'Gateway verification failed');

    const inv4DetailRes = await fetch(`${baseUrl}/api/v1/invoices/${inv4Id}`, {
      headers: { Authorization: `Bearer ${ownerToken}` },
    });
    const inv4Detail = ((await inv4DetailRes.json()) as any).data;
    assert(inv4Detail.status === 'PAID' && inv4Detail.paidAmount === 2000, 'Verified online payment did not settle invoice');
    console.log('✓ 7. Pending/failed online payment & server-side verification verified');

    // 8. Scenario 5: Partial Refund (₹500 on ₹2,000), Full Remainder (₹1,500), & Excessive Refund Rejection
    const refund1Res = await fetch(`${baseUrl}/api/v1/payments/${online2Id}/refunds`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${ownerToken}` },
      body: JSON.stringify({ amount: 500, reason: 'Partial fee adjustment', refundMethod: 'UPI' }),
    });
    assert(refund1Res.status === 201, 'Partial refund failed');

    const excessiveRefundRes = await fetch(`${baseUrl}/api/v1/payments/${online2Id}/refunds`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${ownerToken}` },
      body: JSON.stringify({ amount: 1600, reason: 'Too much', refundMethod: 'CASH' }),
    });
    assert(excessiveRefundRes.status === 400, 'Expected 400 for excessive refund');

    const refund2Res = await fetch(`${baseUrl}/api/v1/payments/${online2Id}/refunds`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${ownerToken}` },
      body: JSON.stringify({ amount: 1500, reason: 'Full remainder', refundMethod: 'CASH' }),
    });
    assert(refund2Res.status === 201, 'Remaining refund failed');

    const payAfterRefund = ((await (await fetch(`${baseUrl}/api/v1/payments/${online2Id}`, {
      headers: { Authorization: `Bearer ${ownerToken}` },
    })).json()) as any).data;
    assert(payAfterRefund.amount === 2000, 'Original payment amount must remain immutable');
    assert(payAfterRefund.refundedAmount === 2000 && payAfterRefund.refundableAmount === 0, 'Refundable amount mismatch');
    console.log('✓ 8. Scenario 5: Partial refund, full refund, immutability & excessive refund guard verified');

    // 9. Scenario 4: Membership Enrollment + Renewal Integration + Plan Price Change Snapshot + Idempotency
    const enrollRes = await fetch(`${baseUrl}/api/v1/memberships/master-create`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${ownerToken}` },
      body: JSON.stringify({
        planSelectionMode: 'existing',
        planId: testPlanId,
        assignToMember: true,
        memberId: testMemberId,
        initialPaymentAmount: 1500,
        initialPaymentMethod: 'upi',
      }),
    });
    const enrollJson: any = await enrollRes.json();
    assert(enrollJson.success && enrollJson.data.invoice?.id, 'Enrollment should auto-create invoice');
    const mem1Id = enrollJson.data.membership.id;
    createdMembershipIds.push(mem1Id);
    createdInvoiceIds.push(enrollJson.data.invoice.id);

    // Update Plan price from 3000 -> 4500 and verify historical invoice remains 3000
    await fetch(`${baseUrl}/api/v1/memberships/plans/${testPlanId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${ownerToken}` },
      body: JSON.stringify({ price: 4500 }),
    });
    const invHist = ((await (await fetch(`${baseUrl}/api/v1/invoices/${enrollJson.data.invoice.id}`, {
      headers: { Authorization: `Bearer ${ownerToken}` },
    })).json()) as any).data;
    assert(invHist.totalAmount === 3000, 'Historical invoice total changed when plan price updated!');

    // Renew membership with idempotency key (send twice concurrently/sequentially)
    const renewIdem = `renew-${crypto.randomUUID()}`;
    const renew1Res = await fetch(`${baseUrl}/api/v1/memberships/${mem1Id}/renew`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${ownerToken}` },
      body: JSON.stringify({
        planId: testPlanId,
        renewalPolicy: 'after_expiry',
        initialPaymentAmount: 4500,
        initialPaymentMethod: 'card',
        idempotencyKey: renewIdem,
      }),
    });
    const renew1Json: any = await renew1Res.json();
    assert(renew1Json.success && renew1Json.data.invoice?.id, 'Renewal must create invoice');
    createdMembershipIds.push(renew1Json.data.membership.id);
    createdInvoiceIds.push(renew1Json.data.invoice.id);

    const renew2Res = await fetch(`${baseUrl}/api/v1/memberships/${mem1Id}/renew`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${ownerToken}` },
      body: JSON.stringify({
        planId: testPlanId,
        renewalPolicy: 'after_expiry',
        initialPaymentAmount: 4500,
        initialPaymentMethod: 'card',
        idempotencyKey: renewIdem,
      }),
    });
    const renew2Json: any = await renew2Res.json();
    assert(renew2Json.data.membership.id === renew1Json.data.membership.id, 'Duplicate renewal was created on retry!');
    console.log('✓ 9. Scenario 4: Renewal invoice, idempotent retry & plan price snapshot immunity verified');

    // 10. Concurrent Payment Collection Race Test (Two ₹2,000 payments at once on ₹3,000 invoice)
    const invConcRes = await fetch(`${baseUrl}/api/v1/invoices`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${ownerToken}` },
      body: JSON.stringify({
        memberId: testMemberId,
        items: [{ description: 'Concurrency Test', quantity: 1, unitPrice: 3000 }],
      }),
    });
    const invConcId = ((await invConcRes.json()) as any).data.id;
    createdInvoiceIds.push(invConcId);

    const [c1, c2] = await Promise.all([
      fetch(`${baseUrl}/api/v1/payments/collect`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${ownerToken}` },
        body: JSON.stringify({ memberId: testMemberId, invoiceId: invConcId, amount: 2000, paymentMethod: 'cash' }),
      }),
      fetch(`${baseUrl}/api/v1/payments/collect`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${ownerToken}` },
        body: JSON.stringify({ memberId: testMemberId, invoiceId: invConcId, amount: 2000, paymentMethod: 'upi' }),
      }),
    ]);

    const successes = [c1.status, c2.status].filter((s) => s === 201).length;
    const failures = [c1.status, c2.status].filter((s) => s === 400).length;
    assert(successes === 1 && failures === 1, `Expected 1 success & 1 overpayment failure under concurrency, got ${c1.status} & ${c2.status}`);
    console.log('✓ 10. Concurrent payment collection race lock verified (1 succeeded, 1 rejected)');

    // 11. Dashboard, Pending Payments & Member History Endpoints
    const dashRes = await fetch(`${baseUrl}/api/v1/payments/dashboard`, {
      headers: { Authorization: `Bearer ${ownerToken}` },
    });
    const dashJson: any = await dashRes.json();
    assert(dashJson.success && dashJson.data.kpis && dashJson.data.charts, 'Dashboard stats missing');

    const pendingRes = await fetch(`${baseUrl}/api/v1/payments/pending?search=Billing`, {
      headers: { Authorization: `Bearer ${ownerToken}` },
    });
    assert(((await pendingRes.json()) as any).data.length >= 1, 'Pending payments query missed partially paid invoice');

    const histRes = await fetch(`${baseUrl}/api/v1/payments/member/${testMemberId}`, {
      headers: { Authorization: `Bearer ${ownerToken}` },
    });
    const histJson: any = await histRes.json();
    assert(histJson.success && histJson.data.invoices.length >= 5, 'Member billing history incomplete');
    console.log('✓ 11. Dashboard analytics, pending payments & member billing history verified');

    console.log('\n==============================================================');
    console.log('✓ ALL 16 PAYMENT & BILLING BACKEND VERIFICATIONS PASSED!');
    console.log('==============================================================\n');
  } finally {
    // Cleanup all test artifacts
    if (testMemberId) {
      await prisma.billingNotification.deleteMany({ where: { memberId: testMemberId } });
      await prisma.refund.deleteMany({ where: { payment: { memberId: testMemberId } } });
      await prisma.paymentAllocation.deleteMany({ where: { payment: { memberId: testMemberId } } });
      await prisma.payment.deleteMany({ where: { memberId: testMemberId } });
      await prisma.invoice.deleteMany({ where: { memberId: testMemberId } });
      await prisma.memberMembership.deleteMany({ where: { memberId: testMemberId } });
      await prisma.auditLog.deleteMany({ where: { entityId: { in: [testMemberId, ...createdInvoiceIds, ...createdMembershipIds] } } });
      await prisma.member.delete({ where: { id: testMemberId } });
    }
    if (testPlanId) {
      await prisma.membershipPlan.delete({ where: { id: testPlanId } });
    }
    if (testTrainerUserId) {
      await prisma.user.delete({ where: { id: testTrainerUserId } });
    }
    server.close();
    await prisma.$disconnect();
  }
}

run().catch((err) => {
  console.error('Billing Verification Failed:', err);
  process.exit(1);
});
