import { readDb, writeDb, verifyToken, buildMarkedUpRates, sendJson } from "./_lib/store.js";

export default async function handler(req, res) {
  const db = await readDb();

  if (req.method === "GET") {
    return sendJson(res, 200, {
      settings: db.settings,
      rates: db.rates
    });
  }

  if (req.method === "PUT") {
    const auth = verifyToken(req);
    if (!auth || auth.role !== "owner") {
      return sendJson(res, 403, { error: "Owner authorization required." });
    }
    const body = req.body || {};
    if (body.settings) {
      db.settings = { ...db.settings, ...body.settings };
    }
    if (body.recalculateMarkup !== undefined) {
      const pct = Number(body.recalculateMarkup);
      db.settings.markupPct = isNaN(pct) ? 40 : pct;
      db.rates = buildMarkedUpRates(db.settings.markupPct);
    } else if (Array.isArray(body.rates) && body.rates.length === 17) {
      db.rates = body.rates;
    }
    await writeDb(db);
    return sendJson(res, 200, { settings: db.settings, rates: db.rates });
  }

  return sendJson(res, 405, { error: "Method not allowed" });
}
