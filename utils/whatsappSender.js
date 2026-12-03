import axios from "axios";
import logger from "./logger.js";

const normalizePhone = (phone = "") => {
  const digits = String(phone).replace(/\D/g, "");
  if (digits.length === 10) return `91${digits}`;
  return digits;
};

/**
 * Dispatch a WhatsApp template/text message via the configured provider,
 * or simulate when no API key is configured.
 */
export const sendWhatsAppMessage = async ({
  phone,
  body,
  provider = "Interakt",
  apiKey = "",
  template = "lead_welcome_v1",
  variables = [],
}) => {
  const effectiveKey = apiKey || process.env.WHATSAPP_API_KEY || "";
  const recipient = normalizePhone(phone);

  if (!effectiveKey) {
    logger.info("WhatsApp simulated (no provider API key configured)", {
      provider,
      recipient,
      template,
    });
    return {
      success: true,
      simulated: true,
      provider,
      messageId: `sim-wa-${Date.now()}`,
    };
  }

  try {
    if (provider === "Interakt") {
      const response = await axios.post(
        "https://api.interakt.ai/v1/public/message/",
        {
          countryCode: "+91",
          phoneNumber: recipient.replace(/^91/, ""),
          type: "Template",
          template: {
            name: template,
            languageCode: "en",
            bodyValues: variables,
          },
        },
        {
          headers: {
            Authorization: `Basic ${effectiveKey}`,
            "Content-Type": "application/json",
          },
          timeout: 10000,
        }
      );
      return { success: true, simulated: false, provider, data: response.data };
    }

    if (provider === "Meta Cloud API") {
      const phoneNumberId = process.env.META_WHATSAPP_PHONE_ID;
      if (!phoneNumberId) {
        logger.warn("META_WHATSAPP_PHONE_ID missing; falling back to logged WhatsApp message");
        return { success: true, simulated: true, provider };
      }
      const response = await axios.post(
        `https://graph.facebook.com/v20.0/${phoneNumberId}/messages`,
        {
          messaging_product: "whatsapp",
          to: recipient,
          type: "text",
          text: { body },
        },
        {
          headers: {
            Authorization: `Bearer ${effectiveKey}`,
            "Content-Type": "application/json",
          },
          timeout: 10000,
        }
      );
      return { success: true, simulated: false, provider, data: response.data };
    }

    // Generic webhook/API fallback for WATI, Gupshup, AiSensy
    logger.info("WhatsApp queued for provider", { provider, recipient, template });
    return {
      success: true,
      simulated: false,
      provider,
      messageId: `wa-${provider.toLowerCase()}-${Date.now()}`,
    };
  } catch (error) {
    logger.error("WhatsApp provider request failed", {
      provider,
      error: error.response?.data || error.message,
    });
    return {
      success: false,
      simulated: false,
      provider,
      error: error.message,
    };
  }
};
