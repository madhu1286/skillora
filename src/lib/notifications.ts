import nodemailer from "nodemailer";
import { Resend } from "resend";
import { query } from "@/lib/db";

export async function createNotification(params: {
  userId: string;
  title: string;
  message: string;
  type?: string;
  linkUrl?: string;
}): Promise<void> {
  await query(
    `INSERT INTO notifications (user_id, title, message, type, link_url)
     VALUES ($1, $2, $3, $4, $5)`,
    [
      params.userId,
      params.title,
      params.message,
      params.type ?? "info",
      params.linkUrl ?? null,
    ]
  );
}

export interface EmailAttachment {
  filename: string;
  content: Buffer;
  contentType?: string;
}

export async function sendEmail(params: {
  to: string;
  subject: string;
  html: string;
  text?: string;
  templateName: string;
  attachments?: EmailAttachment[];
  payload?: Record<string, unknown>;
}): Promise<{
  status: "sent" | "failed" | "queued_no_credentials";
  provider: string;
  errorMessage?: string | null;
}> {
  const fromAddress = process.env.EMAIL_FROM || "Grindit Up <noreply@grinditup.edu>";
  let provider: "resend" | "gmail" | "zoho" | "smtp" | "local_queue" = "local_queue";
  let status: "sent" | "failed" | "queued_no_credentials" = "queued_no_credentials";
  let errorMessage: string | null = null;
  const plainText =
    params.text ||
    params.html
      .replace(/<style[\s\S]*?<\/style>/gi, " ")
      .replace(/<[^>]+>/g, " ")
      .replace(/\s+/g, " ")
      .trim();

  const zohoUser = process.env.ZOHO_USER?.trim();
  const zohoPass = process.env.ZOHO_APP_PASSWORD?.replace(/\s+/g, "").trim();
  const zohoHost =
    process.env.ZOHO_HOST?.trim() ||
    (zohoUser?.toLowerCase().endsWith("@zoho.com") ? "smtp.zoho.com" : "smtp.zoho.in");
  const smtpHost = process.env.SMTP_HOST?.trim();
  const smtpPort = Number(process.env.SMTP_PORT || 465);
  const smtpUser = process.env.SMTP_USER?.trim();
  const smtpPass = process.env.SMTP_PASS?.replace(/\s+/g, "").trim();
  const gmailUser = process.env.GMAIL_USER?.trim();
  const gmailPass = process.env.GMAIL_APP_PASSWORD?.replace(/\s+/g, "").trim();

  try {
    if (process.env.RESEND_API_KEY) {
      provider = "resend";
      const resend = new Resend(process.env.RESEND_API_KEY);
      const result = await resend.emails.send({
        from: fromAddress,
        to: params.to,
        subject: params.subject,
        html: params.html,
        attachments: params.attachments?.map((a) => ({
          filename: a.filename,
          content: a.content,
        })),
      });
      if (result.error) {
        status = "failed";
        errorMessage = result.error.message;
      } else {
        status = "sent";
      }
    } else if (zohoUser && zohoPass) {
      provider = "zoho";
      const zohoPort = Number(process.env.ZOHO_PORT || 465);
      const transporter = nodemailer.createTransport({
        host: zohoHost,
        port: zohoPort,
        secure: zohoPort === 465,
        auth: {
          user: zohoUser,
          pass: zohoPass,
        },
      });
      const info = await transporter.sendMail({
        from: `"GRiNDiT UP" <${zohoUser}>`,
        replyTo: zohoUser,
        to: params.to,
        subject: params.subject,
        text: plainText,
        html: params.html,
        attachments: params.attachments?.map((a) => ({
          filename: a.filename,
          content: a.content,
          contentType: a.contentType ?? "application/pdf",
        })),
      });
      if (info.rejected && info.rejected.length > 0) {
        status = "failed";
        errorMessage = `Zoho SMTP rejected recipient: ${info.rejected.join(", ")}`;
      } else {
        status = "sent";
      }
    } else if (smtpHost && smtpUser && smtpPass) {
      provider = "smtp";
      const transporter = nodemailer.createTransport({
        host: smtpHost,
        port: smtpPort,
        secure: smtpPort === 465,
        auth: {
          user: smtpUser,
          pass: smtpPass,
        },
      });
      const info = await transporter.sendMail({
        from: process.env.EMAIL_FROM || `"GRiNDiT UP" <${smtpUser}>`,
        replyTo: smtpUser,
        to: params.to,
        subject: params.subject,
        text: plainText,
        html: params.html,
        attachments: params.attachments?.map((a) => ({
          filename: a.filename,
          content: a.content,
          contentType: a.contentType ?? "application/pdf",
        })),
      });
      if (info.rejected && info.rejected.length > 0) {
        status = "failed";
        errorMessage = `SMTP rejected recipient: ${info.rejected.join(", ")}`;
      } else {
        status = "sent";
      }
    } else if (gmailUser && gmailPass) {
      provider = "gmail";
      const transporter = nodemailer.createTransport({
        service: "gmail",
        auth: {
          user: gmailUser,
          pass: gmailPass,
        },
      });
      const info = await transporter.sendMail({
        from: `"GRiNDiT UP" <${gmailUser}>`,
        replyTo: gmailUser,
        to: params.to,
        subject: params.subject,
        text: plainText,
        html: params.html,
        attachments: params.attachments?.map((a) => ({
          filename: a.filename,
          content: a.content,
          contentType: a.contentType ?? "application/pdf",
        })),
      });
      if (info.rejected && info.rejected.length > 0) {
        status = "failed";
        errorMessage = `SMTP rejected recipient: ${info.rejected.join(", ")}`;
      } else {
        status = "sent";
      }
    } else {
      provider = "local_queue";
      status = "queued_no_credentials";
      errorMessage =
        "No RESEND_API_KEY, ZOHO_USER/ZOHO_APP_PASSWORD, SMTP_*, or GMAIL_USER/GMAIL_APP_PASSWORD configured; email logged locally.";
    }
  } catch (err) {
    status = "failed";
    errorMessage = err instanceof Error ? err.message : "Email send failed";
  }

  await query(
    `INSERT INTO email_logs (recipient_email, subject, template_name, provider, status, error_message, payload, sent_at)
     VALUES ($1, $2, $3, $4, $5, $6, $7::jsonb, $8)`,
    [
      params.to,
      params.subject,
      params.templateName,
      provider,
      status,
      errorMessage,
      JSON.stringify({
        ...(params.payload ?? {}),
        htmlPreview: params.html.slice(0, 500),
      }),
      status === "sent" ? new Date().toISOString() : null,
    ]
  );

  return { status, provider, errorMessage };
}

export async function retryFailedEmails(): Promise<{ retried: number; sent: number }> {
  const res = await query<{
    id: string;
    recipient_email: string;
    subject: string;
    template_name: string;
    payload: { htmlPreview?: string };
  }>(
    `SELECT id, recipient_email, subject, template_name, payload
     FROM email_logs
     WHERE status = 'failed' AND retry_count < 3
     ORDER BY created_at ASC
     LIMIT 20`
  );

  let sent = 0;
  for (const row of res.rows) {
    const outcome = await sendEmail({
      to: row.recipient_email,
      subject: row.subject,
      html: row.payload?.htmlPreview || `<p>${row.subject}</p>`,
      templateName: `${row.template_name}_retry`,
    });
    await query(
      `UPDATE email_logs SET retry_count = retry_count + 1 WHERE id = $1`,
      [row.id]
    );
    if (outcome.status === "sent") sent += 1;
  }

  return { retried: res.rows.length, sent };
}
