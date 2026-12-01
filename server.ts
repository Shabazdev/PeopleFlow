import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { db } from './src/db/index.ts';
import {
  users,
  departments,
  designations,
  salaryStructures,
  attendance,
  shifts,
  employeeShifts,
  leaveRequests,
  holidays,
  payrollRuns,
  payslips,
  documents,
  auditLogs
} from './src/db/schema.ts';
import { eq, and, sql, desc, sum, count } from 'drizzle-orm';
import { requireAuth, AuthRequest } from './src/middleware/auth.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
app.use(express.json({ limit: '10mb' }));

// Health check
app.get('/api/health', (req, res) => {
  res.json({ status: 'healthy', timestamp: new Date().toISOString() });
});

// Current user profile
app.get('/api/auth/me', requireAuth, async (req: AuthRequest, res) => {
  try {
    const user = req.dbUser;
    // Fetch department and designation if assigned
    let dept = null;
    let desig = null;
    if (user.departmentId) {
      const d = await db.select().from(departments).where(eq(departments.id, user.departmentId));
      dept = d[0] || null;
    }
    if (user.designationId) {
      const ds = await db.select().from(designations).where(eq(designations.id, user.designationId));
      desig = ds[0] || null;
    }
    res.json({ ...user, department: dept, designation: desig });
  } catch (error: any) {
    console.error('Error fetching current user:', error);
    res.status(500).json({ error: error.message || 'Failed to fetch user profile' });
  }
});

// Seed initial demo data if empty
app.post('/api/seed', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (req.dbUser.role !== 'ADMIN') {
      return res.status(403).json({ error: 'Only admin can seed data' });
    }

    // Check if departments exist
    const existingDepts = await db.select().from(departments);
    if (existingDepts.length === 0) {
      const [eng] = await db.insert(departments).values({ name: 'Engineering', description: 'Software Development & IT', budget: '150000' }).returning();
      const [hr] = await db.insert(departments).values({ name: 'Human Resources', description: 'People Operations & Talent', budget: '80000' }).returning();
      const [fin] = await db.insert(departments).values({ name: 'Finance', description: 'Accounting & Payroll', budget: '100000' }).returning();
      const [mkt] = await db.insert(departments).values({ name: 'Marketing', description: 'Growth & Brand Marketing', budget: '90000' }).returning();

      const [desig1] = await db.insert(designations).values({ name: 'Senior Software Engineer', departmentId: eng.id, level: 'Senior' }).returning();
      const [desig2] = await db.insert(designations).values({ name: 'HR Manager', departmentId: hr.id, level: 'Lead' }).returning();
      const [desig3] = await db.insert(designations).values({ name: 'Payroll Specialist', departmentId: fin.id, level: 'Mid' }).returning();

      // Update current user to Engineering Senior Software Engineer and HR Manager if admin
      await db.update(users).set({
        departmentId: eng.id,
        designationId: desig1.id,
        phone: '+1 (555) 019-2834'
      }).where(eq(users.id, req.dbUser.id));

      // Create dummy employees
      const [emp1] = await db.insert(users).values({
        uid: 'demo_emp_1',
        email: 'sarah.connor@peopleflow.app',
        name: 'Sarah Connor',
        role: 'EMPLOYEE',
        departmentId: eng.id,
        designationId: desig1.id,
        phone: '+1 (555) 014-8833',
        status: 'ACTIVE'
      }).returning();

      const [emp2] = await db.insert(users).values({
        uid: 'demo_emp_2',
        email: 'john.doe@peopleflow.app',
        name: 'John Doe',
        role: 'HR_MANAGER',
        departmentId: hr.id,
        designationId: desig2.id,
        phone: '+1 (555) 019-9921',
        status: 'ACTIVE'
      }).returning();

      // Add salary structures
      await db.insert(salaryStructures).values({
        employeeId: req.dbUser.id,
        basicSalary: '8500',
        housingAllowance: '1500',
        transportAllowance: '500',
        medicalAllowance: '400',
        taxDeduction: '1200',
        providentFund: '500',
        effectiveDate: '2026-01-01'
      });

      await db.insert(salaryStructures).values({
        employeeId: emp1.id,
        basicSalary: '7500',
        housingAllowance: '1200',
        transportAllowance: '400',
        medicalAllowance: '300',
        taxDeduction: '1000',
        providentFund: '400',
        effectiveDate: '2026-01-01'
      });

      await db.insert(salaryStructures).values({
        employeeId: emp2.id,
        basicSalary: '9000',
        housingAllowance: '1600',
        transportAllowance: '500',
        medicalAllowance: '400',
        taxDeduction: '1300',
        providentFund: '500',
        effectiveDate: '2026-01-01'
      });

      // Add shifts
      const [shift1] = await db.insert(shifts).values({ name: 'Morning Shift', startTime: '09:00', endTime: '17:00', description: 'Standard 9 to 5' }).returning();
      await db.insert(employeeShifts).values({ employeeId: req.dbUser.id, shiftId: shift1.id, effectiveDate: '2026-01-01' });
      await db.insert(employeeShifts).values({ employeeId: emp1.id, shiftId: shift1.id, effectiveDate: '2026-01-01' });

      // Add holidays
      await db.insert(holidays).values({ name: 'New Year Day', date: '2026-01-01', description: 'Start of calendar year', isRecurring: true });
      await db.insert(holidays).values({ name: 'Labor Day', date: '2026-05-01', description: 'International Workers Day', isRecurring: true });
      await db.insert(holidays).values({ name: 'Independence Day', date: '2026-07-04', description: 'National Holiday', isRecurring: true });

      // Add leave request
      await db.insert(leaveRequests).values({
        employeeId: emp1.id,
        leaveType: 'ANNUAL',
        startDate: '2026-06-10',
        endDate: '2026-06-15',
        totalDays: 5,
        reason: 'Family vacation',
        status: 'PENDING'
      });

      // Add attendance today
      const todayStr = new Date().toISOString().split('T')[0];
      await db.insert(attendance).values({
        employeeId: req.dbUser.id,
        date: todayStr,
        checkIn: '09:02',
        checkOut: '17:10',
        status: 'PRESENT',
        workHours: '8.1',
        overtimeHours: '0.1'
      });

      await db.insert(attendance).values({
        employeeId: emp1.id,
        date: todayStr,
        checkIn: '08:55',
        checkOut: '17:00',
        status: 'PRESENT',
        workHours: '8.0',
        overtimeHours: '0'
      });
    }

    res.json({ success: true, message: 'Demo data seeded successfully' });
  } catch (error: any) {
    console.error('Error seeding data:', error);
    res.status(500).json({ error: error.message || 'Failed to seed demo data' });
  }
});

// --- HR Dashboard Stats ---
app.get('/api/dashboard/stats', requireAuth, async (req: AuthRequest, res) => {
  try {
    const allEmps = await db.select().from(users);
    const allDepts = await db.select().from(departments);
    const pendingLeaves = await db.select().from(leaveRequests).where(eq(leaveRequests.status, 'PENDING'));
    const todayStr = new Date().toISOString().split('T')[0];
    const todayAttendance = await db.select().from(attendance).where(eq(attendance.date, todayStr));

    const activeCount = allEmps.filter(e => e.status === 'ACTIVE').length;
    const departmentsCount = allDepts.length;
    const pendingLeaveCount = pendingLeaves.length;
    const presentTodayCount = todayAttendance.filter(a => a.status === 'PRESENT' || a.status === 'LATE').length;

    // Total monthly payroll estimate
    const structures = await db.select().from(salaryStructures);
    let totalMonthlyPayroll = 0;
    for (const s of structures) {
      const gross = Number(s.basicSalary) + Number(s.housingAllowance) + Number(s.transportAllowance) + Number(s.medicalAllowance) + Number(s.otherAllowances);
      const deductions = Number(s.taxDeduction) + Number(s.providentFund) + Number(s.insuranceDeduction) + Number(s.otherDeductions);
      totalMonthlyPayroll += (gross - deductions);
    }

    res.json({
      totalEmployees: allEmps.length,
      activeEmployees: activeCount,
      departmentsCount,
      pendingLeaveCount,
      presentTodayCount,
      totalMonthlyPayroll
    });
  } catch (error: any) {
    console.error('Error fetching dashboard stats:', error);
    res.status(500).json({ error: error.message || 'Failed to fetch dashboard stats' });
  }
});

// --- Employees Module ---
app.get('/api/employees', requireAuth, async (req: AuthRequest, res) => {
  try {
    const emps = await db.select().from(users);
    const depts = await db.select().from(departments);
    const desigs = await db.select().from(designations);

    const deptMap = new Map(depts.map(d => [d.id, d]));
    const desigMap = new Map(desigs.map(d => [d.id, d]));

    const result = emps.map(e => ({
      ...e,
      department: e.departmentId ? deptMap.get(e.departmentId) : null,
      designation: e.designationId ? desigMap.get(e.designationId) : null
    }));

    res.json(result);
  } catch (error: any) {
    console.error('Error fetching employees:', error);
    res.status(500).json({ error: error.message || 'Failed to fetch employees' });
  }
});

app.post('/api/employees', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!['ADMIN', 'HR_MANAGER'].includes(req.dbUser.role)) {
      return res.status(403).json({ error: 'Permission denied' });
    }
    const { name, email, role, departmentId, designationId, phone, status, basicSalary } = req.body;
    const uid = 'emp_' + Math.random().toString(36).substring(2, 9);

    const [newEmp] = await db.insert(users).values({
      uid,
      email,
      name,
      role: role || 'EMPLOYEE',
      departmentId: departmentId ? Number(departmentId) : null,
      designationId: designationId ? Number(designationId) : null,
      phone,
      status: status || 'ACTIVE'
    }).returning();

    if (basicSalary) {
      await db.insert(salaryStructures).values({
        employeeId: newEmp.id,
        basicSalary: String(basicSalary),
        housingAllowance: String(Number(basicSalary) * 0.2),
        transportAllowance: String(300),
        medicalAllowance: String(200),
        taxDeduction: String(Number(basicSalary) * 0.15),
        providentFund: String(Number(basicSalary) * 0.05),
        effectiveDate: new Date().toISOString().split('T')[0]
      });
    }

    res.status(201).json(newEmp);
  } catch (error: any) {
    console.error('Error creating employee:', error);
    res.status(500).json({ error: error.message || 'Failed to create employee' });
  }
});

app.put('/api/employees/:id', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!['ADMIN', 'HR_MANAGER'].includes(req.dbUser.role) && req.dbUser.id !== Number(req.params.id)) {
      return res.status(403).json({ error: 'Permission denied' });
    }
    const empId = Number(req.params.id);
    const { name, email, role, departmentId, designationId, phone, status } = req.body;

    const [updated] = await db.update(users).set({
      name,
      email,
      role,
      departmentId: departmentId ? Number(departmentId) : null,
      designationId: designationId ? Number(designationId) : null,
      phone,
      status
    }).where(eq(users.id, empId)).returning();

    res.json(updated);
  } catch (error: any) {
    console.error('Error updating employee:', error);
    res.status(500).json({ error: error.message || 'Failed to update employee' });
  }
});

// --- Departments Module ---
app.get('/api/departments', requireAuth, async (req: AuthRequest, res) => {
  try {
    const depts = await db.select().from(departments);
    const emps = await db.select().from(users);

    const result = depts.map(d => {
      const deptEmps = emps.filter(e => e.departmentId === d.id);
      return {
        ...d,
        employeeCount: deptEmps.length,
        head: emps.find(e => e.id === d.headId) || null
      };
    });
    res.json(result);
  } catch (error: any) {
    console.error('Error fetching departments:', error);
    res.status(500).json({ error: error.message || 'Failed to fetch departments' });
  }
});

app.post('/api/departments', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!['ADMIN', 'HR_MANAGER'].includes(req.dbUser.role)) {
      return res.status(403).json({ error: 'Permission denied' });
    }
    const { name, description, budget, headId } = req.body;
    const [dept] = await db.insert(departments).values({
      name,
      description,
      budget: budget ? String(budget) : '0',
      headId: headId ? Number(headId) : null
    }).returning();
    res.status(201).json(dept);
  } catch (error: any) {
    console.error('Error creating department:', error);
    res.status(500).json({ error: error.message || 'Failed to create department' });
  }
});

// --- Designations Module ---
app.get('/api/designations', requireAuth, async (req: AuthRequest, res) => {
  try {
    const desigs = await db.select().from(designations);
    const depts = await db.select().from(departments);
    const deptMap = new Map(depts.map(d => [d.id, d]));

    const result = desigs.map(ds => ({
      ...ds,
      department: ds.departmentId ? deptMap.get(ds.departmentId) : null
    }));
    res.json(result);
  } catch (error: any) {
    console.error('Error fetching designations:', error);
    res.status(500).json({ error: error.message || 'Failed to fetch designations' });
  }
});

app.post('/api/designations', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!['ADMIN', 'HR_MANAGER'].includes(req.dbUser.role)) {
      return res.status(403).json({ error: 'Permission denied' });
    }
    const { name, departmentId, level } = req.body;
    const [desig] = await db.insert(designations).values({
      name,
      departmentId: departmentId ? Number(departmentId) : null,
      level: level || 'Mid'
    }).returning();
    res.status(201).json(desig);
  } catch (error: any) {
    console.error('Error creating designation:', error);
    res.status(500).json({ error: error.message || 'Failed to create designation' });
  }
});

// --- Attendance Module ---
app.get('/api/attendance', requireAuth, async (req: AuthRequest, res) => {
  try {
    const { employeeId, date } = req.query;
    let query = db.select().from(attendance);
    const emps = await db.select().from(users);
    const empMap = new Map(emps.map(e => [e.id, e]));

    const records = await db.select().from(attendance);
    const result = records.map(r => ({
      ...r,
      employee: empMap.get(r.employeeId) || null
    }));

    res.json(result);
  } catch (error: any) {
    console.error('Error fetching attendance:', error);
    res.status(500).json({ error: error.message || 'Failed to fetch attendance' });
  }
});

app.post('/api/attendance/clock', requireAuth, async (req: AuthRequest, res) => {
  try {
    const empId = req.dbUser.id;
    const todayStr = new Date().toISOString().split('T')[0];
    const { type } = req.body; // 'CHECK_IN' or 'CHECK_OUT'

    const existing = await db.select().from(attendance).where(
      and(eq(attendance.employeeId, empId), eq(attendance.date, todayStr))
    );

    const timeNow = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false });

    if (type === 'CHECK_IN') {
      if (existing.length > 0) {
        return res.status(400).json({ error: 'Already checked in today' });
      }
      const [rec] = await db.insert(attendance).values({
        employeeId: empId,
        date: todayStr,
        checkIn: timeNow,
        status: 'PRESENT',
        workHours: '8.0'
      }).returning();
      return res.json(rec);
    } else {
      if (existing.length === 0) {
        return res.status(400).json({ error: 'No check-in record found for today' });
      }
      const rec = existing[0];
      const [updated] = await db.update(attendance).set({
        checkOut: timeNow
      }).where(eq(attendance.id, rec.id)).returning();
      return res.json(updated);
    }
  } catch (error: any) {
    console.error('Error clocking attendance:', error);
    res.status(500).json({ error: error.message || 'Failed to clock attendance' });
  }
});

// --- Leave Module ---
app.get('/api/leave', requireAuth, async (req: AuthRequest, res) => {
  try {
    const leaves = await db.select().from(leaveRequests);
    const emps = await db.select().from(users);
    const empMap = new Map(emps.map(e => [e.id, e]));

    const result = leaves.map(l => ({
      ...l,
      employee: empMap.get(l.employeeId) || null,
      approver: l.approvedBy ? empMap.get(l.approvedBy) : null
    }));
    res.json(result);
  } catch (error: any) {
    console.error('Error fetching leave requests:', error);
    res.status(500).json({ error: error.message || 'Failed to fetch leave requests' });
  }
});

app.post('/api/leave', requireAuth, async (req: AuthRequest, res) => {
  try {
    const { leaveType, startDate, endDate, totalDays, reason } = req.body;
    const [leave] = await db.insert(leaveRequests).values({
      employeeId: req.dbUser.id,
      leaveType,
      startDate,
      endDate,
      totalDays: Number(totalDays),
      reason,
      status: 'PENDING'
    }).returning();
    res.status(201).json(leave);
  } catch (error: any) {
    console.error('Error submitting leave request:', error);
    res.status(500).json({ error: error.message || 'Failed to submit leave request' });
  }
});

app.put('/api/leave/:id/status', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!['ADMIN', 'HR_MANAGER'].includes(req.dbUser.role)) {
      return res.status(403).json({ error: 'Permission denied' });
    }
    const leaveId = Number(req.params.id);
    const { status } = req.body; // 'APPROVED' or 'REJECTED'

    const [updated] = await db.update(leaveRequests).set({
      status,
      approvedBy: req.dbUser.id
    }).where(eq(leaveRequests.id, leaveId)).returning();

    res.json(updated);
  } catch (error: any) {
    console.error('Error updating leave status:', error);
    res.status(500).json({ error: error.message || 'Failed to update leave status' });
  }
});

// --- Shifts Module ---
app.get('/api/shifts', requireAuth, async (req: AuthRequest, res) => {
  try {
    const s = await db.select().from(shifts);
    res.json(s);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

app.post('/api/shifts', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!['ADMIN', 'HR_MANAGER'].includes(req.dbUser.role)) {
      return res.status(403).json({ error: 'Permission denied' });
    }
    const { name, startTime, endTime, description } = req.body;
    const [shift] = await db.insert(shifts).values({ name, startTime, endTime, description }).returning();
    res.status(201).json(shift);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// --- Holidays Module ---
app.get('/api/holidays', requireAuth, async (req: AuthRequest, res) => {
  try {
    const h = await db.select().from(holidays);
    res.json(h);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

app.post('/api/holidays', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!['ADMIN', 'HR_MANAGER'].includes(req.dbUser.role)) {
      return res.status(403).json({ error: 'Permission denied' });
    }
    const { name, date, description, isRecurring } = req.body;
    const [holiday] = await db.insert(holidays).values({ name, date, description, isRecurring: !!isRecurring }).returning();
    res.status(201).json(holiday);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// --- Salary Structures Module ---
app.get('/api/salary-structures', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!['ADMIN', 'PAYROLL_OFFICER', 'HR_MANAGER'].includes(req.dbUser.role)) {
      return res.status(403).json({ error: 'Confidential salary data permission required' });
    }
    const structs = await db.select().from(salaryStructures);
    const emps = await db.select().from(users);
    const empMap = new Map(emps.map(e => [e.id, e]));

    const result = structs.map(s => ({
      ...s,
      employee: empMap.get(s.employeeId) || null
    }));
    res.json(result);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

app.post('/api/salary-structures', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!['ADMIN', 'PAYROLL_OFFICER'].includes(req.dbUser.role)) {
      return res.status(403).json({ error: 'Permission denied' });
    }
    const { employeeId, basicSalary, housingAllowance, transportAllowance, medicalAllowance, otherAllowances, taxDeduction, providentFund, insuranceDeduction, otherDeductions, effectiveDate } = req.body;

    // Upsert or insert
    const existing = await db.select().from(salaryStructures).where(eq(salaryStructures.employeeId, Number(employeeId)));
    let result;
    if (existing.length > 0) {
      const [upd] = await db.update(salaryStructures).set({
        basicSalary: String(basicSalary),
        housingAllowance: String(housingAllowance || 0),
        transportAllowance: String(transportAllowance || 0),
        medicalAllowance: String(medicalAllowance || 0),
        otherAllowances: String(otherAllowances || 0),
        taxDeduction: String(taxDeduction || 0),
        providentFund: String(providentFund || 0),
        insuranceDeduction: String(insuranceDeduction || 0),
        otherDeductions: String(otherDeductions || 0),
        effectiveDate
      }).where(eq(salaryStructures.employeeId, Number(employeeId))).returning();
      result = upd;
    } else {
      const [ins] = await db.insert(salaryStructures).values({
        employeeId: Number(employeeId),
        basicSalary: String(basicSalary),
        housingAllowance: String(housingAllowance || 0),
        transportAllowance: String(transportAllowance || 0),
        medicalAllowance: String(medicalAllowance || 0),
        otherAllowances: String(otherAllowances || 0),
        taxDeduction: String(taxDeduction || 0),
        providentFund: String(providentFund || 0),
        insuranceDeduction: String(insuranceDeduction || 0),
        otherDeductions: String(otherDeductions || 0),
        effectiveDate
      }).returning();
      result = ins;
    }
    res.json(result);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// --- Payroll Module & Calculation Engine ---
app.get('/api/payroll-runs', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!['ADMIN', 'PAYROLL_OFFICER', 'HR_MANAGER'].includes(req.dbUser.role)) {
      return res.status(403).json({ error: 'Permission denied' });
    }
    const runs = await db.select().from(payrollRuns);
    res.json(runs);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

app.post('/api/payroll-runs/calculate', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!['ADMIN', 'PAYROLL_OFFICER'].includes(req.dbUser.role)) {
      return res.status(403).json({ error: 'Permission denied' });
    }
    const { month, year } = req.body;
    const m = Number(month);
    const y = Number(year);

    // Check duplicate payroll prevention
    const existingRun = await db.select().from(payrollRuns).where(
      and(eq(payrollRuns.month, m), eq(payrollRuns.year, y))
    );

    if (existingRun.length > 0 && existingRun[0].status === 'PAID') {
      return res.status(400).json({ error: 'Payroll for this month has already been finalized and paid.' });
    }

    let runId;
    if (existingRun.length > 0) {
      runId = existingRun[0].id;
      // Clear old payslips for re-calculation
      await db.delete(payslips).where(eq(payslips.payrollRunId, runId));
    } else {
      const [newRun] = await db.insert(payrollRuns).values({
        month: m,
        year: y,
        status: 'DRAFT',
        processedBy: req.dbUser.id
      }).returning();
      runId = newRun.id;
    }

    // Fetch active employees and their salary structures
    const emps = await db.select().from(users).where(eq(users.status, 'ACTIVE'));
    const structures = await db.select().from(salaryStructures);
    const structMap = new Map(structures.map(s => [s.employeeId, s]));

    let totalGrossAll = 0;
    let totalDeductionsAll = 0;
    let totalNetAll = 0;

    for (const emp of emps) {
      const struct = structMap.get(emp.id);
      if (!struct) continue; // Skip if no salary structure configured

      const basic = Number(struct.basicSalary);
      const allowances = Number(struct.housingAllowance) + Number(struct.transportAllowance) + Number(struct.medicalAllowance) + Number(struct.otherAllowances);
      const gross = basic + allowances;

      const deductions = Number(struct.taxDeduction) + Number(struct.providentFund) + Number(struct.insuranceDeduction) + Number(struct.otherDeductions);
      const net = gross - deductions;

      totalGrossAll += gross;
      totalDeductionsAll += deductions;
      totalNetAll += net;

      const breakdown = JSON.stringify({
        basic,
        housing: struct.housingAllowance,
        transport: struct.transportAllowance,
        medical: struct.medicalAllowance,
        otherAllowances: struct.otherAllowances,
        tax: struct.taxDeduction,
        providentFund: struct.providentFund,
        insurance: struct.insuranceDeduction,
        otherDeductions: struct.otherDeductions
      });

      await db.insert(payslips).values({
        payrollRunId: runId,
        employeeId: emp.id,
        basicPay: String(basic),
        totalAllowances: String(allowances),
        totalDeductions: String(deductions),
        grossPay: String(gross),
        netPay: String(net),
        status: 'PENDING',
        breakdownJson: breakdown
      });
    }

    // Update payroll run totals
    const [updatedRun] = await db.update(payrollRuns).set({
      totalGross: String(totalGrossAll),
      totalDeductions: String(totalDeductionsAll),
      totalNet: String(totalNetAll),
      status: 'PROCESSING'
    }).where(eq(payrollRuns.id, runId)).returning();

    res.json({ success: true, payrollRun: updatedRun });
  } catch (error: any) {
    console.error('Error calculating payroll:', error);
    res.status(500).json({ error: error.message || 'Failed to calculate payroll' });
  }
});

app.put('/api/payroll-runs/:id/status', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!['ADMIN', 'PAYROLL_OFFICER'].includes(req.dbUser.role)) {
      return res.status(403).json({ error: 'Permission denied' });
    }
    const runId = Number(req.params.id);
    const { status } = req.body; // 'APPROVED', 'PAID'

    const paymentDate = status === 'PAID' ? new Date().toISOString().split('T')[0] : null;

    const [updated] = await db.update(payrollRuns).set({
      status,
      paymentDate
    }).where(eq(payrollRuns.id, runId)).returning();

    if (status === 'PAID') {
      await db.update(payslips).set({ status: 'PAID' }).where(eq(payslips.payrollRunId, runId));
    }

    res.json(updated);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

app.get('/api/payslips', requireAuth, async (req: AuthRequest, res) => {
  try {
    let query;
    if (req.dbUser.role === 'EMPLOYEE') {
      query = await db.select().from(payslips).where(eq(payslips.employeeId, req.dbUser.id));
    } else {
      query = await db.select().from(payslips);
    }

    const emps = await db.select().from(users);
    const empMap = new Map(emps.map(e => [e.id, e]));

    const result = query.map(p => ({
      ...p,
      employee: empMap.get(p.employeeId) || null
    }));
    res.json(result);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// --- Documents Module ---
app.get('/api/documents', requireAuth, async (req: AuthRequest, res) => {
  try {
    let docs;
    if (req.dbUser.role === 'EMPLOYEE') {
      docs = await db.select().from(documents).where(eq(documents.employeeId, req.dbUser.id));
    } else {
      docs = await db.select().from(documents);
    }
    const emps = await db.select().from(users);
    const empMap = new Map(emps.map(e => [e.id, e]));

    const result = docs.map(d => ({
      ...d,
      employee: empMap.get(d.employeeId) || null
    }));
    res.json(result);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

app.post('/api/documents', requireAuth, async (req: AuthRequest, res) => {
  try {
    const { title, category, fileUrl, employeeId } = req.body;
    const targetEmpId = ['ADMIN', 'HR_MANAGER'].includes(req.dbUser.role) && employeeId ? Number(employeeId) : req.dbUser.id;

    const [doc] = await db.insert(documents).values({
      employeeId: targetEmpId,
      title,
      category: category || 'OTHER',
      fileUrl: fileUrl || 'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?w=400'
    }).returning();
    res.status(201).json(doc);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// Explicit API 404 handler so unmatched API routes return JSON instead of HTML
app.all('/api/*', (req, res) => {
  res.status(404).json({ error: `API endpoint not found: ${req.method} ${req.url}` });
});

// Vite dev server integration
if (process.env.NODE_ENV !== 'production') {
  const { createServer: createViteServer } = await import('vite');
  const vite = await createViteServer({
    server: { middlewareMode: true },
    appType: 'spa',
  });
  app.use(vite.middlewares);
} else {
  const distDir = path.resolve(__dirname, 'dist');
  app.use(express.static(distDir));
  app.get('*', (req, res) => {
    res.sendFile(path.resolve(distDir, 'index.html'));
  });
}

const PORT = 3000;
app.listen(PORT, '0.0.0.0', () => {
  console.log(`PeopleFlow SaaS server running on port ${PORT}`);
});
