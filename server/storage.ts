import { drizzle } from "drizzle-orm/node-postgres";
import pg from "pg";
import { eq, and, ilike, inArray, sql } from "drizzle-orm";
import { 
  type User, 
  type InsertUser, 
  type Appointment, 
  type InsertAppointment,
  type TeamMember,
  type InsertTeamMember,
  type WorkSchedulePreset,
  type InsertWorkSchedulePreset,
  type Convenio,
  type InsertConvenio,
  users,
  appointments,
  teamMembers,
  workSchedulePresets,
  convenios
} from "@shared/schema";

const { Pool } = pg;

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
});

const db = drizzle(pool);

export interface IStorage {
  // User methods
  getUser(id: string): Promise<User | undefined>;
  getUserByUsername(username: string): Promise<User | undefined>;
  createUser(user: InsertUser): Promise<User>;
  
  // Appointment methods
  getAppointments(date?: string, doctor?: string, search?: string): Promise<Appointment[]>;
  getAppointment(id: string): Promise<Appointment | undefined>;
  createAppointment(appointment: InsertAppointment): Promise<Appointment>;
  updateAppointment(id: string, appointment: Partial<InsertAppointment>): Promise<Appointment | undefined>;
  deleteAppointment(id: string): Promise<boolean>;
  markNoShowAppointments(minutesOverdue: number): Promise<number>;

  // Team member methods
  getTeamMembers(activeOnly?: boolean): Promise<TeamMember[]>;
  getTeamMember(id: string): Promise<TeamMember | undefined>;
  createTeamMember(member: InsertTeamMember): Promise<TeamMember>;
  updateTeamMember(id: string, member: Partial<InsertTeamMember>): Promise<TeamMember | undefined>;
  deleteTeamMember(id: string): Promise<boolean>;

  // Work schedule preset methods
  getWorkSchedulePresets(): Promise<WorkSchedulePreset[]>;
  getWorkSchedulePreset(id: string): Promise<WorkSchedulePreset | undefined>;
  createWorkSchedulePreset(preset: InsertWorkSchedulePreset): Promise<WorkSchedulePreset>;
  updateWorkSchedulePreset(id: string, preset: Partial<InsertWorkSchedulePreset>): Promise<WorkSchedulePreset | undefined>;
  deleteWorkSchedulePreset(id: string): Promise<boolean>;

  // Convenio methods
  getConvenios(activeOnly?: boolean): Promise<Convenio[]>;
  getConvenio(id: string): Promise<Convenio | undefined>;
  createConvenio(convenio: InsertConvenio): Promise<Convenio>;
  updateConvenio(id: string, convenio: Partial<InsertConvenio>): Promise<Convenio | undefined>;
  deleteConvenio(id: string): Promise<boolean>;
}

export class DatabaseStorage implements IStorage {
  // User methods
  async getUser(id: string): Promise<User | undefined> {
    const result = await db.select().from(users).where(eq(users.id, id));
    return result[0];
  }

  async getUserByUsername(username: string): Promise<User | undefined> {
    const result = await db.select().from(users).where(eq(users.username, username));
    return result[0];
  }

  async createUser(insertUser: InsertUser): Promise<User> {
    const result = await db.insert(users).values(insertUser).returning();
    return result[0];
  }

  // Appointment methods
  async getAppointments(date?: string, doctor?: string, search?: string): Promise<Appointment[]> {
    let query = db.select().from(appointments);
    
    const conditions = [];
    if (date) {
      conditions.push(eq(appointments.date, date));
    }
    if (doctor) {
      conditions.push(eq(appointments.doctor, doctor));
    }
    if (search) {
      conditions.push(ilike(appointments.patientName, `%${search}%`));
    }
    
    if (conditions.length > 0) {
      query = query.where(and(...conditions)) as any;
    }
    
    return await query;
  }

  async getAppointment(id: string): Promise<Appointment | undefined> {
    const result = await db.select().from(appointments).where(eq(appointments.id, id));
    return result[0];
  }

  async createAppointment(insertAppointment: InsertAppointment): Promise<Appointment> {
    const result = await db.insert(appointments).values(insertAppointment).returning();
    return result[0];
  }

  async updateAppointment(id: string, updateData: Partial<InsertAppointment>): Promise<Appointment | undefined> {
    const result = await db
      .update(appointments)
      .set(updateData)
      .where(eq(appointments.id, id))
      .returning();
    return result[0];
  }

  async deleteAppointment(id: string): Promise<boolean> {
    const result = await db.delete(appointments).where(eq(appointments.id, id)).returning();
    return result.length > 0;
  }

  async markNoShowAppointments(minutesOverdue: number): Promise<number> {
    // Use Brazil timezone (UTC-3) for consistent date/time comparison
    const now = new Date();
    const brazilOffset = -3 * 60; // UTC-3 in minutes
    const localNow = new Date(now.getTime() + (brazilOffset - now.getTimezoneOffset()) * 60 * 1000);
    const cutoffTime = new Date(localNow.getTime() - minutesOverdue * 60 * 1000);
    
    const year = cutoffTime.getFullYear();
    const month = String(cutoffTime.getMonth() + 1).padStart(2, '0');
    const day = String(cutoffTime.getDate()).padStart(2, '0');
    const hours = String(cutoffTime.getHours()).padStart(2, '0');
    const minutes = String(cutoffTime.getMinutes()).padStart(2, '0');
    
    const cutoffDate = `${year}-${month}-${day}`;
    const cutoffHour = `${hours}:${minutes}`;

    const result = await db
      .update(appointments)
      .set({ status: 'no-show' })
      .where(
        and(
          inArray(appointments.status, ['scheduled', 'confirmed']),
          sql`(${appointments.date} < ${cutoffDate} OR (${appointments.date} = ${cutoffDate} AND ${appointments.time} <= ${cutoffHour}))`
        )
      )
      .returning();
    
    return result.length;
  }

  // Team member methods
  async getTeamMembers(activeOnly?: boolean): Promise<TeamMember[]> {
    if (activeOnly) {
      return await db.select().from(teamMembers).where(eq(teamMembers.isActive, true));
    }
    return await db.select().from(teamMembers);
  }

  async getTeamMember(id: string): Promise<TeamMember | undefined> {
    const result = await db.select().from(teamMembers).where(eq(teamMembers.id, id));
    return result[0];
  }

  async createTeamMember(insertMember: InsertTeamMember): Promise<TeamMember> {
    const result = await db.insert(teamMembers).values(insertMember).returning();
    return result[0];
  }

  async updateTeamMember(id: string, updateData: Partial<InsertTeamMember>): Promise<TeamMember | undefined> {
    const result = await db
      .update(teamMembers)
      .set(updateData)
      .where(eq(teamMembers.id, id))
      .returning();
    return result[0];
  }

  async deleteTeamMember(id: string): Promise<boolean> {
    const result = await db.delete(teamMembers).where(eq(teamMembers.id, id)).returning();
    return result.length > 0;
  }

  // Work schedule preset methods
  async getWorkSchedulePresets(): Promise<WorkSchedulePreset[]> {
    return await db.select().from(workSchedulePresets);
  }

  async getWorkSchedulePreset(id: string): Promise<WorkSchedulePreset | undefined> {
    const result = await db.select().from(workSchedulePresets).where(eq(workSchedulePresets.id, id));
    return result[0];
  }

  async createWorkSchedulePreset(insertPreset: InsertWorkSchedulePreset): Promise<WorkSchedulePreset> {
    const result = await db.insert(workSchedulePresets).values(insertPreset).returning();
    return result[0];
  }

  async updateWorkSchedulePreset(id: string, updateData: Partial<InsertWorkSchedulePreset>): Promise<WorkSchedulePreset | undefined> {
    const result = await db
      .update(workSchedulePresets)
      .set(updateData)
      .where(eq(workSchedulePresets.id, id))
      .returning();
    return result[0];
  }

  async deleteWorkSchedulePreset(id: string): Promise<boolean> {
    const result = await db.delete(workSchedulePresets).where(eq(workSchedulePresets.id, id)).returning();
    return result.length > 0;
  }

  // Convenio methods
  async getConvenios(activeOnly?: boolean): Promise<Convenio[]> {
    if (activeOnly) {
      return await db.select().from(convenios).where(eq(convenios.isActive, true));
    }
    return await db.select().from(convenios);
  }

  async getConvenio(id: string): Promise<Convenio | undefined> {
    const result = await db.select().from(convenios).where(eq(convenios.id, id));
    return result[0];
  }

  async createConvenio(insertConvenio: InsertConvenio): Promise<Convenio> {
    const result = await db.insert(convenios).values(insertConvenio).returning();
    return result[0];
  }

  async updateConvenio(id: string, updateData: Partial<InsertConvenio>): Promise<Convenio | undefined> {
    const result = await db
      .update(convenios)
      .set(updateData)
      .where(eq(convenios.id, id))
      .returning();
    return result[0];
  }

  async deleteConvenio(id: string): Promise<boolean> {
    const result = await db.delete(convenios).where(eq(convenios.id, id)).returning();
    return result.length > 0;
  }
}

export const storage = new DatabaseStorage();
