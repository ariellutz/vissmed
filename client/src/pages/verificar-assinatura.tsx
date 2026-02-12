import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";
import { CheckCircle2, XCircle, Shield, Search, FileText } from "lucide-react";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";

export default function VerificarAssinatura() {
  const [code, setCode] = useState("");
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<any>(null);
  const [searched, setSearched] = useState(false);

  const handleVerify = async () => {
    if (!code.trim()) return;
    setLoading(true);
    setSearched(true);
    try {
      const res = await fetch(`/api/verify/${code.trim().toUpperCase()}`);
      const data = await res.json();
      setResult(data);
    } catch {
      setResult({ valid: false });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 to-slate-100 flex flex-col items-center justify-center p-4">
      <div className="w-full max-w-md">
        <div className="text-center mb-8">
          <div className="w-16 h-16 bg-[#4a9f91] rounded-2xl flex items-center justify-center mx-auto mb-4">
            <Shield className="h-8 w-8 text-white" />
          </div>
          <h1 className="text-2xl font-bold text-slate-800">Verificar Documento</h1>
          <p className="text-slate-500 text-sm mt-2">
            Verifique a autenticidade de documentos médicos assinados eletronicamente
          </p>
        </div>

        <Card className="shadow-lg border-0">
          <CardContent className="p-6">
            <label className="text-sm font-medium text-slate-700 mb-2 block">
              Código de Verificação
            </label>
            <div className="flex gap-2">
              <Input
                value={code}
                onChange={(e) => setCode(e.target.value.toUpperCase())}
                placeholder="Ex: A2B4C6D8"
                className="text-center text-lg tracking-widest font-mono uppercase"
                maxLength={8}
                data-testid="input-verification-code"
                onKeyDown={(e) => e.key === 'Enter' && handleVerify()}
              />
              <Button
                onClick={handleVerify}
                disabled={loading || !code.trim()}
                className="bg-[#4a9f91] hover:bg-[#5cc4b3] text-white rounded-full px-6"
                data-testid="btn-verify"
              >
                {loading ? (
                  <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                ) : (
                  <Search className="h-5 w-5" />
                )}
              </Button>
            </div>
          </CardContent>
        </Card>

        {searched && result && (
          <Card className="mt-4 shadow-lg border-0 overflow-hidden" data-testid="card-verification-result">
            {result.valid ? (
              <>
                <div className="bg-emerald-50 p-4 flex items-center gap-3 border-b border-emerald-100">
                  <CheckCircle2 className="h-6 w-6 text-emerald-600" />
                  <div>
                    <p className="font-semibold text-emerald-800" data-testid="text-valid-status">Documento Válido</p>
                    <p className="text-xs text-emerald-600">Assinatura eletrônica verificada com sucesso</p>
                  </div>
                </div>
                <CardContent className="p-4 space-y-3">
                  <div className="flex items-center gap-2 text-sm">
                    <FileText className="h-4 w-4 text-slate-400" />
                    <span className="text-slate-500">Tipo:</span>
                    <span className="font-medium text-slate-700" data-testid="text-document-type">
                      {result.documentType === 'atestado' ? 'Atestado Médico' : 
                       result.documentType === 'receituario' ? 'Receituário Médico' : 
                       result.documentType}
                    </span>
                  </div>
                  {result.patientName && (
                    <div className="flex items-center gap-2 text-sm">
                      <span className="text-slate-500 ml-6">Paciente:</span>
                      <span className="font-medium text-slate-700" data-testid="text-patient-name">{result.patientName}</span>
                    </div>
                  )}
                  <div className="flex items-center gap-2 text-sm">
                    <span className="text-slate-500 ml-6">Médico(a):</span>
                    <span className="font-medium text-slate-700" data-testid="text-doctor-name">{result.doctorName}</span>
                  </div>
                  {result.crm && (
                    <div className="flex items-center gap-2 text-sm">
                      <span className="text-slate-500 ml-6">CRM:</span>
                      <span className="font-medium text-slate-700" data-testid="text-crm">
                        {result.crm}{result.crmUf ? `/${result.crmUf}` : ''}
                      </span>
                    </div>
                  )}
                  <div className="flex items-center gap-2 text-sm">
                    <span className="text-slate-500 ml-6">Assinado em:</span>
                    <span className="font-medium text-slate-700" data-testid="text-signed-at">
                      {result.signedAt ? format(new Date(result.signedAt), "dd/MM/yyyy 'às' HH:mm", { locale: ptBR }) : '-'}
                    </span>
                  </div>
                  <div className="mt-3 pt-3 border-t border-slate-100">
                    <div className="flex items-center gap-2 text-xs text-slate-400">
                      <Shield className="h-3 w-3" />
                      <span data-testid="text-signature-level">
                        {result.signatureLevel === 'simple' ? 'Assinatura Eletrônica Simples' :
                         result.signatureLevel === 'advanced' ? 'Assinatura Eletrônica Avançada' :
                         result.signatureLevel === 'qualified' ? 'Assinatura Eletrônica Qualificada (ICP-Brasil)' :
                         result.signatureLevel}
                        {' — '}
                        Lei 14.063/2020
                      </span>
                    </div>
                  </div>
                </CardContent>
              </>
            ) : (
              <div className="p-6 flex flex-col items-center text-center">
                <XCircle className="h-12 w-12 text-red-400 mb-3" />
                <p className="font-semibold text-red-700" data-testid="text-invalid-status">Documento Não Encontrado</p>
                <p className="text-xs text-slate-500 mt-1">
                  O código informado não corresponde a nenhum documento assinado em nosso sistema.
                </p>
              </div>
            )}
          </Card>
        )}

        <p className="text-center text-xs text-slate-400 mt-6">
          Validação de assinatura eletrônica conforme Lei 14.063/2020
        </p>
      </div>
    </div>
  );
}
