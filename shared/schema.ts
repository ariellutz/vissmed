import { sql } from "drizzle-orm";
import { pgTable, text, varchar, integer, timestamp, boolean, decimal } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

export const users = pgTable("users", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  username: text("username").notNull().unique(),
  password: text("password").notNull(),
  name: text("name").notNull(),
  role: text("role").notNull().default('user'),
});

export const insertUserSchema = createInsertSchema(users).omit({
  id: true,
});

export type InsertUser = z.infer<typeof insertUserSchema>;
export type User = typeof users.$inferSelect;

export const appointments = pgTable("appointments", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  patientName: text("patient_name").notNull(),
  patientAvatar: text("patient_avatar"),
  date: text("date").notNull(), // YYYY-MM-DD
  time: text("time").notNull(), // HH:mm
  duration: integer("duration").notNull().default(30),
  type: text("type").notNull(), // consultation, exam, follow-up, emergency
  status: text("status").notNull().default('scheduled'), // scheduled, confirmed, checkin, in-progress, completed, cancelled, no-show
  notes: text("notes"),
  doctor: text("doctor").notNull(),
  specialty: text("specialty"), // specialty of the doctor for this appointment
  paymentType: text("payment_type").default('particular'), // particular or convenio
  paymentStatus: text("payment_status").default('pending'), // pending, paid
  paymentMethod: text("payment_method"), // dinheiro, debito, credito
  paymentAmount: decimal("payment_amount", { precision: 10, scale: 2 }),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const insertAppointmentSchema = createInsertSchema(appointments).omit({
  id: true,
  createdAt: true,
});

export type InsertAppointment = z.infer<typeof insertAppointmentSchema>;
export type Appointment = typeof appointments.$inferSelect;

export const teamMembers = pgTable("team_members", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  name: text("name").notNull(),
  email: text("email"),
  phone: text("phone"),
  specialties: text("specialties").array(),
  crm: text("crm"), // Medical license number
  consultationPrice: decimal("consultation_price", { precision: 10, scale: 2 }).notNull().default('0'),
  clinicPercentage: decimal("clinic_percentage", { precision: 5, scale: 2 }).notNull().default('30'),
  color: text("color").notNull().default('#17a2b8'),
  avatar: text("avatar"),
  isActive: boolean("is_active").notNull().default(true),
  workDays: text("work_days").array(), // Array of days: ['mon', 'tue', 'wed', 'thu', 'fri']
  workHoursStart: text("work_hours_start").default('08:00'),
  workHoursEnd: text("work_hours_end").default('18:00'),
  notes: text("notes"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const insertTeamMemberSchema = createInsertSchema(teamMembers).omit({
  id: true,
  createdAt: true,
});

export type InsertTeamMember = z.infer<typeof insertTeamMemberSchema>;
export type TeamMember = typeof teamMembers.$inferSelect;

export const workSchedulePresets = pgTable("work_schedule_presets", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  name: text("name").notNull(),
  workDays: text("work_days").array(),
  workHoursStart: text("work_hours_start").notNull().default('08:00'),
  workHoursEnd: text("work_hours_end").notNull().default('18:00'),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const insertWorkSchedulePresetSchema = createInsertSchema(workSchedulePresets).omit({
  id: true,
  createdAt: true,
});

export type InsertWorkSchedulePreset = z.infer<typeof insertWorkSchedulePresetSchema>;
export type WorkSchedulePreset = typeof workSchedulePresets.$inferSelect;

export const convenios = pgTable("convenios", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  name: text("name").notNull(),
  code: text("code"), // Internal code for the convenio
  discountPercentage: decimal("discount_percentage", { precision: 5, scale: 2 }).notNull().default('0'),
  contactName: text("contact_name"),
  contactPhone: text("contact_phone"),
  contactEmail: text("contact_email"),
  address: text("address"),
  notes: text("notes"),
  isActive: boolean("is_active").notNull().default(true),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const insertConvenioSchema = createInsertSchema(convenios).omit({
  id: true,
  createdAt: true,
});

export type InsertConvenio = z.infer<typeof insertConvenioSchema>;
export type Convenio = typeof convenios.$inferSelect;
