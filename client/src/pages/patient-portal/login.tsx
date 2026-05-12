import { useEffect, useState } from "react";
import { useLocation, useParams } from "wouter";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { useToast } from "@/hooks/use-toast";
import { patientApi, usePatient } from "@/hooks/use-patient";
import { ArrowLeft, Lock, Mail, ShieldCheck, User } from "lucide-react";
import loginBgImg from "@assets/Design_sem_nome_-_2026-05-11T112459.891_1778509531691.png";
import loginCornerImg from "@assets/Design_sem_nome_-_2026-05-11T112004.389_1778509219902.png";

type Step = "cpfStart" | "otpCpf" | "entry" | "otp" | "cpf" | "signup" | "setup" | "loginPwd" | "forgot" | "reset" | "emailMismatch" | "noEmail" | "notFound";

type ClinicInfo = { id: string; name: string; slug: string | null; logo: string | null };

function maskCpf(v: string) {
  const d = v.replace(/\D/g, "").slice(0, 11);
  return d.replace(/(\d{3})(\d{3})(\d{3})(\d{2}).*/, "$1.$2.$3-$4")
          .replace(/(\d{3})(\d{3})(\d{1,3})/, "$1.$2.$3")
          .replace(/(\d{3})(\d{1,3})/, "$1.$2");
}

export default function PatientLoginPage() {
  const params = useParams<{ clinicSlug: string }>();
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const { patient, clinic: ctxClinic, refresh } = usePatient();

  const [clinic, setClinic] = useState<ClinicInfo | null>(null);
  const [step, setStep] = useState<Step>("cpfStart");
  const [emailMaskHint, setEmailMaskHint] = useState<string | null>(null);
  const [email, setEmail] = useState("");
  const [otp, setOtp] = useState("");
  const [cpf, setCpf] = useState("");
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [birthDate, setBirthDate] = useState("");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [lgpd, setLgpd] = useState(false);
  const [loginUsername, setLoginUsername] = useState("");
  const [loginPassword, setLoginPassword] = useState("");
  const [forgotUsername, setForgotUsername] = useState("");
  const [resetCode, setResetCode] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [emailHint, setEmailHint] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (patient && ctxClinic && (ctxClinic.slug === params.clinicSlug || ctxClinic.id === params.clinicSlug)) {
      setLocation(`/p/${params.clinicSlug}/portal`);
    }
  }, [patient, ctxClinic, params.clinicSlug, setLocation]);

  useEffect(() => {
    fetch(`/api/patient-portal/clinic/${params.clinicSlug}`, { credentials: "include" })
      .then(async (r) => {
        if (!r.ok) throw new Error("Clínica não encontrada");
        const data = await r.json();
        setClinic(data);
      })
      .catch(() => setClinic(null));
  }, [params.clinicSlug]);

  if (!clinic) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-teal-50 to-white p-6">
        <Card className="max-w-sm w-full">
          <CardContent className="p-8 text-center text-gray-600">Carregando clínica...</CardContent>
        </Card>
      </div>
    );
  }

  const guard = async (fn: () => Promise<void>) => {
    if (busy) return;
    setBusy(true);
    try { await fn(); }
    catch (e: any) { toast({ variant: "destructive", title: "Erro", description: e.message || "Falha" }); }
    finally { setBusy(false); }
  };

  const startOtp = () => guard(async () => {
    if (!email.trim()) throw new Error("Informe seu e-mail");
    await patientApi("POST", "/api/patient-portal/auth/otp/start", { email: email.trim(), clinicId: clinic.id });
    setStep("otp");
    toast({ title: "Código enviado", description: "Verifique seu e-mail. O código expira em 10 minutos." });
  });

  const startCpf = () => guard(async () => {
    const cleanCpf = cpf.replace(/\D/g, "");
    if (cleanCpf.length !== 11) throw new Error("CPF inválido");
    const r = await patientApi("POST", "/api/patient-portal/auth/cpf-start", { cpf: cleanCpf, clinicId: clinic.id });
    if (r.status === "sent") {
      setEmailMaskHint(r.emailHint || null);
      setOtp("");
      setStep("otpCpf");
      toast({ title: "Código enviado", description: `Enviamos um código para ${r.emailHint || "seu e-mail"}.` });
    } else if (r.status === "no_email") {
      setStep("noEmail");
    } else if (r.status === "not_found") {
      setStep("notFound");
    }
  });

  const verifyOtpCpf = () => guard(async () => {
    if (!/^\d{6}$/.test(otp)) throw new Error("Código deve ter 6 dígitos");
    const r = await patientApi("POST", "/api/patient-portal/auth/cpf-otp/verify", { code: otp });
    if (r.status === "logged_in") {
      await refresh();
      setLocation(`/p/${params.clinicSlug}/portal`);
      return;
    }
    if (r.status === "setup_required") {
      setName(r.patient?.name || "");
      setPhone(r.patient?.phone || "");
      setBirthDate(r.patient?.birthDate || "");
      setUsername(r.patient?.suggestedUsername || "");
      if (r.cpf) setCpf(r.cpf);
      setStep("setup");
    }
  });

  const verifyOtp = () => guard(async () => {
    if (!/^\d{6}$/.test(otp)) throw new Error("Código deve ter 6 dígitos");
    const r = await patientApi("POST", "/api/patient-portal/auth/otp/verify", { email, code: otp, clinicId: clinic.id });
    if (r.status === "logged_in") {
      await refresh();
      setLocation(`/p/${params.clinicSlug}/portal`);
      return;
    }
    setStep("cpf");
  });

  const checkCpf = () => guard(async () => {
    const cleanCpf = cpf.replace(/\D/g, "");
    if (cleanCpf.length !== 11) throw new Error("CPF inválido");
    const r = await patientApi("POST", "/api/patient-portal/auth/cpf-check", { cpf: cleanCpf });
    if (r.status === "new") {
      setStep("signup");
    } else if (r.status === "existing_no_account") {
      setName(r.patient?.name || "");
      setPhone(r.patient?.phone || "");
      setBirthDate(r.patient?.birthDate || "");
      setUsername(r.patient?.suggestedUsername || "");
      setStep("setup");
    } else if (r.status === "existing_account") {
      setLoginUsername(r.patient?.portalUsername || "");
      setStep("loginPwd");
    } else if (r.status === "existing_email_mismatch") {
      setName(r.patient?.name || "");
      setStep("emailMismatch");
    }
  });

  const doSignup = () => guard(async () => {
    const r = await patientApi("POST", "/api/patient-portal/auth/signup", {
      cpf: cpf.replace(/\D/g, ""),
      name, phone, birthDate,
      username, password,
      lgpdConsent: lgpd,
    });
    if (r.status === "logged_in") {
      await refresh();
      setLocation(`/p/${params.clinicSlug}/portal`);
    }
  });

  const doSetup = () => guard(async () => {
    const r = await patientApi("POST", "/api/patient-portal/auth/setup-credentials", {
      cpf: cpf.replace(/\D/g, ""),
      username, password, lgpdConsent: lgpd,
    });
    if (r.status === "logged_in") {
      await refresh();
      setLocation(`/p/${params.clinicSlug}/portal`);
    }
  });

  const doLogin = () => guard(async () => {
    await patientApi("POST", "/api/patient-portal/auth/login", {
      clinicId: clinic.id, username: loginUsername, password: loginPassword,
    });
    await refresh();
    setLocation(`/p/${params.clinicSlug}/portal`);
  });

  const doForgot = () => guard(async () => {
    const r = await patientApi("POST", "/api/patient-portal/auth/forgot-password", {
      clinicId: clinic.id, username: forgotUsername,
    });
    setEmailHint(r.emailHint || null);
    setStep("reset");
    toast({ title: "Enviado", description: "Se a conta existir, enviamos um código por e-mail." });
  });

  const doReset = () => guard(async () => {
    if (!/^\d{6}$/.test(resetCode)) throw new Error("Código inválido");
    if (newPassword.length < 8) throw new Error("Senha deve ter ao menos 8 caracteres");
    await patientApi("POST", "/api/patient-portal/auth/reset-password", {
      clinicId: clinic.id, username: forgotUsername, code: resetCode, newPassword,
    });
    toast({ title: "Senha redefinida", description: "Faça login com sua nova senha." });
    setLoginUsername(forgotUsername);
    setLoginPassword("");
    setStep("loginPwd");
  });

  return (
    <div
      className="min-h-screen flex flex-col bg-cover bg-center relative overflow-hidden"
      style={{ backgroundImage: `url(${loginBgImg})` }}
    >
      <img
        src={loginCornerImg}
        alt=""
        aria-hidden="true"
        className="pointer-events-none select-none absolute right-0 md:right-16 w-40 md:w-40 lg:w-48 bottom-12 md:bottom-0 z-20 md:z-0"
        data-testid="img-login-corner"
      />
      <header className="px-6 py-4 flex items-center gap-3">
        {clinic.logo ? (
          <img src={clinic.logo} alt={clinic.name} className="h-10 w-10 rounded-full object-cover" />
        ) : (
          <div className="h-10 w-10 rounded-full bg-teal-600 text-white flex items-center justify-center font-semibold">
            {clinic.name.charAt(0)}
          </div>
        )}
        <div className="flex items-baseline gap-2">
          <div className="font-semibold text-white">{clinic.name}</div>
          <div className="text-xs text-white">· Portal do Paciente</div>
        </div>
      </header>

      <main className="flex-1 flex items-center justify-center px-4 pb-10">
        <Card className="w-full max-w-md shadow-xl border border-white/40 bg-white/30 backdrop-blur-xl backdrop-saturate-150 relative z-10" data-testid="card-patient-login">
          <CardHeader>
            <CardTitle className="text-xl font-semibold text-gray-500">
              {step === "cpfStart" && "Entrar - Portal do Paciente"}
              {step === "otpCpf" && "Confirme o código"}
              {step === "entry" && "Entrar com seu e-mail"}
              {step === "otp" && "Confirme o código"}
              {step === "cpf" && "Identifique-se"}
              {step === "signup" && "Criar conta"}
              {step === "setup" && "Configurar acesso"}
              {step === "loginPwd" && "Entrar com usuário e senha"}
              {step === "forgot" && "Recuperar senha"}
              {step === "reset" && "Redefinir senha"}
              {step === "emailMismatch" && "E-mail não cadastrado"}
              {step === "noEmail" && "E-mail não cadastrado"}
              {step === "notFound" && "Cadastro não encontrado"}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">

            {step === "cpfStart" && (
              <>
                <p className="text-gray-600" style={{ fontSize: "12px" }}>Digite seu CPF e receba o código de acesso pelo e-mail cadastrado na clínica.</p>
                <div className="space-y-2">
                  <Label>CPF</Label>
                  <Input data-testid="input-cpf-start" value={maskCpf(cpf)} onChange={(e) => setCpf(e.target.value)} placeholder="000.000.000-00" className="rounded-full" />
                </div>
                <Button data-testid="button-send-cpf-otp" disabled={busy} onClick={startCpf} className="w-full rounded-full bg-[#4a9f91] hover:bg-[#5cc4b3]">
                  <Mail className="h-4 w-4 mr-2" /> Enviar código
                </Button>
                <button type="button" className="text-sm text-[#4a9f91] hover:underline w-full text-center" onClick={() => setStep("loginPwd")}>
                  Já tenho usuário e senha
                </button>
              </>
            )}

            {step === "otpCpf" && (
              <>
                <Alert><AlertDescription>Enviamos um código para <strong>{emailMaskHint || "seu e-mail cadastrado"}</strong>.</AlertDescription></Alert>
                <div className="space-y-2">
                  <Label>Código de 6 dígitos</Label>
                  <Input data-testid="input-otp-cpf" inputMode="numeric" maxLength={6} value={otp} onChange={(e) => setOtp(e.target.value.replace(/\D/g, ""))} className="text-center text-2xl tracking-widest rounded-full" />
                </div>
                <Button data-testid="button-verify-otp-cpf" disabled={busy} onClick={verifyOtpCpf} className="w-full rounded-full bg-[#4a9f91] hover:bg-[#5cc4b3]">
                  <ShieldCheck className="h-4 w-4 mr-2" /> Verificar
                </Button>
                <button type="button" className="text-sm text-gray-500 hover:underline w-full text-center flex items-center justify-center gap-1" onClick={() => { setStep("cpfStart"); setOtp(""); }}>
                  <ArrowLeft className="h-3 w-3" /> Voltar
                </button>
              </>
            )}

            {step === "noEmail" && (
              <>
                <Alert>
                  <AlertDescription>
                    Encontramos seu cadastro, mas não há e-mail registrado em seu prontuário. Procure a recepção da clínica para cadastrar seu e-mail e ativar seu acesso ao portal.
                  </AlertDescription>
                </Alert>
                <Button data-testid="button-back-cpf-noemail" onClick={() => { setStep("cpfStart"); setCpf(""); }} className="w-full rounded-full bg-[#4a9f91] hover:bg-[#5cc4b3]">
                  <ArrowLeft className="h-4 w-4 mr-2" /> Voltar
                </Button>
              </>
            )}

            {step === "notFound" && (
              <>
                <Alert>
                  <AlertDescription>
                    Não encontramos um cadastro com este CPF nesta clínica. Confira o número digitado ou procure a recepção para se cadastrar.
                  </AlertDescription>
                </Alert>
                <Button data-testid="button-back-cpf-notfound" onClick={() => { setStep("cpfStart"); setCpf(""); }} className="w-full rounded-full bg-[#4a9f91] hover:bg-[#5cc4b3]">
                  <ArrowLeft className="h-4 w-4 mr-2" /> Tentar novamente
                </Button>
              </>
            )}

            {step === "entry" && (
              <>
                <div className="space-y-2">
                  <Label>E-mail</Label>
                  <Input data-testid="input-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="seu@email.com" className="rounded-full" />
                </div>
                <Button data-testid="button-send-otp" disabled={busy} onClick={startOtp} className="w-full rounded-full bg-[#4a9f91] hover:bg-[#5cc4b3]">
                  <Mail className="h-4 w-4 mr-2" /> Enviar código
                </Button>
                <button type="button" className="text-sm text-[#4a9f91] hover:underline w-full text-center" onClick={() => setStep("loginPwd")}>
                  Já tenho usuário e senha
                </button>
              </>
            )}

            {step === "otp" && (
              <>
                <Alert><AlertDescription>Enviamos um código para <strong>{email}</strong>.</AlertDescription></Alert>
                <div className="space-y-2">
                  <Label>Código de 6 dígitos</Label>
                  <Input data-testid="input-otp" inputMode="numeric" maxLength={6} value={otp} onChange={(e) => setOtp(e.target.value.replace(/\D/g, ""))} className="text-center text-2xl tracking-widest rounded-full" />
                </div>
                <Button data-testid="button-verify-otp" disabled={busy} onClick={verifyOtp} className="w-full rounded-full bg-[#4a9f91] hover:bg-[#5cc4b3]">
                  <ShieldCheck className="h-4 w-4 mr-2" /> Verificar
                </Button>
                <button type="button" className="text-sm text-gray-500 hover:underline w-full text-center flex items-center justify-center gap-1" onClick={() => setStep("entry")}>
                  <ArrowLeft className="h-3 w-3" /> Voltar
                </button>
              </>
            )}

            {step === "cpf" && (
              <>
                <div className="space-y-2">
                  <Label>Seu CPF</Label>
                  <Input data-testid="input-cpf" value={maskCpf(cpf)} onChange={(e) => setCpf(e.target.value)} placeholder="000.000.000-00" className="rounded-full" />
                </div>
                <Button data-testid="button-check-cpf" disabled={busy} onClick={checkCpf} className="w-full rounded-full bg-[#4a9f91] hover:bg-[#5cc4b3]">Continuar</Button>
              </>
            )}

            {(step === "signup" || step === "setup") && (
              <>
                {step === "setup" && (
                  <Alert><AlertDescription>Encontramos seu cadastro como <strong>{name}</strong>. Defina seu acesso.</AlertDescription></Alert>
                )}
                {step === "signup" && (
                  <>
                    <div className="space-y-2">
                      <Label>Nome completo</Label>
                      <Input data-testid="input-name" value={name} onChange={(e) => setName(e.target.value)} className="rounded-full" />
                    </div>
                    <div className="space-y-2">
                      <Label>Telefone</Label>
                      <Input data-testid="input-phone" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="(11) 99999-9999" className="rounded-full" />
                    </div>
                    <div className="space-y-2">
                      <Label>Data de nascimento</Label>
                      <Input data-testid="input-birthdate" type="date" value={birthDate} onChange={(e) => setBirthDate(e.target.value)} className="rounded-full" />
                    </div>
                  </>
                )}
                <div className="space-y-2">
                  <Label>Usuário</Label>
                  <Input data-testid="input-username" value={username} onChange={(e) => setUsername(e.target.value.toLowerCase())} placeholder="seu.usuario" className="rounded-full" />
                  <p className="text-xs text-gray-500">4-32 caracteres: letras minúsculas, números, ".", "_" ou "-".</p>
                </div>
                <div className="space-y-2">
                  <Label>Senha</Label>
                  <Input data-testid="input-password" type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Mínimo 8 caracteres" className="rounded-full" />
                </div>
                <label className="flex items-start gap-2 text-sm text-gray-700">
                  <Checkbox data-testid="checkbox-lgpd" checked={lgpd} onCheckedChange={(v) => setLgpd(!!v)} />
                  <span>
                    Li e aceito os <strong>Termos de Uso</strong> e a <strong>Política de Privacidade (LGPD)</strong> da clínica e da Vissmed. Autorizo o tratamento dos meus dados pessoais para finalidades de atendimento.
                  </span>
                </label>
                <Button data-testid={step === "signup" ? "button-signup" : "button-setup"} disabled={busy || !lgpd} onClick={step === "signup" ? doSignup : doSetup} className="w-full rounded-full bg-[#4a9f91] hover:bg-[#5cc4b3]">
                  {step === "signup" ? "Criar conta" : "Configurar acesso"}
                </Button>
              </>
            )}

            {step === "loginPwd" && (
              <>
                <div className="space-y-2">
                  <Label>Usuário</Label>
                  <Input data-testid="input-login-username" value={loginUsername} onChange={(e) => setLoginUsername(e.target.value.toLowerCase())} className="rounded-full" />
                </div>
                <div className="space-y-2">
                  <Label>Senha</Label>
                  <Input data-testid="input-login-password" type="password" value={loginPassword} onChange={(e) => setLoginPassword(e.target.value)} className="rounded-full" />
                </div>
                <Button data-testid="button-login" disabled={busy} onClick={doLogin} className="w-full rounded-full bg-[#4a9f91] hover:bg-[#5cc4b3]">
                  <Lock className="h-4 w-4 mr-2" /> Entrar
                </Button>
                <div className="flex justify-between text-sm">
                  <button type="button" className="text-gray-500 hover:underline" onClick={() => setStep("cpfStart")}>Entrar com CPF</button>
                  <button type="button" className="text-[#4a9f91] hover:underline" onClick={() => setStep("forgot")}>Esqueci a senha</button>
                </div>
              </>
            )}

            {step === "forgot" && (
              <>
                <div className="space-y-2">
                  <Label>Usuário</Label>
                  <Input data-testid="input-forgot-username" value={forgotUsername} onChange={(e) => setForgotUsername(e.target.value.toLowerCase())} className="rounded-full" />
                </div>
                <Button data-testid="button-forgot" disabled={busy} onClick={doForgot} className="w-full rounded-full bg-[#4a9f91] hover:bg-[#5cc4b3]">Enviar código</Button>
                <button type="button" className="text-sm text-gray-500 hover:underline w-full text-center" onClick={() => setStep("loginPwd")}>Voltar</button>
              </>
            )}

            {step === "emailMismatch" && (
              <>
                <Alert>
                  <AlertDescription>
                    {name ? <>Olá, <strong>{name}</strong>. </> : null}
                    Por segurança, o portal só pode ser ativado com um e-mail já cadastrado em seu prontuário nesta clínica. O e-mail informado <strong>{email}</strong> não corresponde ao registro.
                  </AlertDescription>
                </Alert>
                <div className="text-sm text-gray-600 space-y-2">
                  <p>O que fazer:</p>
                  <ul className="list-disc pl-5 space-y-1">
                    <li>Tente novamente com o e-mail que você informou à recepção.</li>
                    <li>Ou solicite à clínica que cadastre/atualize seu e-mail.</li>
                  </ul>
                </div>
                <Button data-testid="button-back-entry" onClick={() => { setStep("entry"); setEmail(""); setOtp(""); setCpf(""); }} className="w-full rounded-full bg-[#4a9f91] hover:bg-[#5cc4b3]">
                  <ArrowLeft className="h-4 w-4 mr-2" /> Tentar com outro e-mail
                </Button>
              </>
            )}

            {step === "reset" && (
              <>
                {emailHint && <Alert><AlertDescription>Código enviado para {emailHint}.</AlertDescription></Alert>}
                <div className="space-y-2">
                  <Label>Código</Label>
                  <Input data-testid="input-reset-code" inputMode="numeric" maxLength={6} value={resetCode} onChange={(e) => setResetCode(e.target.value.replace(/\D/g, ""))} className="text-center tracking-widest rounded-full" />
                </div>
                <div className="space-y-2">
                  <Label>Nova senha</Label>
                  <Input data-testid="input-new-password" type="password" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} placeholder="Mínimo 8 caracteres" className="rounded-full" />
                </div>
                <Button data-testid="button-reset" disabled={busy} onClick={doReset} className="w-full rounded-full bg-[#4a9f91] hover:bg-[#5cc4b3]">Redefinir senha</Button>
              </>
            )}
          </CardContent>
        </Card>
      </main>

      <footer className="px-6 py-4 text-center md:text-left text-xs relative z-10" style={{ color: "#6e6e6e" }}>
        Atendimento seguro com criptografia • Vissmed
      </footer>
    </div>
  );
}
