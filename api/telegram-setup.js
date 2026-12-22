import { sendJson } from "./_lib/store.js";

export default async function handler(req, res) {
  if (req.method !== "GET") return sendJson(res, 405, { error: "Method not allowed" });
  const botToken = (process.env.TELEGRAM_BOT_TOKEN || "").trim();
  if (!botToken) {
    return sendJson(res, 400, {
      ok: false,
      message: "Set TELEGRAM_BOT_TOKEN in Vercel Environment Variables first."
    });
  }
  try {
    const tgRes = await fetch(`https://api.telegram.org/bot${botToken}/getUpdates?limit=10`);
    const data = await tgRes.json();
    const chats = [];
    for (const u of data.result || []) {
      const c = u?.message?.chat || u?.channel_post?.chat;
      if (c && !chats.some((x) => x.id === c.id)) {
        chats.push({ id: String(c.id), type: c.type, name: c.first_name || c.title || c.username || "" });
      }
    }
    return sendJson(res, 200, {
      ok: true,
      bot: "@Courier_pro_details_bot",
      chats,
      nextStep: chats.length
        ? "Copy your chat id above and add it as TELEGRAM_CHAT_ID in Vercel Environment Variables."
        : "Open t.me/Courier_pro_details_bot on Telegram, tap Start (send /start), then refresh this URL."
    });
  } catch (err) {
    return sendJson(res, 500, { ok: false, error: err.message });
  }
}
