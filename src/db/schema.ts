import { relations } from 'drizzle-orm';
import { integer, pgTable, serial, text, timestamp, numeric, boolean } from 'drizzle-orm/pg-core';

export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  uid: text('uid').notNull().unique(), // Firebase Auth UID
  email: text('email').notNull().unique(),
  name: text('name').notNull(),
  role: text('role').notNull().default('EMPLOYEE'), // ADMIN, HR_MANAGER, PAYROLL_OFFICER, EMPLOYEE
  departmentId: integer('department_id'),
  designationId: integer('designation_id'),
  avatarUrl: text('avatar_url'),
  phone: text('phone'),
  status: text('status').notNull().default('ACTIVE'), // ACTIVE, ON_LEAVE, TERMINATED
  createdAt: timestamp('created_at').defaultNow(),
});

export const departments = pgTable('departments', {
  id: serial('id').primaryKey(),
  name: text('name').notNull().unique(),
  description: text('description'),
  budget: numeric('budget', { precision: 12, scale: 2 }).default('0'),
  headId: integer('head_id'),
  createdAt: timestamp('created_at').defaultNow(),
});

export const designations = pgTable('designations', {
  id: serial('id').primaryKey(),
  name: text('name').notNull(),
  departmentId: integer('department_id').references(() => departments.id),
  level: text('level').default('Mid'), // Junior, Mid, Senior, Lead, Executive
  createdAt: timestamp('created_at').defaultNow(),
});

export const salaryStructures = pgTable('salary_structures', {
  id: serial('id').primaryKey(),
  employeeId: integer('employee_id').references(() => users.id).notNull().unique(),
  basicSalary: numeric('basic_salary', { precision: 10, scale: 2 }).notNull().default('0'),
  housingAllowance: numeric('housing_allowance', { precision: 10, scale: 2 }).default('0'),
  transportAllowance: numeric('transport_allowance', { precision: 10, scale: 2 }).default('0'),
  medicalAllowance: numeric('medical_allowance', { precision: 10, scale: 2 }).default('0'),
  otherAllowances: numeric('other_allowances', { precision: 10, scale: 2 }).default('0'),
  taxDeduction: numeric('tax_deduction', { precision: 10, scale: 2 }).default('0'),
  providentFund: numeric('provident_fund', { precision: 10, scale: 2 }).default('0'),
  insuranceDeduction: numeric('insurance_deduction', { precision: 10, scale: 2 }).default('0'),
  otherDeductions: numeric('other_deductions', { precision: 10, scale: 2 }).default('0'),
  effectiveDate: text('effective_date'),
  createdAt: timestamp('created_at').defaultNow(),
});

export const attendance = pgTable('attendance', {
  id: serial('id').primaryKey(),
  employeeId: integer('employee_id').references(() => users.id).notNull(),
  date: text('date').notNull(), // YYYY-MM-DD
  checkIn: text('check_in'),
  checkOut: text('check_out'),
  status: text('status').notNull().default('PRESENT'), // PRESENT, ABSENT, HALF_DAY, LATE
  workHours: numeric('work_hours', { precision: 4, scale: 2 }).default('8'),
  overtimeHours: numeric('overtime_hours', { precision: 4, scale: 2 }).default('0'),
  notes: text('notes'),
  createdAt: timestamp('created_at').defaultNow(),
});

export const shifts = pgTable('shifts', {
  id: serial('id').primaryKey(),
  name: text('name').notNull(),
  startTime: text('start_time').notNull(), // 09:00
  endTime: text('end_time').notNull(), // 17:00
  description: text('description'),
  createdAt: timestamp('created_at').defaultNow(),
});

export const employeeShifts = pgTable('employee_shifts', {
  id: serial('id').primaryKey(),
  employeeId: integer('employee_id').references(() => users.id).notNull(),
  shiftId: integer('shift_id').references(() => shifts.id).notNull(),
  effectiveDate: text('effective_date'),
});

export const leaveRequests = pgTable('leave_requests', {
  id: serial('id').primaryKey(),
  employeeId: integer('employee_id').references(() => users.id).notNull(),
  leaveType: text('leave_type').notNull(), // ANNUAL, SICK, CASUAL, MATERNITY, UNPAID
  startDate: text('start_date').notNull(),
  endDate: text('end_date').notNull(),
  totalDays: integer('total_days').notNull(),
  reason: text('reason'),
  status: text('status').notNull().default('PENDING'), // PENDING, APPROVED, REJECTED
  approvedBy: integer('approved_by').references(() => users.id),
  createdAt: timestamp('created_at').defaultNow(),
});

export const holidays = pgTable('holidays', {
  id: serial('id').primaryKey(),
  name: text('name').notNull(),
  date: text('date').notNull(), // YYYY-MM-DD
  description: text('description'),
  isRecurring: boolean('is_recurring').default(false),
  createdAt: timestamp('created_at').defaultNow(),
});

export const payrollRuns = pgTable('payroll_runs', {
  id: serial('id').primaryKey(),
  month: integer('month').notNull(), // 1-12
  year: integer('year').notNull(), // 2026
  status: text('status').notNull().default('DRAFT'), // DRAFT, PROCESSING, APPROVED, PAID
  totalGross: numeric('total_gross', { precision: 12, scale: 2 }).default('0'),
  totalDeductions: numeric('total_deductions', { precision: 12, scale: 2 }).default('0'),
  totalNet: numeric('total_net', { precision: 12, scale: 2 }).default('0'),
  processedBy: integer('processed_by').references(() => users.id),
  paymentDate: text('payment_date'),
  createdAt: timestamp('created_at').defaultNow(),
});

export const payslips = pgTable('payslips', {
  id: serial('id').primaryKey(),
  payrollRunId: integer('payroll_run_id').references(() => payrollRuns.id).notNull(),
  employeeId: integer('employee_id').references(() => users.id).notNull(),
  basicPay: numeric('basic_pay', { precision: 10, scale: 2 }).notNull(),
  totalAllowances: numeric('total_allowances', { precision: 10, scale: 2 }).default('0'),
  totalDeductions: numeric('total_deductions', { precision: 10, scale: 2 }).default('0'),
  grossPay: numeric('gross_pay', { precision: 10, scale: 2 }).notNull(),
  netPay: numeric('net_pay', { precision: 10, scale: 2 }).notNull(),
  status: text('status').notNull().default('PENDING'), // PENDING, PAID
  breakdownJson: text('breakdown_json'), // JSON string of allowances & deductions
  createdAt: timestamp('created_at').defaultNow(),
});

export const documents = pgTable('documents', {
  id: serial('id').primaryKey(),
  employeeId: integer('employee_id').references(() => users.id).notNull(),
  title: text('title').notNull(),
  category: text('category').notNull().default('OTHER'), // CONTRACT, TAX, ID, CERTIFICATE, OTHER
  fileUrl: text('file_url').notNull(),
  uploadedAt: timestamp('uploaded_at').defaultNow(),
});

export const auditLogs = pgTable('audit_logs', {
  id: serial('id').primaryKey(),
  userId: integer('user_id').references(() => users.id),
  action: text('action').notNull(),
  entity: text('entity').notNull(),
  entityId: integer('entity_id'),
  details: text('details'),
  timestamp: timestamp('timestamp').defaultNow(),
});

// Relations
export const usersRelations = relations(users, ({ one, many }) => ({
  department: one(departments, {
    fields: [users.departmentId],
    references: [departments.id],
  }),
  designation: one(designations, {
    fields: [users.designationId],
    references: [designations.id],
  }),
  salaryStructure: one(salaryStructures, {
    fields: [users.id],
    references: [salaryStructures.employeeId],
  }),
  attendanceRecords: many(attendance),
  leaveRequests: many(leaveRequests),
  payslips: many(payslips),
  documents: many(documents),
  auditLogs: many(auditLogs),
}));

export const departmentsRelations = relations(departments, ({ many }) => ({
  employees: many(users),
  designations: many(designations),
}));

export const designationsRelations = relations(designations, ({ one, many }) => ({
  department: one(departments, {
    fields: [designations.departmentId],
    references: [departments.id],
  }),
  employees: many(users),
}));

export const payrollRunsRelations = relations(payrollRuns, ({ many }) => ({
  payslips: many(payslips),
}));

export const payslipsRelations = relations(payslips, ({ one }) => ({
  payrollRun: one(payrollRuns, {
    fields: [payslips.payrollRunId],
    references: [payrollRuns.id],
  }),
  employee: one(users, {
    fields: [payslips.employeeId],
    references: [users.id],
  }),
}));
