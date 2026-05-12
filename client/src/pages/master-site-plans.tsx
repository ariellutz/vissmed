import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Link } from "wouter";
import { useState, useEffect } from "react";
import { useAuth } from "@/hooks/use-auth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
  DialogDescription,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { toast } from "sonner";
import logoVissmed from "@/assets/vissmed-pocket-logo.png";
import {
  ArrowLeft,
  LogOut,
  Plus,
  Trash2,
  Pencil,
  Star,
  Zap,
  Rocket,
  Save,
  X,
} from "lucide-react";

interface Feature {
  text: string;
  included: boolean;
}

interface Plan {
  id: string;
  slug: string;
  name: string;
  tagline: string;
  description: string;
  priceMonthly: number;
  priceAnnual: number;
  discount: number;
  popular: boolean;
  iconName: string;
  highlights: string;
  features: Feature[];
  sortOrder: number;
  active: boolean;
}

interface Addon {
  id: string;
  label: string;
  price: string;
  sortOrder: number;
  active: boolean;
}

const ICONS: Record<string, any> = { Zap, Star, Rocket };

const blankPlan = (): Omit<Plan, "id"> => ({
  slug: "",
  name: "",
  tagline: "",
  description: "",
  priceMonthly: 0,
  priceAnnual: 0,
  discount: 0,
  popular: false,
  iconName: "Zap",
  highlights: "",
  features: [],
  sortOrder: 99,
  active: true,
});

export default function MasterSitePlansPage() {
  const { logout } = useAuth();
  const qc = useQueryClient();
  const [planModalOpen, setPlanModalOpen] = useState(false);
  const [editingPlan, setEditingPlan] = useState<Plan | null>(null);
  const [planForm, setPlanForm] = useState<Omit<Plan, "id"> & { id?: string }>(blankPlan());
  const [addonModalOpen, setAddonModalOpen] = useState(false);
  const [editingAddon, setEditingAddon] = useState<Addon | null>(null);
  const [addonForm, setAddonForm] = useState({ label: "", price: "", sortOrder: 99, active: true });

  const { data, isLoading } = useQuery<{ plans: Plan[]; addons: Addon[] }>({
    queryKey: ["/api/master/site-plans"],
  });

  const planMut = useMutation({
    mutationFn: async (payload: Omit<Plan, "id"> & { id?: string }) => {
      const isUpdate = !!payload.id;
      const url = isUpdate ? `/api/master/site-plans/${payload.id}` : `/api/master/site-plans`;
      const { id, ...body } = payload;
      const res = await fetch(url, {
        method: isUpdate ? "PATCH" : "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Erro");
      return json;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["/api/master/site-plans"] });
      qc.invalidateQueries({ queryKey: ["/api/site-plans"] });
      toast.success("Plano salvo");
      setPlanModalOpen(false);
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const planDelMut = useMutation({
    mutationFn: async (id: string) => {
      const res = await fetch(`/api/master/site-plans/${id}`, {
        method: "DELETE",
        credentials: "include",
      });
      if (!res.ok) throw new Error("Erro ao excluir");
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["/api/master/site-plans"] });
      qc.invalidateQueries({ queryKey: ["/api/site-plans"] });
      toast.success("Plano excluído");
    },
  });

  const addonMut = useMutation({
    mutationFn: async (payload: typeof addonForm & { id?: string }) => {
      const isUpdate = !!payload.id;
      const url = isUpdate ? `/api/master/site-addons/${payload.id}` : `/api/master/site-addons`;
      const { id, ...body } = payload;
      const res = await fetch(url, {
        method: isUpdate ? "PATCH" : "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Erro");
      return json;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["/api/master/site-plans"] });
      qc.invalidateQueries({ queryKey: ["/api/site-plans"] });
      toast.success("Add-on salvo");
      setAddonModalOpen(false);
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const addonDelMut = useMutation({
    mutationFn: async (id: string) => {
      const res = await fetch(`/api/master/site-addons/${id}`, {
        method: "DELETE",
        credentials: "include",
      });
      if (!res.ok) throw new Error("Erro");
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["/api/master/site-plans"] });
      qc.invalidateQueries({ queryKey: ["/api/site-plans"] });
      toast.success("Add-on excluído");
    },
  });

  function openNewPlan() {
    setEditingPlan(null);
    setPlanForm(blankPlan());
    setPlanModalOpen(true);
  }
  function openEditPlan(p: Plan) {
    setEditingPlan(p);
    setPlanForm({ ...p, features: Array.isArray(p.features) ? p.features : [] });
    setPlanModalOpen(true);
  }
  function openNewAddon() {
    setEditingAddon(null);
    setAddonForm({ label: "", price: "", sortOrder: 99, active: true });
    setAddonModalOpen(true);
  }
  function openEditAddon(a: Addon) {
    setEditingAddon(a);
    setAddonForm({ label: a.label, price: a.price, sortOrder: a.sortOrder, active: a.active });
    setAddonModalOpen(true);
  }

  const plans = data?.plans ?? [];
  const addons = data?.addons ?? [];

  return (
    <div className="min-h-screen bg-gray-100">
      <header className="bg-[#4a9f91] text-white shadow-lg sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-4 md:px-6">
          <div className="flex justify-between items-center h-16">
            <img src={logoVissmed} alt="Vissmed" className="h-12 w-auto brightness-0 invert" />
            <div className="flex items-center gap-2">
              <Link href="/master/dashboard">
                <Button variant="ghost" className="text-white hover:bg-[#5cc4b3] rounded-full">
                  <ArrowLeft className="w-4 h-4 mr-2" />
                  Painel Master
                </Button>
              </Link>
              <Button
                variant="ghost"
                className="text-white hover:bg-[#5cc4b3] rounded-full"
                onClick={logout}
              >
                <LogOut className="w-4 h-4 mr-2" />
                Sair
              </Button>
            </div>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 md:px-6 py-8">
        <div className="flex justify-between items-center mb-6 flex-wrap gap-3">
          <div>
            <h1 className="text-sm md:text-2xl font-bold text-[#5e6776]">Planos do site</h1>
            <p className="text-xs md:text-sm text-gray-500 mt-1">
              Edite os preços, descontos e recursos exibidos na landing page.
            </p>
          </div>
          <Button
            className="rounded-full bg-[#4a9f91] hover:bg-[#5cc4b3]"
            onClick={openNewPlan}
            data-testid="button-new-plan"
          >
            <Plus className="w-4 h-4 mr-2" />
            Novo plano
          </Button>
        </div>

        {isLoading ? (
          <div className="bg-white rounded-lg p-8 text-center text-gray-500">Carregando…</div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {plans.map((p) => {
              const Icon = ICONS[p.iconName] || Zap;
              return (
                <div
                  key={p.id}
                  className="bg-white rounded-lg shadow p-5 flex flex-col"
                  data-testid={`card-plan-${p.slug}`}
                >
                  <div className="flex items-start justify-between mb-3">
                    <div className="flex items-center gap-2">
                      <Icon className="w-5 h-5 text-[#4a9f91]" />
                      <h3 className="font-bold text-gray-900">{p.name}</h3>
                      {p.popular && (
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full text-white bg-[#4a9f91]">
                          Popular
                        </span>
                      )}
                      {!p.active && (
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-gray-200 text-gray-600">
                          Inativo
                        </span>
                      )}
                    </div>
                  </div>
                  <p className="text-xs text-gray-500 mb-3">{p.tagline}</p>
                  <div className="mb-3">
                    <div className="flex items-baseline gap-1">
                      <span className="text-xs text-gray-500">R$</span>
                      <span className="text-2xl font-bold text-gray-900 tabular-nums">
                        {p.priceMonthly}
                      </span>
                      <span className="text-xs text-gray-500">/mês</span>
                    </div>
                    <p className="text-xs text-gray-500 tabular-nums">
                      Anual: R$ {p.priceAnnual}/mês · {p.discount}% off
                    </p>
                  </div>
                  <p className="text-xs text-gray-600 mb-3">
                    {(p.features || []).filter((f) => f.included).length} recursos inclusos
                  </p>
                  <div className="mt-auto flex gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      className="flex-1 rounded-full"
                      onClick={() => openEditPlan(p)}
                      data-testid={`button-edit-plan-${p.slug}`}
                    >
                      <Pencil className="w-3 h-3 mr-1" />
                      Editar
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      className="rounded-full text-red-600 hover:text-red-700 hover:bg-red-50"
                      onClick={() => {
                        if (confirm(`Excluir o plano ${p.name}?`)) planDelMut.mutate(p.id);
                      }}
                      data-testid={`button-delete-plan-${p.slug}`}
                    >
                      <Trash2 className="w-3 h-3" />
                    </Button>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        <div className="mt-10">
          <div className="flex justify-between items-center mb-4">
            <div>
              <h2 className="text-sm md:text-xl font-bold text-[#5e6776]">Add-ons (avulsos)</h2>
              <p className="text-xs text-gray-500">Pacotes extras exibidos abaixo dos planos.</p>
            </div>
            <Button
              variant="outline"
              className="rounded-full"
              onClick={openNewAddon}
              data-testid="button-new-addon"
            >
              <Plus className="w-4 h-4 mr-2" />
              Novo add-on
            </Button>
          </div>
          <div className="bg-white rounded-lg shadow divide-y">
            {addons.length === 0 ? (
              <div className="p-6 text-center text-gray-500 text-sm">Nenhum add-on cadastrado.</div>
            ) : (
              addons.map((a) => (
                <div key={a.id} className="flex items-center justify-between p-4">
                  <div>
                    <div className="text-sm font-medium text-gray-900">
                      {a.label}{" "}
                      {!a.active && (
                        <span className="ml-2 text-[10px] px-2 py-0.5 rounded-full bg-gray-200 text-gray-600">
                          Inativo
                        </span>
                      )}
                    </div>
                    <div className="text-xs text-[#4a9f91] font-semibold">{a.price}</div>
                  </div>
                  <div className="flex gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      className="rounded-full"
                      onClick={() => openEditAddon(a)}
                    >
                      <Pencil className="w-3 h-3" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      className="rounded-full text-red-600 hover:bg-red-50"
                      onClick={() => {
                        if (confirm(`Excluir add-on?`)) addonDelMut.mutate(a.id);
                      }}
                    >
                      <Trash2 className="w-3 h-3" />
                    </Button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </main>

      {/* PLAN MODAL */}
      <Dialog open={planModalOpen} onOpenChange={setPlanModalOpen}>
        <DialogContent className="sm:max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{editingPlan ? "Editar plano" : "Novo plano"}</DialogTitle>
            <DialogDescription>
              As alterações aparecem na landing page imediatamente.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label>Identificador (slug)</Label>
                <Input
                  value={planForm.slug}
                  onChange={(e) => setPlanForm({ ...planForm, slug: e.target.value })}
                  placeholder="basico"
                  disabled={!!editingPlan}
                />
              </div>
              <div>
                <Label>Nome</Label>
                <Input
                  value={planForm.name}
                  onChange={(e) => setPlanForm({ ...planForm, name: e.target.value })}
                  placeholder="Básico"
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label>Tagline</Label>
                <Input
                  value={planForm.tagline}
                  onChange={(e) => setPlanForm({ ...planForm, tagline: e.target.value })}
                  placeholder="Comece com o essencial"
                />
              </div>
              <div>
                <Label>Descrição</Label>
                <Input
                  value={planForm.description}
                  onChange={(e) => setPlanForm({ ...planForm, description: e.target.value })}
                  placeholder="Para consultórios pequenos"
                />
              </div>
            </div>
            <div className="grid grid-cols-3 gap-3">
              <div>
                <Label>Preço mensal (R$)</Label>
                <Input
                  type="number"
                  value={planForm.priceMonthly}
                  onChange={(e) =>
                    setPlanForm({ ...planForm, priceMonthly: Number(e.target.value) })
                  }
                />
              </div>
              <div>
                <Label>Preço anual (R$/mês)</Label>
                <Input
                  type="number"
                  value={planForm.priceAnnual}
                  onChange={(e) =>
                    setPlanForm({ ...planForm, priceAnnual: Number(e.target.value) })
                  }
                />
              </div>
              <div>
                <Label>Desconto anual (%)</Label>
                <Input
                  type="number"
                  value={planForm.discount}
                  onChange={(e) => setPlanForm({ ...planForm, discount: Number(e.target.value) })}
                />
              </div>
            </div>
            <div className="grid grid-cols-3 gap-3">
              <div>
                <Label>Ícone</Label>
                <Select
                  value={planForm.iconName}
                  onValueChange={(v) => setPlanForm({ ...planForm, iconName: v })}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="Zap">Zap (raio)</SelectItem>
                    <SelectItem value="Star">Star (estrela)</SelectItem>
                    <SelectItem value="Rocket">Rocket (foguete)</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label>Ordem</Label>
                <Input
                  type="number"
                  value={planForm.sortOrder}
                  onChange={(e) =>
                    setPlanForm({ ...planForm, sortOrder: Number(e.target.value) })
                  }
                />
              </div>
              <div className="flex flex-col justify-center gap-2 pt-5">
                <div className="flex items-center gap-2">
                  <Switch
                    checked={planForm.popular}
                    onCheckedChange={(v) => setPlanForm({ ...planForm, popular: v })}
                  />
                  <span className="text-sm">Popular</span>
                </div>
                <div className="flex items-center gap-2">
                  <Switch
                    checked={planForm.active}
                    onCheckedChange={(v) => setPlanForm({ ...planForm, active: v })}
                  />
                  <span className="text-sm">Ativo</span>
                </div>
              </div>
            </div>
            <div>
              <Label>Destaque (linha curta no topo do card)</Label>
              <Input
                value={planForm.highlights}
                onChange={(e) => setPlanForm({ ...planForm, highlights: e.target.value })}
                placeholder="Até 3 profissionais · Prontuário + Agenda"
              />
            </div>
            <div>
              <div className="flex items-center justify-between mb-2">
                <Label>Recursos</Label>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="rounded-full"
                  onClick={() =>
                    setPlanForm({
                      ...planForm,
                      features: [...planForm.features, { text: "", included: true }],
                    })
                  }
                >
                  <Plus className="w-3 h-3 mr-1" />
                  Adicionar
                </Button>
              </div>
              <div className="space-y-2">
                {planForm.features.map((f, idx) => (
                  <div key={idx} className="flex items-center gap-2">
                    <Switch
                      checked={f.included}
                      onCheckedChange={(v) => {
                        const features = [...planForm.features];
                        features[idx] = { ...f, included: v };
                        setPlanForm({ ...planForm, features });
                      }}
                    />
                    <Input
                      value={f.text}
                      onChange={(e) => {
                        const features = [...planForm.features];
                        features[idx] = { ...f, text: e.target.value };
                        setPlanForm({ ...planForm, features });
                      }}
                      placeholder="Descrição do recurso"
                      className="flex-1"
                    />
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      className="rounded-full text-red-600 hover:bg-red-50"
                      onClick={() => {
                        const features = planForm.features.filter((_, i) => i !== idx);
                        setPlanForm({ ...planForm, features });
                      }}
                    >
                      <X className="w-3 h-3" />
                    </Button>
                  </div>
                ))}
                {planForm.features.length === 0 && (
                  <p className="text-xs text-gray-400 text-center py-3">Nenhum recurso ainda.</p>
                )}
              </div>
            </div>
          </div>
          <DialogFooter className="flex gap-3 sm:flex-row">
            <Button
              variant="outline"
              className="flex-1 rounded-full"
              onClick={() => setPlanModalOpen(false)}
            >
              Cancelar
            </Button>
            <Button
              className="flex-1 rounded-full bg-[#4a9f91] hover:bg-[#5cc4b3]"
              disabled={planMut.isPending || !planForm.slug || !planForm.name}
              onClick={() => planMut.mutate(planForm)}
              data-testid="button-save-plan"
            >
              <Save className="w-4 h-4 mr-2" />
              Salvar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ADDON MODAL */}
      <Dialog open={addonModalOpen} onOpenChange={setAddonModalOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{editingAddon ? "Editar add-on" : "Novo add-on"}</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <div>
              <Label>Rótulo</Label>
              <Input
                value={addonForm.label}
                onChange={(e) => setAddonForm({ ...addonForm, label: e.target.value })}
                placeholder="+100 créditos IA"
              />
            </div>
            <div>
              <Label>Preço (texto)</Label>
              <Input
                value={addonForm.price}
                onChange={(e) => setAddonForm({ ...addonForm, price: e.target.value })}
                placeholder="R$ 49,90"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label>Ordem</Label>
                <Input
                  type="number"
                  value={addonForm.sortOrder}
                  onChange={(e) =>
                    setAddonForm({ ...addonForm, sortOrder: Number(e.target.value) })
                  }
                />
              </div>
              <div className="flex items-end gap-2">
                <Switch
                  checked={addonForm.active}
                  onCheckedChange={(v) => setAddonForm({ ...addonForm, active: v })}
                />
                <span className="text-sm pb-1">Ativo</span>
              </div>
            </div>
          </div>
          <DialogFooter className="flex gap-3 sm:flex-row">
            <Button
              variant="outline"
              className="flex-1 rounded-full"
              onClick={() => setAddonModalOpen(false)}
            >
              Cancelar
            </Button>
            <Button
              className="flex-1 rounded-full bg-[#4a9f91] hover:bg-[#5cc4b3]"
              disabled={addonMut.isPending || !addonForm.label || !addonForm.price}
              onClick={() => addonMut.mutate({ ...addonForm, id: editingAddon?.id })}
            >
              Salvar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
