import { useQuery } from "@tanstack/react-query";
import { useParams } from "wouter";
import { usePatient } from "@/hooks/use-patient";
import PatientLayout from "./layout";
import PublicBookingPage from "../public-booking";
import { Loader2 } from "lucide-react";

export default function PatientAgendarPage() {
  const params = useParams<{ clinicSlug: string }>();
  const { clinic } = usePatient();
  const slug = clinic?.slug || params.clinicSlug;

  const { data: me, isLoading } = useQuery<any>({
    queryKey: ["/api/patient-portal/me"],
  });

  return (
    <PatientLayout>
      <div className="-mx-4 md:-mx-8 -my-6">
        {isLoading || !slug ? (
          <div className="flex items-center justify-center py-20 text-gray-500">
            <Loader2 className="h-5 w-5 animate-spin mr-2" /> Carregando...
          </div>
        ) : (
          <PublicBookingPage
            clinicSlug={slug}
            embedded
            prefilled={{
              name: me?.name,
              phone: me?.phone,
              cpf: me?.cpf,
              birthDate: me?.birthDate,
            }}
          />
        )}
      </div>
    </PatientLayout>
  );
}
