import { drizzle } from "drizzle-orm/node-postgres";
import pg from "pg";
import { appointments, users } from "@shared/schema";
import { format, addDays } from "date-fns";

const { Pool } = pg;

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
});

const db = drizzle(pool);

async function seed() {
  console.log("Seeding database...");

  const today = format(new Date(), 'yyyy-MM-dd');
  const tomorrow = format(addDays(new Date(), 1), 'yyyy-MM-dd');
  const dayAfter = format(addDays(new Date(), 2), 'yyyy-MM-dd');

  const sampleAppointments = [
    {
      patientName: "Ana Silva",
      date: today,
      time: "09:00",
      duration: 30,
      type: "consultation",
      status: "arrived",
      doctor: "Dr. Administrador",
      notes: "Primeira consulta - queixa de dor de cabeça frequente"
    },
    {
      patientName: "Carlos Oliveira",
      date: today,
      time: "09:30",
      duration: 30,
      type: "follow-up",
      status: "confirmed",
      doctor: "Dr. Administrador",
      notes: "Retorno para verificar exames"
    },
    {
      patientName: "Mariana Costa",
      date: today,
      time: "10:00",
      duration: 60,
      type: "exam",
      status: "in-progress",
      doctor: "Dr. Administrador",
      notes: "Exame de rotina completo"
    },
    {
      patientName: "Roberto Santos",
      date: today,
      time: "11:00",
      duration: 30,
      type: "consultation",
      status: "scheduled",
      doctor: "Dr. Administrador",
    },
    {
      patientName: "Luciana Ferreira",
      date: today,
      time: "14:00",
      duration: 30,
      type: "consultation",
      status: "scheduled",
      doctor: "Dra. Ana",
    },
    {
      patientName: "Pedro Almeida",
      date: today,
      time: "15:00",
      duration: 45,
      type: "emergency",
      status: "confirmed",
      doctor: "Dr. Carlos",
      notes: "Urgência - dor no peito"
    },
    {
      patientName: "Fernanda Lima",
      date: tomorrow,
      time: "08:00",
      duration: 30,
      type: "consultation",
      status: "scheduled",
      doctor: "Dr. Administrador",
    },
    {
      patientName: "João Mendes",
      date: tomorrow,
      time: "10:00",
      duration: 30,
      type: "follow-up",
      status: "confirmed",
      doctor: "Dra. Ana",
    },
    {
      patientName: "Carla Souza",
      date: dayAfter,
      time: "09:00",
      duration: 60,
      type: "exam",
      status: "scheduled",
      doctor: "Dr. Carlos",
    },
  ];

  try {
    for (const apt of sampleAppointments) {
      await db.insert(appointments).values(apt);
      console.log(`Created appointment for ${apt.patientName}`);
    }

    console.log("Database seeded successfully!");
  } catch (error) {
    console.error("Error seeding database:", error);
  }

  await pool.end();
}

seed();
