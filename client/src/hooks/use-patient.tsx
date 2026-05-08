import { createContext, ReactNode, useContext, useEffect, useState, useCallback } from "react";
import { useLocation, useParams } from "wouter";

export type PatientUser = {
  id: string;
  name: string;
  portalUsername: string | null;
  portalEmail: string | null;
};

export type PatientClinic = {
  id: string;
  name: string;
  slug: string | null;
  logo: string | null;
  moduleTelemedicine: boolean | null;
  moduleOnlinePayments: boolean | null;
};

type Ctx = {
  patient: PatientUser | null;
  clinic: PatientClinic | null;
  isLoading: boolean;
  refresh: () => Promise<void>;
  logout: () => Promise<void>;
};

const PatientCtx = createContext<Ctx | undefined>(undefined);

export function PatientProvider({ children }: { children: ReactNode }) {
  const [patient, setPatient] = useState<PatientUser | null>(null);
  const [clinic, setClinic] = useState<PatientClinic | null>(null);
  const [isLoading, setLoading] = useState(true);
  const [, setLocation] = useLocation();

  const refresh = useCallback(async () => {
    try {
      const r = await fetch("/api/patient-portal/auth/me", { credentials: "include" });
      if (r.ok) {
        const data = await r.json();
        setPatient(data.patient);
        setClinic(data.clinic);
      } else {
        setPatient(null);
        setClinic(null);
      }
    } catch {
      setPatient(null);
      setClinic(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { refresh(); }, [refresh]);

  const logout = useCallback(async () => {
    await fetch("/api/patient-portal/auth/logout", { method: "POST", credentials: "include" });
    setPatient(null);
    const slug = clinic?.slug || clinic?.id || "";
    setLocation(slug ? `/p/${slug}` : "/");
  }, [clinic, setLocation]);

  return (
    <PatientCtx.Provider value={{ patient, clinic, isLoading, refresh, logout }}>
      {children}
    </PatientCtx.Provider>
  );
}

export function usePatient() {
  const ctx = useContext(PatientCtx);
  if (!ctx) throw new Error("usePatient must be used inside PatientProvider");
  return ctx;
}

export async function patientApi(method: string, url: string, body?: any): Promise<any> {
  const r = await fetch(url, {
    method,
    headers: body ? { "Content-Type": "application/json" } : {},
    body: body ? JSON.stringify(body) : undefined,
    credentials: "include",
  });
  const text = await r.text();
  let data: any = null;
  try { data = text ? JSON.parse(text) : null; } catch { data = text; }
  if (!r.ok) {
    const msg = (data && typeof data === "object" && data.error) || `Erro ${r.status}`;
    throw new Error(msg);
  }
  return data;
}
