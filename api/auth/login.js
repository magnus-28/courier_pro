import { readDb, signToken, sendJson } from "../_lib/store.js";

export default async function handler(req, res) {
  if (req.method !== "POST") {
    return sendJson(res, 405, { error: "Method not allowed" });
  }
  const { email, password } = req.body || {};
  if (!email || !password) {
    return sendJson(res, 400, { error: "Email and password are required." });
  }
  const db = await readDb();
  const user = db.accounts.find(
    (a) => a.email.toLowerCase() === String(email).trim().toLowerCase() && a.password === String(password)
  );
  if (!user) {
    return sendJson(res, 401, { error: "Invalid email or password." });
  }
  const token = signToken({ id: user.id, name: user.name, email: user.email, role: user.role });
  return sendJson(res, 200, {
    token,
    user: { id: user.id, name: user.name, email: user.email, role: user.role }
  });
}
