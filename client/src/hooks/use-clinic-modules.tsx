import { useQuery } from "@tanstack/react-query";

interface ClinicModules {
  moduleWaitlist: boolean;
  moduleAiTranscription: boolean;
  moduleTelemedicine: boolean;
  moduleAutoConfirmation: boolean;
  moduleOnlinePayments: boolean;
  modulePublicBooking: boolean;
  monthlyCredits: number;
  monthlyPrice: string;
}

export function useClinicModules() {
  const { data, isLoading } = useQuery<ClinicModules>({
    queryKey: ['clinic-modules'],
    queryFn: async () => {
      const response = await fetch('/api/clinic-modules', {
        credentials: 'include',
      });
      if (!response.ok) {
        return {
          moduleWaitlist: true,
          moduleAiTranscription: true,
          moduleTelemedicine: true,
          moduleAutoConfirmation: true,
          moduleOnlinePayments: false,
          modulePublicBooking: true,
          monthlyCredits: 150,
          monthlyPrice: "59.90"
        };
      }
      return response.json();
    },
    staleTime: 1000 * 60 * 5,
  });

  return {
    moduleWaitlist: data?.moduleWaitlist ?? true,
    moduleAiTranscription: data?.moduleAiTranscription ?? true,
    moduleTelemedicine: data?.moduleTelemedicine ?? true,
    moduleAutoConfirmation: data?.moduleAutoConfirmation ?? true,
    moduleOnlinePayments: data?.moduleOnlinePayments ?? false,
    modulePublicBooking: data?.modulePublicBooking ?? true,
    monthlyCredits: data?.monthlyCredits ?? 150,
    monthlyPrice: data?.monthlyPrice ?? "59.90",
    isLoading,
  };
}
