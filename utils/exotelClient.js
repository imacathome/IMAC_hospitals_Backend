import axios from "axios";
import logger from "./logger.js";

/**
 * Normalize a phone number to 10-digit Indian format or clean international format for Exotel.
 */
export const normalizeExotelPhone = (phone = "") => {
  const digits = String(phone || "").replace(/\D/g, "");
  if (!digits) return "";
  if (digits.length === 10) return `0${digits}`;
  if (digits.length === 12 && digits.startsWith("91")) return `0${digits.slice(2)}`;
  if (digits.length === 11 && digits.startsWith("0")) return digits;
  return `+${digits}`;
};

/**
 * Extract trailing 10 digits for loose lead deduplication / lookup across formats.
 */
export const getPhoneTail10 = (phone = "") => {
  const digits = String(phone || "").replace(/\D/g, "");
  return digits.length >= 10 ? digits.slice(-10) : digits;
};

export const getExotelConfig = () => {
  const accountSid = process.env.EXOTEL_ACCOUNT_SID || "";
  const apiKey = process.env.EXOTEL_API_KEY || "";
  const apiToken = process.env.EXOTEL_API_TOKEN || "";
  const subdomain = (process.env.EXOTEL_SUBDOMAIN || "api.in.exotel.com").replace(/^https?:\/\//, "").replace(/\/$/, "");
  const callerId = process.env.EXOTEL_CALLER_ID || "";
  const agentNumber = process.env.EXOTEL_AGENT_NUMBER || "";
  const publicApiUrl = (process.env.PUBLIC_API_URL || "").replace(/\/$/, "");
  const internalNumbers = (
    process.env.EXOTEL_INTERNAL_NUMBERS || "02249345444,08591986462,08591986464,917499786044"
  )
    .split(",")
    .map((v) => v.trim())
    .filter(Boolean);

  return {
    accountSid,
    apiKey,
    apiToken,
    subdomain,
    callerId,
    agentNumber,
    internalNumbers,
    publicApiUrl,
    configured: Boolean(accountSid && apiKey && apiToken && callerId),
  };
};

/**
 * Trigger an Exotel two-legged click-to-call bridge between coordinator (From) and lead (To).
 */
export const connectExotelCall = async ({
  from,
  to,
  callerId,
  statusCallback,
  customField = "",
  record = true,
  timeLimit = 1800,
}) => {
  const cfg = getExotelConfig();
  const normalizedFrom = normalizeExotelPhone(from || cfg.agentNumber);
  const normalizedTo = normalizeExotelPhone(to);
  const effectiveCallerId = String(callerId || cfg.callerId || "").trim();

  if (!normalizedTo) {
    return { success: false, simulated: false, error: "Customer phone number is invalid" };
  }
  if (!normalizedFrom) {
    return { success: false, simulated: false, error: "Coordinator/agent phone number is not configured" };
  }

  if (!cfg.configured) {
    logger.info("Exotel simulated (credentials or caller ID not configured)", {
      from: normalizedFrom,
      to: normalizedTo,
      callerId: effectiveCallerId,
      customField,
    });
    return {
      success: true,
      simulated: true,
      callSid: `sim-exo-${Date.now()}`,
      status: "simulated",
    };
  }

  const params = new URLSearchParams();
  params.set("From", normalizedFrom);
  params.set("To", normalizedTo);
  params.set("CallerId", effectiveCallerId);
  params.set("CallType", "trans");
  params.set("Record", record ? "true" : "false");
  params.set("TimeLimit", String(timeLimit));
  if (customField) params.set("CustomField", String(customField));

  const effectiveCallback =
    statusCallback ||
    (cfg.publicApiUrl ? `${cfg.publicApiUrl}/api/public/exotel/webhook/status` : "");
  if (effectiveCallback) {
    params.set("StatusCallback", effectiveCallback);
    params.set("StatusCallbackEvents[0]", "terminal");
    params.set("StatusCallbackContentType", "application/json");
  }

  const auth = Buffer.from(`${cfg.apiKey}:${cfg.apiToken}`).toString("base64");
  const url = `https://${cfg.subdomain}/v1/Accounts/${cfg.accountSid}/Calls/connect.json`;

  try {
    const response = await axios.post(url, params.toString(), {
      headers: {
        Authorization: `Basic ${auth}`,
        "Content-Type": "application/x-www-form-urlencoded",
      },
      timeout: 12000,
    });

    const call = response.data?.Call || {};
    logger.info("Exotel call initiated", {
      callSid: call.Sid,
      status: call.Status,
      from: normalizedFrom,
      to: normalizedTo,
    });

    return {
      success: true,
      simulated: false,
      callSid: call.Sid || "",
      status: call.Status || "in-progress",
      raw: response.data,
    };
  } catch (error) {
    const detail =
      error.response?.data?.RestException?.Message ||
      error.response?.data?.message ||
      error.message;
    logger.error("Exotel connect call failed", {
      error: detail,
      status: error.response?.status,
      from: normalizedFrom,
      to: normalizedTo,
    });
    return {
      success: false,
      simulated: false,
      error: detail || "Exotel call request failed",
    };
  }
};

/**
 * Fetch recent calls from Exotel API so inbound/missed/outbound calls are always captured
 * even if Exotel App Bazar Passthru webhooks are not configured.
 */
export const fetchRecentExotelCalls = async ({ pageSize = 25 } = {}) => {
  const cfg = getExotelConfig();
  if (!cfg.configured) return [];

  const auth = Buffer.from(`${cfg.apiKey}:${cfg.apiToken}`).toString("base64");
  const url = `https://${cfg.subdomain}/v1/Accounts/${cfg.accountSid}/Calls.json?PageSize=${Number(pageSize) || 25}&SortBy=DateCreated:desc`;

  try {
    const response = await axios.get(url, {
      headers: { Authorization: `Basic ${auth}` },
      timeout: 12000,
    });
    return Array.isArray(response.data?.Calls) ? response.data.Calls : [];
  } catch (error) {
    logger.warn("Failed to fetch Exotel Calls.json", {
      error: error.response?.data?.RestException?.Message || error.message,
    });
    return [];
  }
};
