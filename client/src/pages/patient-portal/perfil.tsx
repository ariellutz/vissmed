import { useEffect, useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { queryClient } from "@/lib/queryClient";
import { patientApi } from "@/hooks/use-patient";
import PatientLayout from "./layout";
import HeaderLine from "./header-line";
import patientIcon from "@assets/image_1778260794312.png";

export default function PatientPerfilPage() {
  const { toast } = useToast();
  const { data: me } = useQuery<any>({ queryKey: ["/api/patient-portal/me"] });
  const [form, setForm] = useState<any>({});
  useEffect(() => {
    if (me) setForm({
      phone: me.phone || "", address: me.address || "", addressNumber: me.addressNumber || "",
      city: me.city || "", state: me.state || "", cep: me.cep || "",
    });
  }, [me]);

  const saveMut = useMutation({
    mutationFn: () => patientApi("PATCH", "/api/patient-portal/me", form),
    onSuccess: () => {
      toast({ title: "Dados atualizados" });
      queryClient.invalidateQueries({ queryKey: ["/api/patient-portal/me"] });
    },
    onError: (e: any) => toast({ variant: "destructive", title: "Erro", description: e.message }),
  });

  const [creds, setCreds] = useState({ currentPassword: "", newUsername: "", newPassword: "" });
  const credsMut = useMutation({
    mutationFn: () => patientApi("PATCH", "/api/patient-portal/me/credentials", creds),
    onSuccess: () => {
      toast({ title: "Credenciais atualizadas" });
      setCreds({ currentPassword: "", newUsername: "", newPassword: "" });
      queryClient.invalidateQueries({ queryKey: ["/api/patient-portal/me"] });
    },
    onError: (e: any) => toast({ variant: "destructive", title: "Erro", description: e.message }),
  });

  return (
    <PatientLayout>
      <div className="space-y-6">
        <header className="sticky top-14 md:top-0 z-10 -mx-4 md:-mx-8 px-4 md:px-8 pt-4 pb-6 bg-gray-50 relative">
          <HeaderLine />
          <p className="text-sm text-gray-500">Portal do paciente</p>
          <h1 className="text-3xl md:text-4xl font-medium text-gray-700 mt-1 flex items-center gap-3">
            <span
              aria-hidden="true"
              className="h-7 w-7 md:h-8 md:w-8 bg-[#4a9f91] inline-block shrink-0"
              style={{
                WebkitMaskImage: `url(${patientIcon})`,
                maskImage: `url(${patientIcon})`,
                WebkitMaskRepeat: "no-repeat",
                maskRepeat: "no-repeat",
                WebkitMaskPosition: "center",
                maskPosition: "center",
                WebkitMaskSize: "contain",
                maskSize: "contain",
              }}
            />
            <span>Meu perfil</span>
          </h1>
        </header>

        <Card>
          <CardContent className="p-5 space-y-4">
            <h2 className="font-medium text-gray-800">Dados pessoais</h2>
            <div className="grid md:grid-cols-2 gap-4">
              <Field label="Nome" value={me?.name || ""} readOnly />
              <Field label="CPF" value={me?.cpf || ""} readOnly />
              <Field label="E-mail (login)" value={me?.portalEmail || ""} readOnly />
              <Field label="Usuário" value={me?.portalUsername || ""} readOnly />
            </div>
            <div className="grid md:grid-cols-2 gap-4">
              <Field label="Telefone" value={form.phone || ""} onChange={(v: string) => setForm({ ...form, phone: v })} testid="input-phone" />
              <Field label="CEP" value={form.cep || ""} onChange={(v: string) => setForm({ ...form, cep: v })} testid="input-cep" />
              <Field label="Endereço" value={form.address || ""} onChange={(v: string) => setForm({ ...form, address: v })} testid="input-address" />
              <Field label="Número" value={form.addressNumber || ""} onChange={(v: string) => setForm({ ...form, addressNumber: v })} testid="input-addressNumber" />
              <Field label="Cidade" value={form.city || ""} onChange={(v: string) => setForm({ ...form, city: v })} testid="input-city" />
              <Field label="UF" value={form.state || ""} onChange={(v: string) => setForm({ ...form, state: v })} testid="input-state" />
            </div>
            <div className="flex justify-end">
              <Button data-testid="button-save-profile" onClick={() => saveMut.mutate()} disabled={saveMut.isPending} className="rounded-full bg-[#4a9f91] hover:bg-[#5cc4b3]">
                Salvar alterações
              </Button>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-5 space-y-4">
            <h2 className="font-medium text-gray-800">Alterar usuário ou senha</h2>
            <div className="grid md:grid-cols-2 gap-4">
              <Field label="Senha atual" type="password" value={creds.currentPassword} onChange={(v: string) => setCreds({ ...creds, currentPassword: v })} testid="input-current-password" />
              <Field label="Novo usuário (opcional)" value={creds.newUsername} onChange={(v: string) => setCreds({ ...creds, newUsername: v.toLowerCase() })} testid="input-new-username" />
              <div className="flex items-end gap-3 md:col-span-2">
                <div className="flex-1 min-w-0">
                  <Field label="Nova senha (opcional)" type="password" value={creds.newPassword} onChange={(v: string) => setCreds({ ...creds, newPassword: v })} testid="input-new-password" />
                </div>
                <Button data-testid="button-save-credentials" onClick={() => credsMut.mutate()} disabled={credsMut.isPending} className="rounded-full bg-[#4a9f91] hover:bg-[#5cc4b3] shrink-0 h-10">
                  Atualizar credenciais
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </PatientLayout>
  );
}

function Field({ label, value, onChange, readOnly, type, testid }: any) {
  return (
    <div className="space-y-1.5">
      <Label className="text-xs">{label}</Label>
      <Input data-testid={testid} type={type || "text"} value={value} readOnly={readOnly} onChange={(e) => onChange?.(e.target.value)} className={readOnly ? "bg-gray-50" : ""} />
    </div>
  );
}
