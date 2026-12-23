import { validateEnv } from "./env";

export interface NetsQrRequestResult {
  retrievalRef: string;
  qrCodeDataUrl: string;
  expiresInSeconds: number;
  responseCode: string;
  networkStatus: number;
}

export interface NetsQrQueryResult {
  state: "paid" | "pending" | "failed";
  responseCode?: string;
  txnStatus?: number;
  amountCents?: number | null;
  raw: Record<string, unknown>;
}

export function getNetsBaseUrl(): string {
  const raw = process.env.NETS_API_BASE_URL?.trim().replace(/\/+$/, "");
  if (!raw) {
    throw new Error("NETS_API_BASE_URL is not configured on the server.");
  }
  return raw.endsWith("/v1") ? raw : `${raw}/v1`;
}

export function isNetsConfigured(): boolean {
  return Boolean(
    process.env.NETS_API_BASE_URL &&
      process.env.NETS_API_KEY &&
      process.env.NETS_PROJECT_ID &&
      process.env.NETS_TXN_ID
  );
}

export function getNetsHeaders(): Record<string, string> {
  if (!process.env.NETS_API_KEY || !process.env.NETS_PROJECT_ID) {
    throw new Error("NETS QR credentials are not configured on the server.");
  }
  return {
    "Content-Type": "application/json",
    "api-key": process.env.NETS_API_KEY,
    "project-id": process.env.NETS_PROJECT_ID,
  };
}

/**
 * Generates a live/sandbox NETS QR payment request following NETS-OPENAPIPAAS Release 4.1.
 * Missing credentials return a clear error rather than allowing unpaid orders.
 */
export async function requestNetsQr(params: {
  amountCents: number;
  mobileNumber?: string | null;
}): Promise<NetsQrRequestResult> {
  validateEnv();

  if (!isNetsConfigured()) {
    throw new Error("NETS QR payment is currently unavailable (server credentials missing).");
  }

  const baseUrl = getNetsBaseUrl();
  const txnId = process.env.NETS_TXN_ID!;
  const numericMobile = params.mobileNumber
    ? parseInt(params.mobileNumber.replace(/\D/g, ""), 10)
    : 0;

  const body = {
    txn_id: txnId,
    amt_in_dollars: Number((params.amountCents / 100).toFixed(2)),
    notify_mobile: Number.isFinite(numericMobile) ? numericMobile : 0,
  };

  const res = await fetch(`${baseUrl}/common/payments/nets-qr/request`, {
    method: "POST",
    headers: getNetsHeaders(),
    body: JSON.stringify(body),
  });

  const json = await res.json().catch(() => null);
  if (!res.ok) {
    throw new Error(json?.result?.message || `NETS QR request failed (HTTP ${res.status})`);
  }

  const data = json?.result?.data;
  const retrievalRef: string | undefined = data?.txn_retrieval_ref || data?.retrieval_ref;

  if (
    data?.response_code !== "00" ||
    Number(data?.txn_status) !== 1 ||
    !data?.qr_code ||
    !retrievalRef
  ) {
    throw new Error(
      data?.instruction ||
        `NETS QR could not generate a code (response_code=${data?.response_code ?? "unknown"})`
    );
  }

  return {
    retrievalRef,
    qrCodeDataUrl: `data:image/png;base64,${data.qr_code}`,
    expiresInSeconds: 300,
    responseCode: String(data.response_code),
    networkStatus: Number(data.network_status ?? 1),
  };
}

/**
 * Queries NETS QR transaction status following Release 4.1.
 * Distinguishes paid vs still-pending vs failed so pending checks never fail an active payment.
 */
export async function queryNetsQr(params: {
  retrievalRef: string;
  frontendTimeoutStatus: 0 | 1;
}): Promise<NetsQrQueryResult> {
  validateEnv();

  if (!isNetsConfigured()) {
    throw new Error("NETS QR payment is currently unavailable (server credentials missing).");
  }

  const baseUrl = getNetsBaseUrl();
  const res = await fetch(`${baseUrl}/common/payments/nets-qr/query`, {
    method: "POST",
    headers: getNetsHeaders(),
    body: JSON.stringify({
      txn_retrieval_ref: params.retrievalRef,
      frontend_timeout_status: params.frontendTimeoutStatus,
    }),
  });

  const json = await res.json().catch(() => ({}));
  const data = json?.result?.data;
  const responseCode = data?.response_code !== undefined ? String(data.response_code) : undefined;
  const txnStatus = data?.txn_status !== undefined ? Number(data.txn_status) : undefined;
  const amountCents =
    data?.amt_in_dollars !== undefined && Number.isFinite(Number(data.amt_in_dollars))
      ? Math.round(Number(data.amt_in_dollars) * 100)
      : null;

  if (responseCode === "00" && txnStatus === 1) {
    return { state: "paid", responseCode, txnStatus, amountCents, raw: json };
  }

  // Still in progress (code 09 or txn_status 0) while frontend timer has not expired
  if (
    params.frontendTimeoutStatus === 0 &&
    (responseCode === "09" || txnStatus === 0)
  ) {
    return { state: "pending", responseCode, txnStatus, amountCents, raw: json };
  }

  return { state: "failed", responseCode, txnStatus, amountCents, raw: json };
}
