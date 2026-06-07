import { useEffect, useMemo, useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useLocation } from "wouter";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import {
  Wallet,
  ArrowDown,
  ArrowUp,
  RotateCw,
  Plus,
  Inbox,
  TrendingUp,
  TrendingDown,
  Calendar,
} from "lucide-react";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";
import { useToast } from "@/hooks/use-toast";
import { queryClient } from "@/lib/queryClient";
import { patientApi } from "@/hooks/use-patient";
import PatientLayout from "./layout";
import HeaderLine from "./header-line";

type Tx = {
  id: string;
  type: "topup" | "consumption" | "refund" | string;
  amount: string | number;
  description?: string;
  createdAt: string;
};

const PRESETS = [50, 100, 200, 500];

function fmtBRL(v: any) {
  const n = Number(v);
  if (!Number.isFinite(n)) return "R$ 0,00";
  return n.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

function txMeta(t: Tx) {
  if (t.type === "consumption") {
    return { Icon: ArrowUp, color: "text-red-600", sign: "−", label: "Utilizado" };
  }
  if (t.type === "refund") {
    return { Icon: RotateCw, color: "text-amber-600", sign: "+", label: "Estorno" };
  }
  return { Icon: ArrowDown, color: "text-emerald-600", sign: "+", label: "Adicionado" };
}

function cleanDescription(d?: string) {
  if (!d) return "";
  return d
    .replace(/\s*-\s*\d{4}-\d{2}-\d{2}\s*$/g, "")
    .trim();
}

export default function PatientCreditosPage() {
  const { toast } = useToast();
  const [location] = useLocation();
  const [open, setOpen] = useState(false);
  const [amount, setAmount] = useState("100");

  const { data, isLoading } = useQuery<{ balance: number; transactions: Tx[] }>({
    queryKey: ["/api/patient-portal/credits"],
  });

  useEffect(() => {
    if (location.includes("topup=success")) {
      toast({ title: "Pagamento confirmado", description: "Seus créditos serão atualizados em alguns instantes." });
      // Webhook may take a moment; refetch the balance shortly after returning.
      queryClient.invalidateQueries({ queryKey: ["/api/patient-portal/credits"] });
      const t = setTimeout(() => queryClient.invalidateQueries({ queryKey: ["/api/patient-portal/credits"] }), 3000);
      return () => clearTimeout(t);
    } else if (location.includes("topup=cancel")) {
      toast({ title: "Pagamento cancelado" });
    }
  }, []); // eslint-disable-line

  const topupMut = useMutation({
    mutationFn: () => patientApi("POST", "/api/patient-portal/credits/topup", { amount: Number(amount) }),
    onSuccess: (data: any) => { window.location.href = data.url; },
    onError: (e: any) => toast({ variant: "destructive", title: "Erro", description: e.message }),
  });

  const txs = data?.transactions || [];
  const stats = useMemo(() => {
    let added = 0;
    let used = 0;
    for (const t of txs) {
      const v = Number(t.amount) || 0;
      if (t.type === "consumption") used += Math.abs(v);
      else added += Math.abs(v);
    }
    return { added, used };
  }, [txs]);

  const grouped = useMemo(() => {
    const map = new Map<string, Tx[]>();
    for (const t of txs) {
      const key = format(new Date(t.createdAt), "MMMM 'de' yyyy", { locale: ptBR });
      if (!map.has(key)) map.set(key, []);
      map.get(key)!.push(t);
    }
    return Array.from(map.entries());
  }, [txs]);

  const amountNum = Number(amount) || 0;
  const amountValid = amountNum >= 20 && amountNum <= 5000;

  return (
    <PatientLayout>
      <div className="space-y-10 py-2">
        {/* Header */}
        <header className="sticky top-14 md:top-0 z-10 -mx-4 md:-mx-8 px-4 md:px-8 pt-4 pb-6 bg-gray-50 relative">
          <HeaderLine />
          <p className="text-sm text-gray-500">Portal do paciente</p>
          <h1 className="text-3xl md:text-4xl font-medium text-gray-700 mt-1 flex items-center gap-3">
            <Wallet className="h-7 w-7 md:h-8 md:w-8 text-[#4a9f91]" />
            <span>Meus créditos</span>
          </h1>
          <p className="text-gray-500 mt-2 text-sm">
            Use seus créditos para pagar consultas futuras de forma rápida.
          </p>
        </header>

        {/* Balance hero */}
        <section className="flex flex-col md:flex-row md:items-end md:justify-between gap-6">
          <div>
            <p className="text-xs uppercase tracking-wider text-gray-500 font-medium">
              Saldo disponível
            </p>
            <p
              data-testid="text-credit-balance"
              className="text-4xl md:text-5xl font-semibold text-gray-900 mt-1 tabular-nums"
            >
              {fmtBRL(data?.balance || 0)}
            </p>
            <div className="flex items-center gap-6 mt-3 text-xs text-gray-500">
              <span className="inline-flex items-center gap-1.5">
                <TrendingUp className="h-3.5 w-3.5 text-emerald-600" />
                <span data-testid="text-total-added">{fmtBRL(stats.added)}</span>
                <span className="text-gray-400">adicionado</span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <TrendingDown className="h-3.5 w-3.5 text-red-600" />
                <span data-testid="text-total-used">{fmtBRL(stats.used)}</span>
                <span className="text-gray-400">utilizado</span>
              </span>
            </div>
          </div>
          <Button
            data-testid="button-open-topup"
            onClick={() => setOpen(true)}
            className="rounded-full bg-[#4a9f91] hover:bg-[#5cc4b3] h-11 px-6 self-start md:self-auto"
          >
            <Plus className="h-4 w-4 mr-2" /> Adicionar créditos
          </Button>
        </section>

        {/* Extrato */}
        <section className="pb-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-xs uppercase tracking-wider text-gray-500 font-medium">
              Extrato
            </h2>
            {txs.length > 0 && (
              <span className="text-xs text-gray-400">
                {txs.length} {txs.length === 1 ? "movimentação" : "movimentações"}
              </span>
            )}
          </div>

          {isLoading ? (
            <div className="space-y-3" data-testid="loading-credits">
              {[0, 1, 2, 3].map((i) => (
                <div key={i} className="flex items-center gap-4 py-4 animate-pulse">
                  <div className="h-9 w-9 rounded-full bg-gray-200" />
                  <div className="flex-1 space-y-2">
                    <div className="h-4 w-1/3 bg-gray-200 rounded" />
                    <div className="h-3 w-1/4 bg-gray-100 rounded" />
                  </div>
                  <div className="h-4 w-16 bg-gray-100 rounded" />
                </div>
              ))}
            </div>
          ) : txs.length === 0 ? (
            <EmptyState />
          ) : (
            <div className="space-y-10">
              {grouped.map(([month, items]) => (
                <div key={month}>
                  <div className="flex items-center gap-2 mb-3">
                    <Calendar className="h-3.5 w-3.5 text-gray-400" />
                    <h3 className="text-xs uppercase tracking-wider text-gray-500 font-medium capitalize">
                      {month}
                    </h3>
                  </div>
                  <ul className="divide-y divide-gray-200 border-t border-gray-200">
                    {items.map((t) => {
                      const meta = txMeta(t);
                      const Icon = meta.Icon;
                      const desc = cleanDescription(t.description) || meta.label;
                      return (
                        <li
                          key={t.id}
                          data-testid={`row-credit-${t.id}`}
                          className="flex items-center gap-3 py-4"
                        >
                          <div
                            className={`h-9 w-9 rounded-full bg-gray-50 flex items-center justify-center shrink-0 ${meta.color}`}
                          >
                            <Icon className="h-4 w-4" />
                          </div>
                          <div className="flex-1 min-w-0">
                            <div className="text-sm text-gray-900 truncate">
                              {desc}
                            </div>
                            <div className="text-xs text-gray-500 mt-0.5">
                              <span className={`${meta.color} font-medium`}>
                                {meta.label}
                              </span>
                              <span className="text-gray-300 mx-1.5">·</span>
                              {format(new Date(t.createdAt), "dd/MM/yyyy 'às' HH:mm", { locale: ptBR })}
                            </div>
                          </div>
                          <div
                            className={`font-medium tabular-nums ${meta.color} shrink-0`}
                            data-testid={`text-amount-${t.id}`}
                          >
                            {meta.sign} {fmtBRL(Math.abs(Number(t.amount) || 0))}
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* Top-up dialog */}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Plus className="h-5 w-5 text-[#4a9f91]" />
              Adicionar créditos
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-5 py-2">
            <div className="space-y-2">
              <Label className="text-xs uppercase tracking-wider text-gray-500 font-medium">
                Valor sugerido
              </Label>
              <div className="grid grid-cols-4 gap-2">
                {PRESETS.map((v) => {
                  const active = amountNum === v;
                  return (
                    <button
                      key={v}
                      type="button"
                      onClick={() => setAmount(String(v))}
                      data-testid={`button-preset-${v}`}
                      className={`rounded-full text-sm py-2 transition-colors border ${
                        active
                          ? "bg-[#4a9f91] text-white border-[#4a9f91]"
                          : "bg-white text-gray-700 border-gray-300 hover:border-[#4a9f91] hover:text-[#4a9f91]"
                      }`}
                    >
                      R$ {v}
                    </button>
                  );
                })}
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="topup-amount" className="text-xs uppercase tracking-wider text-gray-500 font-medium">
                Outro valor
              </Label>
              <div className="relative">
                <span className="absolute left-4 top-1/2 -translate-y-1/2 text-sm text-gray-500">
                  R$
                </span>
                <Input
                  id="topup-amount"
                  data-testid="input-topup-amount"
                  type="number"
                  min={20}
                  max={5000}
                  step={10}
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  className="rounded-full pl-12 h-11 text-base tabular-nums"
                />
              </div>
              <p className="text-xs text-gray-500">
                Mínimo {fmtBRL(20)} · Máximo {fmtBRL(5000)}. Pagamento processado pelo Stripe (PIX ou cartão).
              </p>
            </div>
          </div>
          <DialogFooter className="flex gap-3 sm:flex-row">
            <Button
              variant="outline"
              onClick={() => setOpen(false)}
              className="flex-1 rounded-full"
              data-testid="button-cancel-topup"
            >
              Cancelar
            </Button>
            <Button
              data-testid="button-topup-go"
              onClick={() => topupMut.mutate()}
              disabled={topupMut.isPending || !amountValid}
              className="flex-1 rounded-full bg-[#4a9f91] hover:bg-[#5cc4b3]"
            >
              {topupMut.isPending ? "Redirecionando..." : `Pagar ${amountValid ? fmtBRL(amountNum) : ""}`.trim()}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </PatientLayout>
  );
}

function EmptyState() {
  return (
    <div
      className="flex flex-col items-center justify-center text-center py-16 px-4"
      data-testid="empty-credits"
    >
      <div className="h-14 w-14 rounded-full bg-gray-100 text-gray-400 flex items-center justify-center mb-4">
        <Inbox className="h-7 w-7" />
      </div>
      <h3 className="text-base font-medium text-gray-900">Nenhuma movimentação</h3>
      <p className="text-sm text-gray-500 mt-1 max-w-xs">
        Quando você adicionar ou usar créditos, suas movimentações aparecerão aqui.
      </p>
    </div>
  );
}
