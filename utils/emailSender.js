import nodemailer from "nodemailer";
import logger from "./logger.js";

let transporter = null;

const getTransporter = () => {
  if (transporter) return transporter;

  const user = process.env.SMTP_USER;
  const pass = process.env.SMTP_PASS;
  if (!user || !pass) return null;

  transporter = nodemailer.createTransport({
    host: process.env.SMTP_HOST || "smtp.hostinger.com",
    port: Number(process.env.SMTP_PORT) || 465,
    secure: process.env.SMTP_SECURE !== "false",
    auth: { user, pass },
  });

  return transporter;
};

/**
 * Send a transactional email via SMTP, or log in simulated mode when SMTP credentials are absent.
 */
export const sendEmail = async ({ to, subject, text, html, replyTo }) => {
  const smtp = getTransporter();
  const fromName = process.env.SMTP_FROM_NAME || "IMAC At Home";
  const fromEmail = process.env.SMTP_FROM_EMAIL || process.env.SMTP_USER || "info@imacathome.co.in";

  if (!smtp) {
    logger.info("Email simulated (SMTP_USER/SMTP_PASS not configured)", { to, subject });
    return {
      success: true,
      simulated: true,
      messageId: `sim-email-${Date.now()}`,
    };
  }

  const info = await smtp.sendMail({
    from: `"${fromName}" <${fromEmail}>`,
    to,
    subject,
    text,
    html: html || `<div style="font-family: Arial, sans-serif; white-space: pre-line;">${text || ""}</div>`,
    replyTo: replyTo || fromEmail,
  });

  logger.info("Email dispatched via SMTP", { to, subject, messageId: info.messageId });
  return {
    success: true,
    simulated: false,
    messageId: info.messageId,
  };
};
