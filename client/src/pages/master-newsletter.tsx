import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Link } from "wouter";
import { useState } from "react";
import { useAuth } from "@/hooks/use-auth";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
  DialogDescription,
} from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import logoVissmed from "@/assets/vissmed-pocket-logo.png";
import {
  ArrowLeft,
  Download,
  Mail,
  Send,
  Trash2,
  UserCheck,
  UserX,
  Users,
  LogOut,
} from "lucide-react";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";

interface Subscriber {
  id: string;
  email: string;
  status: "active" | "unsubscribed";
  source: string;
  createdAt: string;
}

interface ListResponse {
  subscribers: Subscriber[];
  total: number;
  active: number;
}

export default function MasterNewsletterPage() {
  const { logout } = useAuth();
  const qc = useQueryClient();
  const [campaignOpen, setCampaignOpen] = useState(false);
  const [subject, setSubject] = useState("");
  const [body, setBody] = useState("");

  const { data, isLoading } = useQuery<ListResponse>({
    queryKey: ["/api/newsletter/subscribers"],
  });

  const deleteMut = useMutation({
    mutationFn: async (id: string) => {
      const res = await fetch(`/api/newsletter/subscribers/${id}`, {
        method: "DELETE",
        credentials: "include",
      });
      if (!res.ok) throw new Error("Erro ao excluir");
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["/api/newsletter/subscribers"] });
      toast.success("Inscrito removido");
    },
    onError: () => toast.error("Erro ao remover"),
  });

  const toggleMut = useMutation({
    mutationFn: async ({ id, status }: { id: string; status: string }) => {
      const res = await fetch(`/api/newsletter/subscribers/${id}`, {
        method: "PATCH",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      });
      if (!res.ok) throw new Error("Erro");
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["/api/newsletter/subscribers"] });
    },
  });

  const sendMut = useMutation({
    mutationFn: async () => {
      const res = await fetch(`/api/newsletter/send`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ subject, body }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Erro");
      return json;
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const subscribers = data?.subscribers ?? [];

  return (
    <div className="min-h-screen bg-gray-100">
      <header className="bg-[#4a9f91] text-white shadow-lg sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-4 md:px-6">
          <div className="flex justify-between items-center h-16">
            <div className="flex items-center gap-3">
              <img src={logoVissmed} alt="Vissmed" className="h-12 w-auto brightness-0 invert" />
            </div>
            <div className="flex items-center gap-2">
              <Link href="/master/dashboard">
                <Button
                  variant="ghost"
                  className="text-white hover:bg-[#5cc4b3] rounded-full"
                  data-testid="button-back-master"
                >
                  <ArrowLeft className="w-4 h-4 mr-2" />
                  Painel Master
                </Button>
              </Link>
              <Button
                variant="ghost"
                className="text-white hover:bg-[#5cc4b3] rounded-full"
                onClick={logout}
                data-testid="button-logout"
              >
                <LogOut className="w-4 h-4 mr-2" />
                Sair
              </Button>
            </div>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 md:px-6 py-8">
        <div className="flex justify-between items-center mb-8 flex-wrap gap-3">
          <h1 className="text-sm md:text-2xl font-bold text-[#5e6776] flex items-center gap-2">
            <Mail className="h-4 w-4 md:h-6 md:w-6 text-[#4a9f91]" />
            Newsletter
          </h1>
          <div className="flex items-center gap-2">
            <a
              href="/api/newsletter/export.csv"
              className="inline-flex items-center gap-2 px-4 py-2 rounded-full text-sm border border-gray-200 bg-white hover:bg-gray-50"
              data-testid="button-export-csv"
            >
              <Download className="w-4 h-4" />
              Exportar CSV
            </a>
            <Button
              className="rounded-full bg-[#4a9f91] hover:bg-[#5cc4b3]"
              onClick={() => setCampaignOpen(true)}
              data-testid="button-new-campaign"
            >
              <Send className="w-4 h-4 mr-2" />
              Nova campanha
            </Button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
          <div className="bg-white rounded-lg shadow p-6">
            <div className="flex items-center gap-4">
              <Users className="w-6 h-6 text-[#4a9f91]" />
              <div>
                <p className="text-sm text-gray-500">Total de inscritos</p>
                <p className="text-2xl font-bold text-gray-900" data-testid="text-total">
                  {data?.total ?? 0}
                </p>
              </div>
            </div>
          </div>
          <div className="bg-white rounded-lg shadow p-6">
            <div className="flex items-center gap-4">
              <UserCheck className="w-6 h-6 text-[#4a9f91]" />
              <div>
                <p className="text-sm text-gray-500">Ativos</p>
                <p className="text-2xl font-bold text-gray-900" data-testid="text-active">
                  {data?.active ?? 0}
                </p>
              </div>
            </div>
          </div>
          <div className="bg-white rounded-lg shadow p-6">
            <div className="flex items-center gap-4">
              <UserX className="w-6 h-6 text-[#4a9f91]" />
              <div>
                <p className="text-sm text-gray-500">Descadastrados</p>
                <p className="text-2xl font-bold text-gray-900" data-testid="text-unsub">
                  {(data?.total ?? 0) - (data?.active ?? 0)}
                </p>
              </div>
            </div>
          </div>
        </div>

        <div className="bg-white rounded-lg shadow">
          <div className="px-6 py-4 border-b">
            <h2 className="text-lg font-semibold text-gray-900">Inscritos</h2>
          </div>
          {isLoading ? (
            <div className="p-8 text-center text-gray-500">Carregando…</div>
          ) : subscribers.length === 0 ? (
            <div className="p-8 text-center text-gray-500">
              Nenhum inscrito ainda. Quando alguém se cadastrar pelo rodapé do site, aparecerá aqui.
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>E-mail</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Origem</TableHead>
                  <TableHead>Inscrito em</TableHead>
                  <TableHead className="text-right">Ações</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {subscribers.map((s) => (
                  <TableRow key={s.id} data-testid={`row-sub-${s.id}`}>
                    <TableCell className="font-medium">{s.email}</TableCell>
                    <TableCell>
                      {s.status === "active" ? (
                        <span className="text-xs text-[#4a9f91] font-medium">Ativo</span>
                      ) : (
                        <span className="text-xs text-gray-400 font-medium">Descadastrado</span>
                      )}
                    </TableCell>
                    <TableCell className="text-sm text-gray-500">{s.source}</TableCell>
                    <TableCell className="text-sm text-gray-500 tabular-nums">
                      {format(new Date(s.createdAt), "dd/MM/yyyy HH:mm", { locale: ptBR })}
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex items-center justify-end gap-2">
                        <Button
                          variant="ghost"
                          size="sm"
                          className="rounded-full"
                          onClick={() =>
                            toggleMut.mutate({
                              id: s.id,
                              status: s.status === "active" ? "unsubscribed" : "active",
                            })
                          }
                          data-testid={`button-toggle-${s.id}`}
                        >
                          {s.status === "active" ? (
                            <UserX className="w-4 h-4" />
                          ) : (
                            <UserCheck className="w-4 h-4" />
                          )}
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          className="rounded-full text-red-600 hover:text-red-700 hover:bg-red-50"
                          onClick={() => {
                            if (confirm(`Excluir ${s.email}?`)) deleteMut.mutate(s.id);
                          }}
                          data-testid={`button-delete-${s.id}`}
                        >
                          <Trash2 className="w-4 h-4" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </div>
      </main>

      <Dialog open={campaignOpen} onOpenChange={setCampaignOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Nova campanha</DialogTitle>
            <DialogDescription>
              Disparo de e-mails para todos os inscritos ativos. Requer a integração Resend
              configurada.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <div>
              <Label>Assunto</Label>
              <Input
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                placeholder="Ex.: Novidades do Vissmed em maio"
                data-testid="input-campaign-subject"
              />
            </div>
            <div>
              <Label>Mensagem</Label>
              <Textarea
                value={body}
                onChange={(e) => setBody(e.target.value)}
                rows={8}
                placeholder="Conteúdo do e-mail (HTML ou texto simples)"
                data-testid="input-campaign-body"
              />
            </div>
            <p className="text-xs text-gray-500">
              O envio ainda não está habilitado. Conecte o Resend para começar a disparar.
            </p>
          </div>
          <DialogFooter className="flex gap-3 sm:flex-row">
            <Button
              variant="outline"
              className="flex-1 rounded-full"
              onClick={() => setCampaignOpen(false)}
            >
              Cancelar
            </Button>
            <Button
              className="flex-1 rounded-full bg-[#4a9f91] hover:bg-[#5cc4b3]"
              disabled={sendMut.isPending || !subject || !body}
              onClick={() => sendMut.mutate()}
              data-testid="button-send-campaign"
            >
              {sendMut.isPending ? "Enviando…" : "Enviar"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
