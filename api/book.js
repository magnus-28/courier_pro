import { readDb, writeDb, calculateBackendParcelCharge, sendJson } from "./_lib/store.js";

function escapeTgHtml(str) {
  return String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

async function resolveTelegramChatId(botToken) {
  if (process.env.TELEGRAM_CHAT_ID) {
    return String(process.env.TELEGRAM_CHAT_ID).trim();
  }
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

async function sendTelegramBookingAlert(booking, shopName) {
  const botToken = (process.env.TELEGRAM_BOT_TOKEN || "").trim();
  if (!botToken) {
    return { sent: false, reason: "TELEGRAM_BOT_TOKEN not set in Vercel Environment Variables." };
  }
  const chatId = await resolveTelegramChatId(botToken);
  if (!chatId) {
    return { sent: false, reason: "TELEGRAM_CHAT_ID not found. Send /start to @Courier_pro_details_bot on Telegram first." };
  }

  const lines = [
    `<b>📦 New Courier Booking — ${escapeTgHtml(shopName)}</b>`,
    `<b>Booking ID:</b> <code>${escapeTgHtml(booking.id)}</code>`,
    `<b>Date:</b> ${escapeTgHtml(booking.createdAt)}`,
    ``,
    `<b>👤 Sender:</b> ${escapeTgHtml(booking.senderName)} (${escapeTgHtml(booking.senderPhone)})${booking.senderEmail ? ` | ${escapeTgHtml(booking.senderEmail)}` : ""}`,
    `<b>🚚 Handover:</b> ${booking.pickupMode === "home" ? `Home Pickup (${booking.pickupDistanceKm} km) — ${escapeTgHtml(booking.pickupAddress)}` : "Drop at Shop (Uma Nagar)"}`,
    ``,
    `<b>📍 Receiver:</b> ${escapeTgHtml(booking.receiverName)} (${escapeTgHtml(booking.receiverPhone)})`,
    `<b>Destination:</b> ${escapeTgHtml(booking.destAddress)}`,
    `<b>Sector:</b> ${escapeTgHtml(booking.sectorName)}${booking.destDistanceKm > 0 ? ` (${booking.destDistanceKm} km)` : ""}`,
    ``,
    `<b>⚖️ Parcel:</b> ${escapeTgHtml(booking.slabLabel)} | ${booking.weightKg} kg`,
    `<b>Contents:</b> ${escapeTgHtml(booking.contents)}`,
    `<b>Packaging Service:</b> ${booking.packagingNeeded ? "YES — Requested (charges not fixed)" : "No"}`,
    ``,
    `<b>💰 Fare Breakdown:</b>`,
    `• Parcel Charge: ₹${booking.parcelCharge}`,
    `• Home Pickup Charge: ₹${booking.pickupCharge}`,
    `• <b>Total Payable: ₹${booking.totalAmount}</b> (${escapeTgHtml(booking.paymentMethod)})`
  ];

  try {
    const res = await fetch(`https://api.telegram.org/bot${botToken}/sendMessage`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        chat_id: chatId,
        text: lines.join("\n"),
        parse_mode: "HTML"
      })
    });
    const data = await res.json().catch(() => ({}));
    return { sent: Boolean(res.ok && data.ok), chatId, status: res.status };
  } catch (err) {
    return { sent: false, reason: err.message };
  }
}

async function sendCustomerEmail(toEmail, subject, textBody) {
  const resendKey = process.env.RESEND_API_KEY || "";
  const fromEmail = process.env.FROM_EMAIL || "CourierPro <onboarding@resend.dev>";
  if (!resendKey || !toEmail) return { sent: false, reason: "Optional RESEND_API_KEY or email not provided" };
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${resendKey}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        from: fromEmail,
        to: [toEmail],
        subject,
        text: textBody
      })
    });
    return { sent: res.ok, status: res.status };
  } catch (err) {
    return { sent: false, reason: err.message };
  }
}

export default async function handler(req, res) {
  if (req.method !== "POST") {
    return sendJson(res, 405, { error: "Method not allowed. Use POST /api/book." });
  }

  const db = await readDb();
  const b = req.body || {};
  const phoneRe = /^[6-9]\d{9}$/;
  const senderPhone = String(b.senderPhone || "").replace(/\D/g, "");
  const receiverPhone = String(b.receiverPhone || "").replace(/\D/g, "");

  if (!b.senderName || !phoneRe.test(senderPhone) || !b.receiverName || !phoneRe.test(receiverPhone) || !b.destAddress) {
    return sendJson(res, 400, { error: "Missing or invalid sender/receiver details." });
  }

  const weightKg = Number(b.weightKg);
  const sectorSl = Number(b.sectorSl);
  const service = String(b.service || "dox");
  const parcelRes = calculateBackendParcelCharge(db.rates, sectorSl, service, weightKg);
  if (!parcelRes.valid) {
    return sendJson(res, 400, { error: parcelRes.error });
  }

  const rateRow = db.rates.find((r) => r.sl === sectorSl);
  const pickupMode = b.pickupMode === "home" ? "home" : "shop";
  const pickupDistanceKm = pickupMode === "home" ? Math.max(0.5, Number(b.pickupDistanceKm) || 0.5) : 0;
  const pickupCharge = pickupMode === "home" ? Math.round(pickupDistanceKm * Number(db.settings.pickupPerKm) * 100) / 100 : 0;
  const totalAmount = Math.round((parcelRes.charge + pickupCharge) * 100) / 100;
  const packagingNeeded = Boolean(b.packagingNeeded);
  const senderEmail = String(b.senderEmail || "").trim();

  const now = new Date();
  const ymd = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, "0")}${String(now.getDate()).padStart(2, "0")}`;
  const bookingId = `CP-${ymd}-${Math.floor(1000 + Math.random() * 9000)}`;

  const customerMessage = pickupMode === "home"
    ? `Hi ${String(b.senderName).trim()}, your parcel (Booking ID: ${bookingId}) is successfully booked with ${db.settings.shopName}! Your parcel will be picked up shortly from ${String(b.pickupAddress || "your pickup address").trim()}, and tracking details will be provided shortly.`
    : `Hi ${String(b.senderName).trim()}, your parcel (Booking ID: ${bookingId}) is successfully booked with ${db.settings.shopName}! Tracking details will be provided shortly.`;

  const booking = {
    id: bookingId,
    createdAt: now.toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" }),
    senderName: String(b.senderName).trim(),
    senderPhone,
    senderEmail,
    packagingNeeded,
    customerMessage,
    pickupMode,
    pickupAddress: pickupMode === "home" ? String(b.pickupAddress || "").trim() : "Dropped at Uma Nagar Shop",
    pickupDistanceKm,
    pickupCharge,
    receiverName: String(b.receiverName).trim(),
    receiverPhone,
    destAddress: String(b.destAddress).trim(),
    destDistanceKm: Math.max(0, Number(b.destDistanceKm) || 0),
    sectorSl,
    sectorName: rateRow.sector,
    service,
    weightKg: Math.round(weightKg * 1000) / 1000,
    slabLabel: parcelRes.slabLabel,
    contents: String(b.contents || "Parcel").trim(),
    parcelCharge: parcelRes.charge,
    totalAmount,
    paymentMethod: b.paymentMethod === "Cash on Delivery" ? "Cash on Delivery" : "UPI/QR",
    paymentStatus: "Unpaid",
    status: "Booked"
  };

  db.bookings.unshift(booking);
  await writeDb(db);

  const [telegramAlert, customerEmail] = await Promise.all([
    sendTelegramBookingAlert(booking, db.settings.shopName),
    sendCustomerEmail(senderEmail, `Booking Confirmed: ${booking.id} — ${db.settings.shopName}`, customerMessage)
  ]);

  return sendJson(res, 201, {
    booking,
    notifications: {
      customerMessage,
      telegramOwner: telegramAlert,
      emailCustomer: customerEmail
    }
  });
}
