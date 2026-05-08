import { useEffect, useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useLocation } from "wouter";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Wallet, ArrowDown, ArrowUp, RotateCw } from "lucide-react";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";
import { useToast } from "@/hooks/use-toast";
import { patientApi } from "@/hooks/use-patient";
import PatientLayout from "./layout";

export default function PatientCreditosPage() {
  const { toast } = useToast();
  const [location] = useLocation();
  const [open, setOpen] = useState(false);
  const [amount, setAmount] = useState("100");

  const { data, isLoading } = useQuery<{ balance: number; transactions: any[] }>({
    queryKey: ["/api/patient-portal/credits"],
  });

  useEffect(() => {
    if (location.includes("topup=success")) {
      toast({ title: "Pagamento confirmado", description: "Seus créditos serão atualizados em alguns instantes." });
    } else if (location.includes("topup=cancel")) {
      toast({ title: "Pagamento cancelado" });
    }
  }, []); // eslint-disable-line

  const topupMut = useMutation({
    mutationFn: () => patientApi("POST", "/api/patient-portal/credits/topup", { amount: Number(amount) }),
    onSuccess: (data: any) => { window.location.href = data.url; },
    onError: (e: any) => toast({ variant: "destructive", title: "Erro", description: e.message }),
  });

  return (
    <PatientLayout>
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-semibold text-gray-900">Meus créditos</h1>
            <p className="text-sm text-gray-500">Use seus créditos para pagar consultas futuras.</p>
          </div>
          <Button data-testid="button-open-topup" onClick={() => setOpen(true)} className="rounded-full bg-[#4a9f91] hover:bg-[#5cc4b3]">
            Adicionar créditos
          </Button>
        </div>

        <Card>
          <CardContent className="p-6 flex items-center gap-4">
            <div className="h-14 w-14 rounded-full bg-teal-50 text-[#4a9f91] flex items-center justify-center">
              <Wallet className="h-7 w-7" />
            </div>
            <div>
              <div className="text-xs text-gray-500 uppercase">Saldo disponível</div>
              <div data-testid="text-credit-balance" className="text-3xl font-semibold text-gray-900">
                R$ {(data?.balance || 0).toFixed(2)}
              </div>
            </div>
          </CardContent>
        </Card>

        <div>
          <h2 className="text-sm font-medium text-gray-700 mb-2">Extrato</h2>
          {isLoading ? (
            <div className="text-gray-500">Carregando...</div>
          ) : (data?.transactions.length || 0) === 0 ? (
            <Card><CardContent className="p-4 text-sm text-gray-500">Sem movimentações.</CardContent></Card>
          ) : (
            <div className="space-y-2">
              {data!.transactions.map((t) => {
                const Icon = t.type === "consumption" ? ArrowUp : t.type === "refund" ? RotateCw : ArrowDown;
                const color = t.type === "consumption" ? "text-red-600" : t.type === "refund" ? "text-amber-600" : "text-emerald-600";
                const sign = t.type === "consumption" ? "−" : "+";
                return (
                  <Card key={t.id} data-testid={`row-credit-${t.id}`}>
                    <CardContent className="p-3 flex items-center gap-3">
                      <div className={`h-8 w-8 rounded-full bg-gray-100 flex items-center justify-center ${color}`}>
                        <Icon className="h-4 w-4" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="text-sm text-gray-900 truncate">{t.description || t.type}</div>
                        <div className="text-xs text-gray-500">{format(new Date(t.createdAt), "dd/MM/yyyy HH:mm", { locale: ptBR })}</div>
                      </div>
                      <div className={`font-medium ${color}`}>{sign} R$ {Number(t.amount).toFixed(2)}</div>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          )}
        </div>
      </div>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader><DialogTitle>Adicionar créditos</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <Label>Valor (R$)</Label>
            <Input data-testid="input-topup-amount" type="number" min={20} max={5000} step={10} value={amount} onChange={(e) => setAmount(e.target.value)} />
            <p className="text-xs text-gray-500">Mínimo R$ 20,00 · Máximo R$ 5.000,00. Pagamento processado pelo Stripe (PIX ou cartão).</p>
          </div>
          <DialogFooter className="flex gap-3 sm:flex-row">
            <Button variant="outline" onClick={() => setOpen(false)} className="flex-1 rounded-full">Cancelar</Button>
            <Button data-testid="button-topup-go" onClick={() => topupMut.mutate()} disabled={topupMut.isPending} className="flex-1 rounded-full bg-[#4a9f91] hover:bg-[#5cc4b3]">
              {topupMut.isPending ? "Redirecionando..." : "Pagar"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </PatientLayout>
  );
}
