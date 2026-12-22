import crypto from "node:crypto";

export const BASE_JETLINE_RATES = [
  { sl: 1, sector: "WITHIN CITY (LOCAL)", keywords: ["muzaffarpur", "uma nagar", "rasulpur", "842001", "842002", "842003", "842004", "zero mile", "mithanpura", "kalyani", "brahmpura", "bhagwanpur", "maripur", "local"], dox100: 20, dox250: 20, dox500: 30, dox1000: 45, surf10: 20, surfAbove10: 20, air10: null, airAbove10: null },
  { sl: 2, sector: "BIHAR (Dist. Head Quarter)", keywords: ["patna", "gaya", "bhagalpur", "darbhanga", "purnia", "begusarai", "motihari", "hajipur", "samastipur", "sitamarhi", "chapra", "siwan", "arrah", "katihar", "munger", "saharsa", "madhubani", "bettiah", "bihar"], dox100: 25, dox250: 25, dox500: 35, dox1000: 50, surf10: 25, surfAbove10: 25, air10: null, airAbove10: null },
  { sl: 3, sector: "BIHAR (SATELLITE)", keywords: ["bihar satellite", "rural bihar", "block", "tehsil"], dox100: 40, dox250: 40, dox500: 50, dox1000: 70, surf10: 30, surfAbove10: 30, air10: null, airAbove10: null },
  { sl: 4, sector: "JHARKHAND (Dist. Head Quarter)", keywords: ["ranchi", "jamshedpur", "dhanbad", "bokaro", "deoghar", "hazaribagh", "giridih", "jharkhand"], dox100: 50, dox250: 50, dox500: 65, dox1000: 80, surf10: 35, surfAbove10: 35, air10: null, airAbove10: null },
  { sl: 5, sector: "JHARKHAND (SATELLITE)", keywords: ["jharkhand satellite"], dox100: 50, dox250: 50, dox500: 65, dox1000: 90, surf10: 40, surfAbove10: 40, air10: null, airAbove10: null },
  { sl: 6, sector: "EAST ZONE (KOLKATA)", keywords: ["kolkata", "howrah", "salt lake", "dum dum", "calcutta"], dox100: 50, dox250: 50, dox500: 70, dox1000: 95, surf10: 60, surfAbove10: 60, air10: null, airAbove10: null },
  { sl: 7, sector: "WEST BENGAL", keywords: ["west bengal", "siliguri", "durgapur", "asansol", "darjeeling", "kharagpur", "malda"], dox100: 60, dox250: 65, dox500: 75, dox1000: 100, surf10: 70, surfAbove10: 70, air10: null, airAbove10: null },
  { sl: 8, sector: "GUWAHATI / ODISHA", keywords: ["guwahati", "odisha", "orissa", "bhubaneswar", "cuttack", "puri", "rourkela", "assam"], dox100: 60, dox250: 65, dox500: 85, dox1000: 130, surf10: 80, surfAbove10: 80, air10: 300, airAbove10: 250 },
  { sl: 9, sector: "NORTH EAST / J. & K.", keywords: ["jammu", "srinagar", "kashmir", "shillong", "aizawl", "kohima", "gangtok", "sikkim", "meghalaya", "arunachal", "nagaland", "mizoram", "ladakh"], dox100: 100, dox250: 100, dox500: 125, dox1000: 160, surf10: 150, surfAbove10: 150, air10: 300, airAbove10: 240 },
  { sl: 10, sector: "NORTH ZONE (DELHI / NCR)", keywords: ["delhi", "new delhi", "noida", "gurgaon", "gurugram", "faridabad", "ghaziabad", "ncr"], dox100: 70, dox250: 75, dox500: 100, dox1000: 115, surf10: 70, surfAbove10: 70, air10: 180, airAbove10: 150 },
  { sl: 11, sector: "U.P. / U.A. / P.B. / H.R.", keywords: ["uttar pradesh", "lucknow", "kanpur", "varanasi", "gorakhpur", "prayagraj", "allahabad", "agra", "dehradun", "uttarakhand", "chandigarh", "ludhiana", "amritsar", "punjab", "haryana", "rohtak", "panipat"], dox100: 55, dox250: 60, dox500: 80, dox1000: 120, surf10: 65, surfAbove10: 65, air10: null, airAbove10: null },
  { sl: 12, sector: "RAJ. / M.P. / CHATTISGARH / H.P.", keywords: ["rajasthan", "jaipur", "jodhpur", "udaipur", "madhya pradesh", "bhopal", "indore", "gwalior", "chhattisgarh", "raipur", "bilaspur", "himachal", "shimla"], dox100: 75, dox250: 75, dox500: 95, dox1000: 140, surf10: 80, surfAbove10: 80, air10: null, airAbove10: null },
  { sl: 13, sector: "WEST ZONE (MUMBAI / AHMEDABAD)", keywords: ["mumbai", "navi mumbai", "thane", "ahmedabad", "bombay"], dox100: 75, dox250: 80, dox500: 100, dox1000: 145, surf10: 85, surfAbove10: 85, air10: 170, airAbove10: 160 },
  { sl: 14, sector: "MAHARASTRA / GUJRAT / VIDARBHA", keywords: ["maharashtra", "pune", "nagpur", "nashik", "aurangabad", "gujarat", "surat", "vadodara", "rajkot", "vidarbha"], dox100: 75, dox250: 80, dox500: 105, dox1000: 160, surf10: 90, surfAbove10: 90, air10: 180, airAbove10: 170 },
  { sl: 15, sector: "SOUTH ZONE (MAA, BLR, HYD.)", keywords: ["chennai", "bengaluru", "bangalore", "hyderabad", "secunderabad", "madras"], dox100: 80, dox250: 85, dox500: 115, dox1000: 170, surf10: 95, surfAbove10: 95, air10: 220, airAbove10: 200 },
  { sl: 16, sector: "KARNATKA / TAMILNADU / A.P. / KERLA", keywords: ["karnataka", "mysuru", "mangalore", "tamil nadu", "coimbatore", "madurai", "andhra", "visakhapatnam", "vijayawada", "kerala", "kochi", "trivandrum", "telangana"], dox100: 80, dox250: 85, dox500: 110, dox1000: 170, surf10: 95, surfAbove10: 95, air10: 220, airAbove10: 220 },
  { sl: 17, sector: "AGARTALA / IMPHAL / GOA", keywords: ["agartala", "tripura", "imphal", "manipur", "goa", "panaji", "margao"], dox100: 100, dox250: 110, dox500: 150, dox1000: 250, surf10: null, surfAbove10: null, air10: 250, airAbove10: 230 }
];

export function buildMarkedUpRates(markupPct = 40) {
  const mult = 1 + (Number(markupPct) || 0) / 100;
  const r = (v) => (v === null || v === undefined || v === "" ? null : Math.round(v * mult * 100) / 100);
  return BASE_JETLINE_RATES.map((row) => ({
    sl: row.sl,
    sector: row.sector,
    dox100: r(row.dox100),
    dox250: r(row.dox250),
    dox500: r(row.dox500),
    dox1000: r(row.dox1000),
    surf10: r(row.surf10),
    surfAbove10: r(row.surfAbove10),
    air10: r(row.air10),
    airAbove10: r(row.airAbove10)
  }));
}

export function calculateBackendParcelCharge(rates, sectorSl, service, weightKg) {
  const rateRow = rates.find((r) => r.sl === Number(sectorSl));
  const w = Number(weightKg);
  if (!rateRow || isNaN(w) || w <= 0) {
    return { valid: false, charge: 0, slabLabel: "Invalid weight", error: "Weight must be greater than 0." };
  }
  if (service === "dox") {
    if (w <= 0.1) return { valid: true, charge: rateRow.dox100, slabLabel: "DOX 0–100g" };
    if (w <= 0.25) return { valid: true, charge: rateRow.dox250, slabLabel: "DOX 101–250g" };
    if (w <= 0.5) return { valid: true, charge: rateRow.dox500, slabLabel: "DOX 251–500g" };
    if (w <= 1.0) return { valid: true, charge: rateRow.dox1000, slabLabel: "DOX 501g–1Kg" };
    if (rateRow.surf10 !== null) {
      const extraKg = Math.ceil(w - 1);
      const total = Math.round((rateRow.dox1000 + extraKg * rateRow.surf10) * 100) / 100;
      return { valid: true, charge: total, slabLabel: `DOX 1Kg + ${extraKg}kg extra` };
    }
    return { valid: false, charge: 0, slabLabel: "Over 1 Kg", error: "DOX is up to 1 Kg for this sector. Choose NON-DOX Air." };
  }
  if (service === "surface") {
    if (rateRow.surf10 === null) {
      return { valid: false, charge: 0, slabLabel: "N.A.", error: `NON-DOX Surface is unavailable for ${rateRow.sector}.` };
    }
    const billedKg = Math.max(1, Math.ceil(w));
    const unit = billedKg > 10 ? rateRow.surfAbove10 : rateRow.surf10;
    return { valid: true, charge: Math.round(billedKg * unit * 100) / 100, slabLabel: `NON-DOX Surface ${billedKg > 10 ? ">10Kg" : "1–10Kg"} (${billedKg} kg × ₹${unit})` };
  }
  if (service === "air") {
    if (rateRow.air10 === null) {
      return { valid: false, charge: 0, slabLabel: "N.A.", error: `NON-DOX Air is unavailable for ${rateRow.sector}.` };
    }
    const billedKg = Math.max(1, Math.ceil(w));
    const unit = billedKg > 10 ? rateRow.airAbove10 : rateRow.air10;
    return { valid: true, charge: Math.round(billedKg * unit * 100) / 100, slabLabel: `NON-DOX Air ${billedKg > 10 ? ">10Kg" : "1–10Kg"} (${billedKg} kg × ₹${unit})` };
  }
  return { valid: false, charge: 0, slabLabel: "Invalid", error: "Invalid service type." };
}

function getDefaultDb() {
  return {
    settings: {
      shopName: "CourierPro Express",
      shopAddress: "597W+C6J, Uma Nagar, Rasulpur Saidpur Bazid, Rasulpur Saiyad Salem, Bihar 842004",
      shopLat: 26.163587,
      shopLng: 85.395516,
      shopPhone: "+91 9334915791",
      shopEmail: "manashmanish271@gmail.com",
      upiId: "magnus28@slc",
      customQrDataUrl: "",
      markupPct: 40,
      pickupPerKm: 20
    },
    rates: buildMarkedUpRates(40),
    accounts: [
      { id: "acc-owner", name: "Shop Owner", email: "owner@courierpro.in", password: "owner123", role: "owner" },
      { id: "acc-staff-1", name: "Ravi Counter Staff", email: "staff@courierpro.in", password: "staff123", role: "staff" }
    ],
    bookings: [
      {
        id: "CP-20261222-1001",
        createdAt: "22 Dec 2026, 10:15 AM",
        senderName: "Ankit Thakur",
        senderPhone: "9835123456",
        pickupMode: "home",
        pickupAddress: "Zero Mile Chowk, Muzaffarpur, Bihar",
        pickupDistanceKm: 2.8,
        pickupCharge: 56,
        receiverName: "Sneha Verma",
        receiverPhone: "9431098765",
        destAddress: "Boring Road, Patna, Bihar 800001",
        destDistanceKm: 74.2,
        sectorSl: 2,
        sectorName: "BIHAR (Dist. Head Quarter)",
        service: "dox",
        weightKg: 0.25,
        slabLabel: "DOX 101–250g",
        contents: "University Marksheet",
        parcelCharge: 35,
        totalAmount: 91,
        paymentMethod: "UPI/QR",
        paymentStatus: "Paid",
        status: "In Transit"
      },
      {
        id: "CP-20261222-1002",
        createdAt: "22 Dec 2026, 11:30 AM",
        senderName: "Meena Enterprises",
        senderPhone: "9934567890",
        pickupMode: "shop",
        pickupAddress: "Dropped at Shop",
        pickupDistanceKm: 0,
        pickupCharge: 0,
        receiverName: "Vikram Malhotra",
        receiverPhone: "9811223344",
        destAddress: "Sector 18, Noida, Delhi NCR 201301",
        destDistanceKm: 1018.5,
        sectorSl: 10,
        sectorName: "NORTH ZONE (DELHI / NCR)",
        service: "air",
        weightKg: 2.0,
        slabLabel: "NON-DOX Air 1–10Kg (2 kg × ₹252)",
        contents: "Urgent Sample Garments",
        parcelCharge: 504,
        totalAmount: 504,
        paymentMethod: "UPI/QR",
        paymentStatus: "Paid",
        status: "Picked Up"
      }
    ]
  };
}

// In-memory cache + optional Upstash Redis / Vercel KV REST backend
const REDIS_URL = process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL || "";
const REDIS_TOKEN = process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN || "";
const DB_KEY = "courierpro:db:v1";

if (!globalThis.__courierproDb) {
  globalThis.__courierproDb = getDefaultDb();
}

export async function readDb() {
  if (REDIS_URL && REDIS_TOKEN) {
    try {
      const res = await fetch(`${REDIS_URL}/get/${encodeURIComponent(DB_KEY)}`, {
        headers: { Authorization: `Bearer ${REDIS_TOKEN}` }
      });
      if (res.ok) {
        const json = await res.json();
        if (json && json.result) {
          const parsed = typeof json.result === "string" ? JSON.parse(json.result) : json.result;
          globalThis.__courierproDb = parsed;
          return parsed;
        }
      }
    } catch (err) {
      console.error("Redis read fallback:", err.message);
    }
  }
  return globalThis.__courierproDb;
}

export async function writeDb(db) {
  globalThis.__courierproDb = db;
  if (REDIS_URL && REDIS_TOKEN) {
    try {
      await fetch(`${REDIS_URL}/set/${encodeURIComponent(DB_KEY)}`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${REDIS_TOKEN}`,
          "Content-Type": "application/json"
        },
        body: JSON.stringify(JSON.stringify(db))
      });
    } catch (err) {
      console.error("Redis write fallback:", err.message);
    }
  }
}

// HMAC-SHA256 stateless auth token
const AUTH_SECRET = process.env.AUTH_SECRET || "courierpro-umanagar-default-secret-change-in-vercel";

export function signToken(payload) {
  const data = Buffer.from(JSON.stringify({ ...payload, iat: Date.now() })).toString("base64url");
  const sig = crypto.createHmac("sha256", AUTH_SECRET).update(data).digest("base64url");
  return `${data}.${sig}`;
}

export function verifyToken(req) {
  const authHeader = req.headers?.authorization || "";
  if (!authHeader.startsWith("Bearer ")) return null;
  const token = authHeader.slice(7).trim();
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [data, sig] = parts;
  const expected = crypto.createHmac("sha256", AUTH_SECRET).update(data).digest("base64url");
  if (sig !== expected) return null;
  try {
    return JSON.parse(Buffer.from(data, "base64url").toString("utf8"));
  } catch {
    return null;
  }
}

export function sendJson(res, status, data) {
  res.statusCode = status;
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.end(JSON.stringify(data));
}
