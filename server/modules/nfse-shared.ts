// Shared helpers for Focus NFe (NFS-e) emission + status reconciliation.
// Used by both the admin module (server/modules/finance.ts) and the patient
// portal module (server/modules/patient-portal/finance.ts).

import forge from "node-forge";

export type CertificateInfo = {
  expiresAt: Date;
  subjectName?: string;
  status: "valido" | "expirado";
};

/**
 * Lê e valida um certificado digital A1 (.pfx/.p12). Lança erro quando a senha
 * está incorreta ou o arquivo é inválido. Retorna a validade para exibir status.
 */
export function parsePkcs12Certificate(buffer: Buffer, password: string): CertificateInfo {
  const der = forge.util.createBuffer(buffer.toString("binary"));
  const asn1 = forge.asn1.fromDer(der);
  // pkcs12FromAsn1 lança se a senha estiver errada ou o arquivo for inválido.
  const p12 = forge.pkcs12.pkcs12FromAsn1(asn1, password);

  const certBags = p12.getBags({ bagType: forge.pki.oids.certBag });
  const bag = certBags[forge.pki.oids.certBag]?.[0];
  const cert = bag?.cert;
  if (!cert) {
    throw new Error("Certificado não encontrado no arquivo enviado.");
  }

  const expiresAt = cert.validity.notAfter;
  let subjectName: string | undefined;
  try {
    const cn = cert.subject.getField("CN");
    subjectName = cn?.value;
  } catch {
    subjectName = undefined;
  }

  return {
    expiresAt,
    subjectName,
    status: expiresAt.getTime() > Date.now() ? "valido" : "expirado",
  };
}

/**
 * Deriva o status do certificado (valido/expirado) a partir da validade,
 * em tempo de leitura — assim o status nunca fica "preso" no momento do upload.
 */
export function certStatusFromExpiry(
  expiresAt?: Date | string | null,
): "valido" | "expirado" | null {
  if (!expiresAt) return null;
  const t = new Date(expiresAt).getTime();
  if (Number.isNaN(t)) return null;
  return t > Date.now() ? "valido" : "expirado";
}

export const FOCUS_NFE_PROD = "https://api.focusnfe.com.br/v2";
export const FOCUS_NFE_HOMOLOG = "https://homologacao.focusnfe.com.br/v2";

/** Picks the Focus NFe base URL from the clinic's configured environment. */
export function focusNfeBaseUrl(ambiente?: string | null): string {
  return ambiente === "producao" ? FOCUS_NFE_PROD : FOCUS_NFE_HOMOLOG;
}

/** Returns the host (without /v2) so we can resolve relative paths from Focus. */
export function focusNfeHost(ambiente?: string | null): string {
  return ambiente === "producao"
    ? "https://api.focusnfe.com.br"
    : "https://homologacao.focusnfe.com.br";
}

const onlyDigits = (v?: string | null) => (v || "").replace(/\D/g, "");

/**
 * Builds the `tomador.endereco` block from a patient/client record.
 * Returns undefined when there isn't enough data, so we don't send a broken
 * address that some municipalities reject. Best-effort with the fields we store.
 */
export function buildTomadorEndereco(client: {
  address?: string | null;
  addressNumber?: string | null;
  city?: string | null;
  state?: string | null;
  zipCode?: string | null;
  codigoMunicipio?: string | null;
}): Record<string, string> | undefined {
  const logradouro = (client.address || "").trim();
  const cep = onlyDigits(client.zipCode);
  const uf = (client.state || "").trim().toUpperCase();
  if (!logradouro || !cep) return undefined;

  const endereco: Record<string, string> = {
    logradouro,
    numero: (client.addressNumber || "S/N").trim(),
    cep,
  };
  if (uf) endereco.uf = uf;
  if (client.codigoMunicipio) endereco.codigo_municipio = client.codigoMunicipio;
  return endereco;
}

/** Normalizes Focus NFe status strings into our stored set. */
export function mapFocusStatus(focusStatus?: string | null): string {
  switch (focusStatus) {
    case "autorizado":
      return "autorizado";
    case "cancelado":
      return "cancelado";
    case "erro_autorizacao":
    case "rejeitado":
      return "erro_autorizacao";
    case "processando_autorizacao":
    default:
      return "processando_autorizacao";
  }
}

export type FocusNfeStatusResult = {
  ok: boolean;
  httpStatus: number;
  status: string; // normalized
  numero?: string;
  codigoVerificacao?: string;
  urlPdf?: string;
  urlXml?: string;
  errorMessage?: string;
  raw?: any;
};

function resolveUrl(host: string, value?: string | null): string | undefined {
  if (!value) return undefined;
  if (/^https?:\/\//i.test(value)) return value;
  return `${host}${value.startsWith("/") ? "" : "/"}${value}`;
}

/** Consults Focus NFe for the current status of a `ref`. */
export async function fetchNfseStatus(
  ambiente: string | null | undefined,
  token: string,
  ref: string,
): Promise<FocusNfeStatusResult> {
  const base = focusNfeBaseUrl(ambiente);
  const host = focusNfeHost(ambiente);
  const auth = Buffer.from(`${token}:`).toString("base64");
  const response = await fetch(`${base}/nfse/${encodeURIComponent(ref)}`, {
    method: "GET",
    headers: { Authorization: `Basic ${auth}` },
  });
  const txt = await response.text();
  let data: any;
  try {
    data = JSON.parse(txt);
  } catch {
    data = { raw: txt };
  }

  const errMsg = Array.isArray(data?.erros)
    ? data.erros.map((e: any) => e?.mensagem || e?.message || JSON.stringify(e)).join("; ")
    : data?.mensagem || data?.message;

  return {
    ok: response.ok,
    httpStatus: response.status,
    status: mapFocusStatus(data?.status),
    numero: data?.numero ? String(data.numero) : undefined,
    codigoVerificacao: data?.codigo_verificacao || undefined,
    urlPdf: resolveUrl(host, data?.url_danfse || data?.url),
    urlXml: resolveUrl(host, data?.caminho_xml_nota_fiscal),
    errorMessage: errMsg || undefined,
    raw: data,
  };
}
