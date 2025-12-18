import type { Express } from "express";
import { createServer, type Server } from "http";
import { storage } from "./storage";
import { insertAppointmentSchema, insertTeamMemberSchema, insertWorkSchedulePresetSchema, insertConvenioSchema } from "@shared/schema";
import { z } from "zod";

export async function registerRoutes(
  httpServer: Server,
  app: Express
): Promise<Server> {
  // Appointment Routes
  
  // GET /api/appointments - List appointments with optional filters
  app.get("/api/appointments", async (req, res) => {
    try {
      const { date, doctor, search } = req.query;
      const appointments = await storage.getAppointments(
        date as string | undefined,
        doctor as string | undefined,
        search as string | undefined
      );
      res.json(appointments);
    } catch (error) {
      console.error("Error fetching appointments:", error);
      res.status(500).json({ error: "Failed to fetch appointments" });
    }
  });

  // GET /api/appointments/:id - Get single appointment
  app.get("/api/appointments/:id", async (req, res) => {
    try {
      const appointment = await storage.getAppointment(req.params.id);
      if (!appointment) {
        return res.status(404).json({ error: "Appointment not found" });
      }
      res.json(appointment);
    } catch (error) {
      console.error("Error fetching appointment:", error);
      res.status(500).json({ error: "Failed to fetch appointment" });
    }
  });

  // POST /api/appointments - Create new appointment
  app.post("/api/appointments", async (req, res) => {
    try {
      const validatedData = insertAppointmentSchema.parse(req.body);
      const appointment = await storage.createAppointment(validatedData);
      res.status(201).json(appointment);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: "Invalid appointment data", details: error.errors });
      }
      console.error("Error creating appointment:", error);
      res.status(500).json({ error: "Failed to create appointment" });
    }
  });

  // PATCH /api/appointments/:id - Update appointment
  app.patch("/api/appointments/:id", async (req, res) => {
    try {
      const appointment = await storage.updateAppointment(req.params.id, req.body);
      if (!appointment) {
        return res.status(404).json({ error: "Appointment not found" });
      }
      res.json(appointment);
    } catch (error) {
      console.error("Error updating appointment:", error);
      res.status(500).json({ error: "Failed to update appointment" });
    }
  });

  // DELETE /api/appointments/:id - Delete appointment
  app.delete("/api/appointments/:id", async (req, res) => {
    try {
      const success = await storage.deleteAppointment(req.params.id);
      if (!success) {
        return res.status(404).json({ error: "Appointment not found" });
      }
      res.status(204).send();
    } catch (error) {
      console.error("Error deleting appointment:", error);
      res.status(500).json({ error: "Failed to delete appointment" });
    }
  });

  // Team Member Routes
  
  // GET /api/team - List team members
  app.get("/api/team", async (req, res) => {
    try {
      const { activeOnly } = req.query;
      const members = await storage.getTeamMembers(activeOnly === 'true');
      res.json(members);
    } catch (error) {
      console.error("Error fetching team members:", error);
      res.status(500).json({ error: "Failed to fetch team members" });
    }
  });

  // GET /api/team/:id - Get single team member
  app.get("/api/team/:id", async (req, res) => {
    try {
      const member = await storage.getTeamMember(req.params.id);
      if (!member) {
        return res.status(404).json({ error: "Team member not found" });
      }
      res.json(member);
    } catch (error) {
      console.error("Error fetching team member:", error);
      res.status(500).json({ error: "Failed to fetch team member" });
    }
  });

  // POST /api/team - Create new team member
  app.post("/api/team", async (req, res) => {
    try {
      const validatedData = insertTeamMemberSchema.parse(req.body);
      const member = await storage.createTeamMember(validatedData);
      res.status(201).json(member);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: "Invalid team member data", details: error.errors });
      }
      console.error("Error creating team member:", error);
      res.status(500).json({ error: "Failed to create team member" });
    }
  });

  // PATCH /api/team/:id - Update team member
  app.patch("/api/team/:id", async (req, res) => {
    try {
      const partialSchema = insertTeamMemberSchema.partial();
      const validatedData = partialSchema.parse(req.body);
      const member = await storage.updateTeamMember(req.params.id, validatedData);
      if (!member) {
        return res.status(404).json({ error: "Team member not found" });
      }
      res.json(member);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: "Invalid team member data", details: error.errors });
      }
      console.error("Error updating team member:", error);
      res.status(500).json({ error: "Failed to update team member" });
    }
  });

  // DELETE /api/team/:id - Delete team member
  app.delete("/api/team/:id", async (req, res) => {
    try {
      const success = await storage.deleteTeamMember(req.params.id);
      if (!success) {
        return res.status(404).json({ error: "Team member not found" });
      }
      res.status(204).send();
    } catch (error) {
      console.error("Error deleting team member:", error);
      res.status(500).json({ error: "Failed to delete team member" });
    }
  });

  // Work Schedule Preset Routes
  
  // GET /api/schedule-presets - List all presets
  app.get("/api/schedule-presets", async (req, res) => {
    try {
      const presets = await storage.getWorkSchedulePresets();
      res.json(presets);
    } catch (error) {
      console.error("Error fetching schedule presets:", error);
      res.status(500).json({ error: "Failed to fetch schedule presets" });
    }
  });

  // POST /api/schedule-presets - Create new preset
  app.post("/api/schedule-presets", async (req, res) => {
    try {
      const validatedData = insertWorkSchedulePresetSchema.parse(req.body);
      const preset = await storage.createWorkSchedulePreset(validatedData);
      res.status(201).json(preset);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: "Invalid preset data", details: error.errors });
      }
      console.error("Error creating schedule preset:", error);
      res.status(500).json({ error: "Failed to create schedule preset" });
    }
  });

  // PATCH /api/schedule-presets/:id - Update preset
  app.patch("/api/schedule-presets/:id", async (req, res) => {
    try {
      const partialSchema = insertWorkSchedulePresetSchema.partial();
      const validatedData = partialSchema.parse(req.body);
      const preset = await storage.updateWorkSchedulePreset(req.params.id, validatedData);
      if (!preset) {
        return res.status(404).json({ error: "Preset not found" });
      }
      res.json(preset);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: "Invalid preset data", details: error.errors });
      }
      console.error("Error updating schedule preset:", error);
      res.status(500).json({ error: "Failed to update schedule preset" });
    }
  });

  // DELETE /api/schedule-presets/:id - Delete preset
  app.delete("/api/schedule-presets/:id", async (req, res) => {
    try {
      const success = await storage.deleteWorkSchedulePreset(req.params.id);
      if (!success) {
        return res.status(404).json({ error: "Preset not found" });
      }
      res.status(204).send();
    } catch (error) {
      console.error("Error deleting schedule preset:", error);
      res.status(500).json({ error: "Failed to delete schedule preset" });
    }
  });

  // Convenio Routes
  
  // GET /api/convenios - List convenios
  app.get("/api/convenios", async (req, res) => {
    try {
      const { activeOnly } = req.query;
      const conveniosList = await storage.getConvenios(activeOnly === 'true');
      res.json(conveniosList);
    } catch (error) {
      console.error("Error fetching convenios:", error);
      res.status(500).json({ error: "Failed to fetch convenios" });
    }
  });

  // GET /api/convenios/:id - Get single convenio
  app.get("/api/convenios/:id", async (req, res) => {
    try {
      const convenio = await storage.getConvenio(req.params.id);
      if (!convenio) {
        return res.status(404).json({ error: "Convenio not found" });
      }
      res.json(convenio);
    } catch (error) {
      console.error("Error fetching convenio:", error);
      res.status(500).json({ error: "Failed to fetch convenio" });
    }
  });

  // POST /api/convenios - Create new convenio
  app.post("/api/convenios", async (req, res) => {
    try {
      const validatedData = insertConvenioSchema.parse(req.body);
      const convenio = await storage.createConvenio(validatedData);
      res.status(201).json(convenio);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: "Invalid convenio data", details: error.errors });
      }
      console.error("Error creating convenio:", error);
      res.status(500).json({ error: "Failed to create convenio" });
    }
  });

  // PATCH /api/convenios/:id - Update convenio
  app.patch("/api/convenios/:id", async (req, res) => {
    try {
      const partialSchema = insertConvenioSchema.partial();
      const validatedData = partialSchema.parse(req.body);
      const convenio = await storage.updateConvenio(req.params.id, validatedData);
      if (!convenio) {
        return res.status(404).json({ error: "Convenio not found" });
      }
      res.json(convenio);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: "Invalid convenio data", details: error.errors });
      }
      console.error("Error updating convenio:", error);
      res.status(500).json({ error: "Failed to update convenio" });
    }
  });

  // DELETE /api/convenios/:id - Delete convenio
  app.delete("/api/convenios/:id", async (req, res) => {
    try {
      const success = await storage.deleteConvenio(req.params.id);
      if (!success) {
        return res.status(404).json({ error: "Convenio not found" });
      }
      res.status(204).send();
    } catch (error) {
      console.error("Error deleting convenio:", error);
      res.status(500).json({ error: "Failed to delete convenio" });
    }
  });

  return httpServer;
}
