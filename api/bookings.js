import { readDb, writeDb, verifyToken, calculateBackendParcelCharge, sendJson } from "./_lib/store.js";

export default async function handler(req, res) {
  const db = await readDb();

  // GET: Public tracking by ?id=CP-... OR Admin list all bookings
  if (req.method === "GET") {
    const trackId = req.query?.id;
    if (trackId) {
      const found = db.bookings.find((b) => b.id.toUpperCase() === String(trackId).trim().toUpperCase());
      if (!found) return sendJson(res, 404, { error: "Booking not found." });
      return sendJson(res, 200, { booking: found });
    }
    const auth = verifyToken(req);
    if (!auth) return sendJson(res, 401, { error: "Admin sign-in required." });
    return sendJson(res, 200, { bookings: db.bookings });
  }

  // POST: Create new booking with authoritative backend +40% & ₹20/km calculation
  if (req.method === "POST") {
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

    const now = new Date();
    const ymd = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, "0")}${String(now.getDate()).padStart(2, "0")}`;
    const booking = {
      id: `CP-${ymd}-${Math.floor(1000 + Math.random() * 9000)}`,
      createdAt: now.toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" }),
      senderName: String(b.senderName).trim(),
      senderPhone,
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
    return sendJson(res, 201, { booking });
  }

  // PATCH: Update booking status or paymentStatus (Owner or Staff)
  if (req.method === "PATCH") {
    const auth = verifyToken(req);
    if (!auth) return sendJson(res, 401, { error: "Admin sign-in required." });
    const { id, status, paymentStatus } = req.body || {};
    const target = db.bookings.find((x) => x.id === id);
    if (!target) return sendJson(res, 404, { error: "Booking not found." });
    const validStatuses = ["Booked", "Picked Up", "In Transit", "Delivered", "Cancelled"];
    if (status && validStatuses.includes(status)) target.status = status;
    if (paymentStatus && ["Paid", "Unpaid"].includes(paymentStatus)) target.paymentStatus = paymentStatus;
    await writeDb(db);
    return sendJson(res, 200, { booking: target });
  }

  return sendJson(res, 405, { error: "Method not allowed" });
}
