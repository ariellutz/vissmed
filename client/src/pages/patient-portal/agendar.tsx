import { useEffect } from "react";
import { useParams, useLocation } from "wouter";
import { usePatient } from "@/hooks/use-patient";
import PatientLayout from "./layout";

export default function PatientAgendarPage() {
  const params = useParams<{ clinicSlug: string }>();
  const { clinic } = usePatient();
  const [, setLocation] = useLocation();

  useEffect(() => {
    if (clinic?.slug) {
      window.location.href = `/agendar/${clinic.slug}`;
    } else if (params.clinicSlug) {
      window.location.href = `/agendar/${params.clinicSlug}`;
    }
  }, [clinic, params.clinicSlug, setLocation]);

  return (
    <PatientLayout>
      <div className="text-gray-500">Redirecionando para o agendamento...</div>
    </PatientLayout>
  );
}
