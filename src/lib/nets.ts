import QRCode from "qrcode";
import { randomBytes } from "crypto";

export interface NetsQrRequestResult {
  mode: "live" | "mock";
  retrievalRef: string;
  qrCodeDataUrl: string;
  expiresInSeconds: number;
  responseCode?: string;
  networkStatus?: number;
}

export interface NetsQrQueryResult {
  paid: boolean;
  responseCode?: string;
  txnStatus?: number;
  raw: Record<string, unknown>;
}

export const DEFAULT_NETS_BASE_URL = "https://sandbox.nets.openapipaas.com/api/v1";

export function getNetsBaseUrl(): string {
  const raw = (process.env.NETS_API_BASE_URL || DEFAULT_NETS_BASE_URL).replace(/\/+$/, "");
  return raw.endsWith("/v1") ? raw : `${raw}/v1`;
}

export function getNetsHeaders(): Record<string, string> {
  return {
    "Content-Type": "application/json",
    "api-key": process.env.NETS_API_KEY || "",
    "project-id": process.env.NETS_PROJECT_ID || "",
  };
}

export function isNetsMockMode(): boolean {
  if (
    process.env.NETS_MOCK_MODE === "false" &&
    process.env.NETS_API_KEY &&
    process.env.NETS_PROJECT_ID
  ) {
    return false;
  }
  return true;
}

/**
 * Generates a NETS QR payment request following the NETS-OPENAPIPAAS Release 4.1 spec:
 * POST {baseUrl}/v1/common/payments/nets-qr/request
 * Body: { txn_id, amt_in_dollars, notify_mobile }
 */
export async function requestNetsQr(params: {
  orderNumber: string;
  amountCents: number;
  merchantId: string;
  mobileNumber?: string | null;
}): Promise<NetsQrRequestResult> {
  if (!isNetsMockMode()) {
    const baseUrl = getNetsBaseUrl();
    const txnId = process.env.NETS_TXN_ID;
    if (!txnId) {
      throw new Error("NETS_TXN_ID is not configured on the server");
    }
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
      throw new Error(
        json?.result?.message || `NETS QR request failed with HTTP ${res.status}`
      );
    }

    const data = json?.result?.data;
    const retrievalRef: string | undefined =
      data?.txn_retrieval_ref || data?.retrieval_ref;

    if (
      data?.response_code !== "00" ||
      Number(data?.txn_status) !== 1 ||
      !data?.qr_code ||
      !retrievalRef
    ) {
      throw new Error(
        data?.instruction ||
          `NETS QR rejected request (response_code=${data?.response_code ?? "unknown"}, network_status=${data?.network_status ?? "unknown"})`
      );
    }

    return {
      mode: "live",
      retrievalRef,
      qrCodeDataUrl: `data:image/png;base64,${data.qr_code}`,
      expiresInSeconds: 300,
      responseCode: data.response_code,
      networkStatus: data.network_status,
    };
  }

  // Mock / Sandbox Simulator mode for local dev without live credentials
  const retrievalRef = `NETS-SIM-${randomBytes(6).toString("hex").toUpperCase()}`;
  const payload = JSON.stringify({
    provider: "NETS_QR_SANDBOX",
    app: "SITnSavour",
    orderNumber: params.orderNumber,
    amountSGD: (params.amountCents / 100).toFixed(2),
    ref: retrievalRef,
  });

  const qrCodeDataUrl = await QRCode.toDataURL(payload, {
    width: 280,
    margin: 2,
    color: {
      dark: "#0f172a",
      light: "#ffffff",
    },
  });

  return {
    mode: "mock",
    retrievalRef,
    qrCodeDataUrl,
    expiresInSeconds: 300,
  };
}

/**
 * Queries NETS QR transaction status following Release 4.1 spec:
 * POST {baseUrl}/v1/common/payments/nets-qr/query
 * Body: { txn_retrieval_ref, frontend_timeout_status }
 */
export async function queryNetsQr(params: {
  retrievalRef: string;
  frontendTimeoutStatus: 0 | 1;
}): Promise<NetsQrQueryResult> {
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
  const paid = data?.response_code === "00" && Number(data?.txn_status) === 1;

  return {
    paid,
    responseCode: data?.response_code,
    txnStatus: data?.txn_status,
    raw: json,
  };
}
