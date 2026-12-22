import { readDb, writeDb, verifyToken, sendJson } from "./_lib/store.js";

export default async function handler(req, res) {
  const auth = verifyToken(req);
  if (!auth || auth.role !== "owner") {
    return sendJson(res, 403, { error: "Owner authorization required." });
  }
  const db = await readDb();

  if (req.method === "GET") {
    return sendJson(res, 200, {
      accounts: db.accounts.map(({ id, name, email, role }) => ({ id, name, email, role }))
    });
  }

  if (req.method === "POST") {
    const { name, email, password } = req.body || {};
    if (!name || !email || !password || String(password).length < 4) {
      return sendJson(res, 400, { error: "Name, email, and password (min 4 chars) are required." });
    }
    const cleanEmail = String(email).trim().toLowerCase();
    if (db.accounts.some((a) => a.email.toLowerCase() === cleanEmail)) {
      return sendJson(res, 409, { error: "An account with this email already exists." });
    }
    const acc = { id: `acc-${Date.now()}`, name: String(name).trim(), email: cleanEmail, password: String(password), role: "staff" };
    db.accounts.push(acc);
    await writeDb(db);
    return sendJson(res, 201, { account: { id: acc.id, name: acc.name, email: acc.email, role: acc.role } });
  }

  if (req.method === "DELETE") {
    const id = req.query?.id || req.body?.id;
    const target = db.accounts.find((a) => a.id === id);
    if (!target) return sendJson(res, 404, { error: "Account not found." });
    if (target.role === "owner") return sendJson(res, 400, { error: "Primary owner account cannot be deleted." });
    db.accounts = db.accounts.filter((a) => a.id !== id);
    await writeDb(db);
    return sendJson(res, 200, { deleted: id });
  }

  return sendJson(res, 405, { error: "Method not allowed" });
}
