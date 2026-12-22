import { readDb, sendJson } from "./_lib/store.js";

function escapeTgHtml(str) {
  return String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

async function resolveEnquiryChatId(botToken) {
  const configured = (process.env.TELEGRAM_ENQUIRY_CHAT_ID || process.env.TELEGRAM_CHAT_ID || "").trim();
  if (configured) return configured;
  try {
    const res = await fetch(`https://api.telegram.org/bot${botToken}/getUpdates?limit=10`);
    if (!res.ok) return "";
    const data = await res.json();
    const updates = Array.isArray(data.result) ? data.result : [];
    for (let i = updates.length - 1; i >= 0; i--) {
      const chat = updates[i]?.message?.chat || updates[i]?.channel_post?.chat;
      if (chat && chat.id) return String(chat.id);
    }
  } catch {}
  return "";
}

export default async function handler(req, res) {
  if (req.method !== "POST") {
    return sendJson(res, 405, { error: "Method not allowed. Use POST /api/enquiry." });
  }

  const { name, phone, message } = req.body || {};
  const cleanName = String(name || "").trim();
  const cleanPhone = String(phone || "").trim();
  const cleanMsg = String(message || "").trim();

  if (cleanName.length < 2 || cleanPhone.length < 7 || cleanMsg.length < 2) {
    return sendJson(res, 400, { error: "Please enter your name, phone number, and message." });
  }

  const db = await readDb();
  const botToken = (process.env.TELEGRAM_ENQUIRY_BOT_TOKEN || "").trim();
  const timestamp = new Date().toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Kolkata" });

  if (!botToken) {
    return sendJson(res, 200, {
      ok: true,
      telegram: { sent: false, reason: "TELEGRAM_ENQUIRY_BOT_TOKEN not set in Vercel Environment Variables." }
    });
  }

  const chatId = await resolveEnquiryChatId(botToken);
  if (!chatId) {
    return sendJson(res, 200, {
      ok: true,
      telegram: { sent: false, reason: "Send /start to @Courier_pro_enquiry_bot on Telegram first." }
    });
  }

  const text = [
    `<b>💬 New Customer Enquiry — ${escapeTgHtml(db.settings.shopName)}</b>`,
    `<b>Date:</b> ${escapeTgHtml(timestamp)}`,
    ``,
    `<b>👤 Name:</b> ${escapeTgHtml(cleanName)}`,
    `<b>📞 Phone:</b> ${escapeTgHtml(cleanPhone)}`,
    `<b>📝 Message:</b>`,
    `${escapeTgHtml(cleanMsg)}`
  ].join("\n");

  try {
    const tgRes = await fetch(`https://api.telegram.org/bot${botToken}/sendMessage`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ chat_id: chatId, text, parse_mode: "HTML" })
    });
    const data = await tgRes.json().catch(() => ({}));
    return sendJson(res, 200, {
      ok: true,
      telegram: { sent: Boolean(tgRes.ok && data.ok), chatId, status: tgRes.status }
    });
  } catch (err) {
    return sendJson(res, 200, {
      ok: true,
      telegram: { sent: false, reason: err.message }
    });
  }
}
