import http from 'http';
import { app } from './app';
import { prisma } from './config/database';

function assert(condition: boolean, message: string) {
  if (!condition) {
    throw new Error(`Assertion failed: ${message}`);
  }
}

async function run() {
  console.log('--- Starting Comprehensive Staff Management Verification ---');

  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, resolve));
  const address = server.address();
  const port = typeof address === 'object' && address ? address.port : 5001;
  const baseUrl = `http://localhost:${port}`;

  const createdStaffIds: string[] = [];
  const createdRoleIds: string[] = [];

  try {
    // 1. Login as Owner
    const loginRes = await fetch(`${baseUrl}/api/v1/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'owner@gym.com', password: 'Admin@123' }),
    });
    const loginJson: any = await loginRes.json();
    assert(loginRes.ok && loginJson.success, 'Owner login should succeed');
    const ownerToken: string = loginJson.data.tokens.accessToken;
    const gymId: string = loginJson.data.user.gymId;
    console.log('✓ 1. Owner authenticated');

    // 2. Reject unauthenticated request when auth is enforced
    const unauthRes = await fetch(`${baseUrl}/api/v1/staff`, {
      headers: { 'x-enforce-auth': 'true' },
    });
    assert(unauthRes.status === 401, `Expected 401 for unauthenticated request, got ${unauthRes.status}`);
    console.log('✓ 2. Unauthenticated request rejected (401)');

    // Fetch existing roles & permissions
    const rolesRes = await fetch(`${baseUrl}/api/v1/roles`, {
      headers: { Authorization: `Bearer ${ownerToken}` },
    });
    const rolesJson: any = await rolesRes.json();
    assert(rolesRes.ok && rolesJson.success, 'Roles list should load');
    const trainerRole = rolesJson.data.find((r: any) => r.slug === 'trainer');
    const receptionistRole = rolesJson.data.find((r: any) => r.slug === 'receptionist');
    const ownerRole = rolesJson.data.find((r: any) => r.slug === 'owner');
    assert(Boolean(trainerRole && receptionistRole && ownerRole), 'System roles must exist');

    // 3. Create Staff WITHOUT Login Account
    const uniqueSuffix = Date.now().toString().slice(-6);
    const noLoginPhone = `+91 9811${uniqueSuffix}`;
    const noLoginRes = await fetch(`${baseUrl}/api/v1/staff`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${ownerToken}`,
      },
      body: JSON.stringify({
        fullName: 'Vikram Housekeeping',
        phone: noLoginPhone,
        department: 'Operations',
        designation: 'Facility Assistant',
        employmentType: 'part_time',
        joiningDate: '2026-12-01',
        status: 'active',
        createLoginAccount: false,
      }),
    });
    const noLoginJson: any = await noLoginRes.json();
    assert(
      noLoginRes.status === 201 && noLoginJson.success,
      `Create staff without login failed: ${JSON.stringify(noLoginJson)}`
    );
    assert(noLoginJson.data.userId === null, 'Staff without login should have userId=null');
    assert(
      typeof noLoginJson.data.employeeCode === 'string' &&
        noLoginJson.data.employeeCode.startsWith('EMP-'),
      'Employee code should auto-generate'
    );
    const noLoginStaffId = noLoginJson.data.id;
    const noLoginEmployeeCode = noLoginJson.data.employeeCode;
    createdStaffIds.push(noLoginStaffId);
    console.log(`✓ 3. Created staff without login account (${noLoginEmployeeCode})`);

    // 4. Reject duplicate Employee ID
    const dupCodeRes = await fetch(`${baseUrl}/api/v1/staff`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${ownerToken}`,
      },
      body: JSON.stringify({
        fullName: 'Duplicate Code Person',
        phone: `+91 9822${uniqueSuffix}`,
        employeeCode: noLoginEmployeeCode,
        designation: 'Trainer',
      }),
    });
    assert(dupCodeRes.status === 409, `Expected 409 for duplicate employeeCode, got ${dupCodeRes.status}`);
    console.log('✓ 4. Rejected duplicate Employee ID (409)');

    // 5. Create Staff WITH Login Account & Multiple Roles + Salary Info
    const staffEmail = `staff.multi.${uniqueSuffix}@ironpulse.com`;
    const staffPassword = 'StaffUser@123';
    const withLoginRes = await fetch(`${baseUrl}/api/v1/staff`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${ownerToken}`,
      },
      body: JSON.stringify({
        fullName: 'Priya MultiRole',
        phone: `+91 9833${uniqueSuffix}`,
        email: staffEmail,
        department: 'Training',
        designation: 'Senior Trainer',
        employmentType: 'full_time',
        joiningDate: '2026-12-01',
        createLoginAccount: true,
        password: staffPassword,
        roleIds: [trainerRole.id, receptionistRole.id],
        salaryInfo: {
          salaryType: 'monthly',
          basicSalary: 32000,
          allowances: 3000,
          deductions: 1000,
          effectiveFrom: '2026-12-01',
          notes: 'Initial package',
        },
      }),
    });
    const withLoginJson: any = await withLoginRes.json();
    assert(
      withLoginRes.status === 201 && withLoginJson.success,
      `Create staff with login failed: ${JSON.stringify(withLoginJson)}`
    );
    assert(withLoginJson.data.roles.length === 2, 'Staff should have 2 assigned roles');
    const withLoginStaffId = withLoginJson.data.id;
    createdStaffIds.push(withLoginStaffId);
    console.log('✓ 5. Created staff with login account, multiple roles, and salary record');

    // 6. Reject duplicate email association
    const dupEmailRes = await fetch(`${baseUrl}/api/v1/staff`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${ownerToken}`,
      },
      body: JSON.stringify({
        fullName: 'Duplicate Email Person',
        phone: `+91 9844${uniqueSuffix}`,
        email: staffEmail,
        designation: 'Receptionist',
        createLoginAccount: true,
      }),
    });
    assert(dupEmailRes.status === 409, `Expected 409 for duplicate email, got ${dupEmailRes.status}`);
    console.log('✓ 6. Rejected duplicate email/account association (409)');

    // 7. Stats, Search & Filtering
    const statsRes = await fetch(`${baseUrl}/api/v1/staff/stats`, {
      headers: { Authorization: `Bearer ${ownerToken}` },
    });
    const statsJson: any = await statsRes.json();
    assert(
      statsRes.ok && statsJson.data.totalStaff >= 3 && statsJson.data.staffWithoutLogin >= 1,
      'Stats should reflect total and without-login staff'
    );

    const searchRes = await fetch(
      `${baseUrl}/api/v1/staff?search=${encodeURIComponent(noLoginEmployeeCode)}`,
      { headers: { Authorization: `Bearer ${ownerToken}` } }
    );
    const searchJson: any = await searchRes.json();
    assert(
      searchRes.ok && searchJson.data.length === 1 && searchJson.data[0].id === noLoginStaffId,
      'Search by employeeCode should find exact staff record'
    );

    const roleFilterRes = await fetch(
      `${baseUrl}/api/v1/staff?roleId=${trainerRole.id}&department=Training`,
      { headers: { Authorization: `Bearer ${ownerToken}` } }
    );
    const roleFilterJson: any = await roleFilterRes.json();
    assert(
      roleFilterRes.ok && roleFilterJson.data.some((s: any) => s.id === withLoginStaffId),
      'Filter by roleId and department should return matching staff'
    );
    console.log('✓ 7. Stats, search, and role/department filters verified');

    // 8. Update staff profile (preserving login & roles)
    const patchRes = await fetch(`${baseUrl}/api/v1/staff/${withLoginStaffId}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${ownerToken}`,
      },
      body: JSON.stringify({
        designation: 'Head Trainer',
        address: '42 Fitness Plaza, Mumbai',
      }),
    });
    const patchJson: any = await patchRes.json();
    assert(
      patchRes.ok && patchJson.data.designation === 'Head Trainer' && patchJson.data.roles.length === 2,
      'Update staff should update fields and preserve role relationships'
    );
    console.log('✓ 8. Staff update preserved login and roles');

    // 9. Update salary & verify history preservation
    const salaryRes = await fetch(`${baseUrl}/api/v1/staff/${withLoginStaffId}/salary`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${ownerToken}`,
      },
      body: JSON.stringify({
        salaryType: 'monthly',
        basicSalary: 36000,
        allowances: 4000,
        deductions: 1000,
        effectiveFrom: '2026-12-15',
        notes: 'Promotion adjustment',
      }),
    });
    assert(salaryRes.status === 201, 'Owner should be able to update salary');

    const ownerDetailRes = await fetch(`${baseUrl}/api/v1/staff/${withLoginStaffId}`, {
      headers: { Authorization: `Bearer ${ownerToken}` },
    });
    const ownerDetailJson: any = await ownerDetailRes.json();
    assert(
      ownerDetailJson.data.salaryHistory.length === 2 &&
        ownerDetailJson.data.currentSalary.basicSalary === 36000,
      'Salary history should retain previous and current records'
    );
    console.log('✓ 9. Salary history preserved on update');

    // 9b. Record Staff Salary Payouts (Partial + Void)
    const paySalaryRes = await fetch(
      `${baseUrl}/api/v1/staff/${withLoginStaffId}/salary-payments`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${ownerToken}`,
        },
        body: JSON.stringify({
          payPeriod: '2026-12',
          paymentDate: '2026-12-08',
          paymentType: 'salary',
          bonusAmount: 1000,
          extraDeduction: 0,
          paidAmount: 20000,
          paymentMethod: 'bank_transfer',
          transactionReference: 'UTR123456789',
          notes: 'First installment Dec salary',
        }),
      }
    );
    const paySalaryJson: any = await paySalaryRes.json();
    assert(
      paySalaryRes.status === 201 &&
        paySalaryJson.success &&
        typeof paySalaryJson.data.paymentCode === 'string' &&
        paySalaryJson.data.paymentCode.startsWith('SAL-'),
      `Owner should be able to record salary payout: ${JSON.stringify(paySalaryJson)}`
    );
    const createdPaymentId = paySalaryJson.data.id;

    const listPayoutsRes = await fetch(
      `${baseUrl}/api/v1/staff/${withLoginStaffId}/salary-payments?payPeriod=2026-12`,
      { headers: { Authorization: `Bearer ${ownerToken}` } }
    );
    const listPayoutsJson: any = await listPayoutsRes.json();
    assert(
      listPayoutsRes.ok &&
        listPayoutsJson.data.length === 1 &&
        listPayoutsJson.summary.paidCurrentPeriod === 20000 &&
        listPayoutsJson.summary.currentMonthRemaining === 19000,
      `Salary payout ledger summary should compute paid & remaining accurately: ${JSON.stringify(listPayoutsJson)}`
    );

    const voidPayoutRes = await fetch(
      `${baseUrl}/api/v1/staff/${withLoginStaffId}/salary-payments/${createdPaymentId}/void`,
      {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${ownerToken}`,
        },
        body: JSON.stringify({ reason: 'Test void reversal' }),
      }
    );
    const voidPayoutJson: any = await voidPayoutRes.json();
    assert(
      voidPayoutRes.ok && voidPayoutJson.data.status === 'voided',
      'Voiding salary payment should mark status as voided'
    );
    console.log('✓ 9b. Staff salary payout recording, ledger summary & void verified');

    // 10. Create a custom role with staff.view + staff.manage_roles (no salary permissions)
    const permsRes = await fetch(`${baseUrl}/api/v1/permissions`, {
      headers: { Authorization: `Bearer ${ownerToken}` },
    });
    const permsJson: any = await permsRes.json();
    const staffViewPerm = permsJson.data.permissions.find((p: any) => p.permissionKey === 'staff.view');
    const staffRolesPerm = permsJson.data.permissions.find(
      (p: any) => p.permissionKey === 'staff.manage_roles'
    );

    const hrRoleRes = await fetch(`${baseUrl}/api/v1/roles`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${ownerToken}`,
      },
      body: JSON.stringify({
        name: `HR Coordinator ${uniqueSuffix}`,
        permissionIds: [staffViewPerm.id, staffRolesPerm.id],
      }),
    });
    const hrRoleJson: any = await hrRoleRes.json();
    assert(hrRoleRes.status === 201, 'HR role creation should succeed');
    const hrRoleId = hrRoleJson.data.id;
    createdRoleIds.push(hrRoleId);

    // Assign HR role to Priya
    const assignHrRes = await fetch(`${baseUrl}/api/v1/staff/${withLoginStaffId}/roles`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${ownerToken}`,
      },
      body: JSON.stringify({ roleIds: [hrRoleId] }),
    });
    assert(assignHrRes.ok, 'Owner assigning HR role should succeed');

    // Login as Priya
    const priyaLoginRes = await fetch(`${baseUrl}/api/v1/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: staffEmail, password: staffPassword }),
    });
    const priyaLoginJson: any = await priyaLoginRes.json();
    assert(priyaLoginRes.ok, 'Staff member should log in');
    const priyaToken: string = priyaLoginJson.data.tokens.accessToken;

    // 11. Security: Salary data protected from unauthorized staff
    const priyaDetailRes = await fetch(`${baseUrl}/api/v1/staff/${withLoginStaffId}`, {
      headers: { Authorization: `Bearer ${priyaToken}` },
    });
    const priyaDetailJson: any = await priyaDetailRes.json();
    assert(
      priyaDetailRes.ok &&
        priyaDetailJson.data.salaryRestricted === true &&
        priyaDetailJson.data.salaryHistory.length === 0,
      'Salary details must be restricted from staff without salary permissions'
    );

    const priyaSalaryEndpointRes = await fetch(
      `${baseUrl}/api/v1/staff/${withLoginStaffId}/salary`,
      { headers: { Authorization: `Bearer ${priyaToken}` } }
    );
    assert(
      priyaSalaryEndpointRes.status === 403,
      `Expected 403 on salary endpoint for unauthorized staff, got ${priyaSalaryEndpointRes.status}`
    );

    const priyaPayoutEndpointRes = await fetch(
      `${baseUrl}/api/v1/staff/${withLoginStaffId}/salary-payments`,
      { headers: { Authorization: `Bearer ${priyaToken}` } }
    );
    assert(
      priyaPayoutEndpointRes.status === 403,
      `Expected 403 on salary-payments endpoint for unauthorized staff, got ${priyaPayoutEndpointRes.status}`
    );
    console.log('✓ 10. Salary protection enforced on details, salary & salary-payments endpoints (403)');

    // 12. Security: Prevent self-privilege escalation & unauthorized Owner role assignment
    const selfEscRes = await fetch(`${baseUrl}/api/v1/staff/${withLoginStaffId}/roles`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${priyaToken}`,
      },
      body: JSON.stringify({ roleIds: [ownerRole.id] }),
    });
    assert(selfEscRes.status === 403, `Self-privilege escalation must return 403, got ${selfEscRes.status}`);

    // Also block non-owner assigning Owner role to someone else
    const enableNoLoginRes = await fetch(`${baseUrl}/api/v1/staff/${noLoginStaffId}/login-access`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${ownerToken}`,
      },
      body: JSON.stringify({
        enabled: true,
        email: `vikram.${uniqueSuffix}@ironpulse.com`,
      }),
    });
    const enableNoLoginJson: any = await enableNoLoginRes.json();
    assert(
      enableNoLoginRes.ok && enableNoLoginJson.data.temporaryPassword,
      'Enabling login access for staff without account should create user & one-time temp password'
    );

    const assignOwnerByNonOwnerRes = await fetch(
      `${baseUrl}/api/v1/staff/${noLoginStaffId}/roles`,
      {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${priyaToken}`,
        },
        body: JSON.stringify({ roleIds: [ownerRole.id] }),
      }
    );
    assert(
      assignOwnerByNonOwnerRes.status === 403,
      `Non-owner assigning Owner role must return 403, got ${assignOwnerByNonOwnerRes.status}`
    );
    console.log('✓ 11. Self-privilege escalation & unauthorized Owner role assignment blocked (403)');

    // 13. Security: Unauthorized staff cannot create staff (no staff.create)
    const unauthCreateRes = await fetch(`${baseUrl}/api/v1/staff`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${priyaToken}`,
      },
      body: JSON.stringify({
        fullName: 'Unauthorized Create',
        phone: `+91 9855${uniqueSuffix}`,
        designation: 'Trainer',
      }),
    });
    assert(unauthCreateRes.status === 403, `Expected 403 for unauthorized create, got ${unauthCreateRes.status}`);
    console.log('✓ 12. Unauthorized staff creation rejected (403)');

    // 14. Deactivate staff & verify existing JWT token AND login are both blocked
    const deactRes = await fetch(`${baseUrl}/api/v1/staff/${withLoginStaffId}/status`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${ownerToken}`,
      },
      body: JSON.stringify({ status: 'inactive' }),
    });
    assert(deactRes.ok, 'Owner should deactivate staff member');

    const blockedTokenRes = await fetch(`${baseUrl}/api/v1/staff`, {
      headers: { Authorization: `Bearer ${priyaToken}` },
    });
    assert(
      blockedTokenRes.status === 401,
      `Deactivated staff existing token must be rejected (401), got ${blockedTokenRes.status}`
    );

    const blockedLoginRes = await fetch(`${baseUrl}/api/v1/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: staffEmail, password: staffPassword }),
    });
    assert(
      blockedLoginRes.status === 403,
      `Deactivated staff login must be rejected (403), got ${blockedLoginRes.status}`
    );
    console.log('✓ 13. Deactivated staff blocked on both active token (401) and login (403)');

    console.log('\n======================================================');
    console.log('✓ ALL STAFF MANAGEMENT E2E & SECURITY TESTS PASSED!');
    console.log('======================================================\n');
  } finally {
    // Clean up test data safely
    try {
      for (const sId of createdStaffIds) {
        const s = await prisma.staff.findUnique({ where: { id: sId }, select: { userId: true } });
        await prisma.staffSalaryPayment.deleteMany({ where: { staffId: sId } });
        await prisma.staffSalary.deleteMany({ where: { staffId: sId } });
        await prisma.staff.deleteMany({ where: { id: sId } });
        if (s?.userId) {
          await prisma.userRole.deleteMany({ where: { userId: s.userId } });
          await prisma.user.deleteMany({ where: { id: s.userId } });
        }
      }
      for (const rId of createdRoleIds) {
        await prisma.rolePermission.deleteMany({ where: { roleId: rId } });
        await prisma.role.deleteMany({ where: { id: rId } });
      }
      console.log('✓ Staff verification test data cleaned up');
    } catch (cleanupErr) {
      console.warn('Cleanup notice:', cleanupErr);
    }

    server.close();
    await prisma.$disconnect();
  }
}

run().catch((err) => {
  console.error('Staff verification failed:', err);
  process.exit(1);
});
