import { readDb, BASE_JETLINE_RATES, sendJson } from "./_lib/store.js";

// Comprehensive Muzaffarpur neighborhoods + major Indian cities fallback
const FALLBACK_COORDS = {
  // Muzaffarpur local neighborhoods & landmarks
  "uma nagar": [26.1636, 85.3955],
  "skmch": [26.1580, 85.3970],
  "zero mile": [26.1465, 85.4070],
  "jhapaha": [26.1780, 85.4150],
  "chandwara": [26.1268, 85.4012],
  "marwari high school": [26.1258, 85.3995],
  "jp colony": [26.1275, 85.4020],
  "akharaghat": [26.1360, 85.3915],
  "balughat": [26.1335, 85.3975],
  "sikandarpur": [26.1355, 85.3835],
  "saraiyaganj": [26.1245, 85.3920],
  "sutapatti": [26.1225, 85.3945],
  "kalyani": [26.1215, 85.3905],
  "motijheel": [26.1205, 85.3885],
  "tilak maidan": [26.1235, 85.3875],
  "company bagh": [26.1255, 85.3835],
  "station road": [26.1185, 85.3820],
  "maripur": [26.1195, 85.3775],
  "juran chapra": [26.1230, 85.3770],
  "brahmpura": [26.1310, 85.3670],
  "laxmi chowk": [26.1345, 85.3735],
  "mit": [26.1365, 85.3720],
  "bairia": [26.1425, 85.3520],
  "kolhua": [26.1480, 85.3590],
  "chandni chowk": [26.1305, 85.3575],
  "bhagwanpur": [26.1195, 85.3595],
  "gobarsahi": [26.1065, 85.3635],
  "majhaulia": [26.1095, 85.3725],
  "ramdayalu": [26.1025, 85.3825],
  "kacchi pakki": [26.0985, 85.3935],
  "atardah": [26.1045, 85.3915],
  "kalambagh": [26.1135, 85.3835],
  "aghorya bazar": [26.1105, 85.3865],
  "amgola": [26.1140, 85.3920],
  "mithanpura": [26.1120, 85.4050],
  "kanhauli": [26.1070, 85.4095],
  "sherpur": [26.1020, 85.4180],
  "pankhatoli": [26.1165, 85.3945],
  "hari sabha": [26.1175, 85.3965],
  "ramna": [26.1160, 85.4005],
  "club road": [26.1180, 85.3990],
  "damuchak": [26.1115, 85.3810],
  "chata chowk": [26.1145, 85.3825],
  "chakkar chowk": [26.1200, 85.3715],
  "patahi": [26.1125, 85.3490],
  "sadatpur": [26.1485, 85.3510],
  "pokhraira": [26.1220, 85.3925],
  "musahri": [26.1280, 85.4320],
  // Major Bihar & India Cities (including common spellings)
  "patna": [25.5941, 85.1376],
  "darbhanga": [26.1542, 85.8918],
  "sitamarhi": [26.5937, 85.4906],
  "motihari": [26.6470, 84.9189],
  "samastipur": [25.8629, 85.7810],
  "hajipur": [25.6858, 85.2146],
  "begusarai": [25.4182, 86.1272],
  "gaya": [24.7914, 85.0002],
  "bhagalpur": [25.2425, 86.9842],
  "purnia": [25.7771, 87.4753],
  "chapra": [25.7811, 84.7543],
  "siwan": [26.2196, 84.3567],
  "ranchi": [23.3441, 85.3096],
  "jamshedpur": [22.8046, 86.2029],
  "dhanbad": [23.7957, 86.4304],
  "kolkata": [22.5726, 88.3639],
  "delhi": [28.6139, 77.2090],
  "noida": [28.5355, 77.3910],
  "gurugram": [28.4595, 77.0266],
  "gurgaon": [28.4595, 77.0266],
  "lucknow": [26.8467, 80.9462],
  "gorakhpur": [26.7606, 83.3732],
  "gorkahpur": [26.7606, 83.3732],
  "varanasi": [25.3176, 82.9739],
  "kanpur": [26.4499, 80.3319],
  "mumbai": [19.0760, 72.8777],
  "pune": [18.5204, 73.8567],
  "ahmedabad": [23.0225, 72.5714],
  "bengaluru": [12.9716, 77.5946],
  "bangalore": [12.9716, 77.5946],
  "hyderabad": [17.3850, 78.4867],
  "chennai": [13.0827, 80.2707],
  "guwahati": [26.1445, 91.7362],
  "bhubaneswar": [20.2961, 85.8245],
  "jaipur": [26.9124, 75.7873],
  "goa": [15.4909, 73.8278]
};

function haversineKm(lat1, lon1, lat2, lon2) {
  const toRad = (d) => (d * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function detectSector(address) {
  const lower = (address || "").toLowerCase();
  if (lower.includes("gorkahpur")) return 11;
  for (const row of BASE_JETLINE_RATES) {
    if (row.keywords.some((kw) => lower.includes(kw))) return row.sl;
  }
  return null;
}

async function osrmRouteKm(sLat, sLng, dLat, dLng) {
  try {
    const osrmUrl = `https://router.project-osrm.org/route/v1/driving/${sLng},${sLat};${dLng},${dLat}?overview=false`;
    const osrmRes = await fetch(osrmUrl);
    if (osrmRes.ok) {
      const osrmData = await osrmRes.json();
      if (osrmData.routes && osrmData.routes.length > 0) {
        return { km: Math.max(0.5, Math.round((osrmData.routes[0].distance / 1000) * 10) / 10), source: "OpenStreetMap OSRM Road Route" };
      }
    }
  } catch {}
  return { km: Math.max(0.5, Math.round(haversineKm(sLat, sLng, dLat, dLng) * 1.32 * 10) / 10), source: "OpenStreetMap Road Estimate" };
}

async function geocodePhoton(query, biasLat, biasLng) {
  try {
    const url = `https://photon.komoot.io/api/?q=${encodeURIComponent(query)}&lat=${biasLat}&lon=${biasLng}&limit=1`;
    const res = await fetch(url, { headers: { Accept: "application/json", "User-Agent": "CourierPro-Bihar/1.0" } });
    if (!res.ok) return null;
    const data = await res.json();
    const feat = data?.features?.[0];
    if (feat?.geometry?.coordinates?.length === 2) {
      const [lon, lat] = feat.geometry.coordinates;
      // Sanity check within India bounding box
      if (lat >= 6 && lat <= 37 && lon >= 68 && lon <= 98) {
        return { lat, lng: lon };
      }
    }
  } catch {}
  return null;
}

async function geocodeNominatim(query) {
  try {
    const url = `https://nominatim.openstreetmap.org/search?format=json&limit=1&countrycodes=in&q=${encodeURIComponent(query)}`;
    const res = await fetch(url, { headers: { Accept: "application/json", "User-Agent": "CourierPro-Bihar/1.0" } });
    if (!res.ok) return null;
    const data = await res.json();
    if (Array.isArray(data) && data.length > 0) {
      return { lat: parseFloat(data[0].lat), lng: parseFloat(data[0].lon) };
    }
  } catch {}
  return null;
}

function buildSearchCandidates(rawAddress, mode) {
  const clean = rawAddress.replace(/\s+/g, " ").trim();
  const candidates = [];
  if (mode === "pickup" && !/muzaffarpur|bihar|842/i.test(clean)) {
    candidates.push(`${clean}, Muzaffarpur, Bihar`);
  }
  candidates.push(clean);
  // Strip landmark clauses like "near ...", "opp ...", "behind ..."
  const stripped = clean.replace(/\b(near|opp\.?|opposite|behind|beside|in front of|infront of)\b.*$/i, "").trim();
  if (stripped && stripped.length >= 3 && stripped !== clean) {
    candidates.push(mode === "pickup" ? `${stripped}, Muzaffarpur, Bihar` : stripped);
  }
  return [...new Set(candidates)];
}

export default async function handler(req, res) {
  if (req.method !== "GET") return sendJson(res, 405, { error: "Method not allowed" });
  const db = await readDb();
  const sLat = Number(db.settings.shopLat);
  const sLng = Number(db.settings.shopLng);

  // Direct GPS coordinates (from "Use My GPS" button)
  if (req.query?.lat && req.query?.lng) {
    const dLat = parseFloat(req.query.lat);
    const dLng = parseFloat(req.query.lng);
    if (!isNaN(dLat) && !isNaN(dLng)) {
      const routed = await osrmRouteKm(sLat, sLng, dLat, dLng);
      return sendJson(res, 200, { ok: true, km: routed.km, source: `GPS + ${routed.source}`, detectedSectorSl: 1 });
    }
  }

  const address = String(req.query?.address || "").trim();
  const mode = String(req.query?.mode || "dest");
  if (!address) return sendJson(res, 400, { ok: false, message: "Address query is required." });

  const detectedSectorSl = detectSector(address);
  const lower = address.toLowerCase();

  // Check instant local locality match first if pickup mode matches a known Muzaffarpur area,
  // while still preferring live OSRM driving route for exact road km!
  const candidates = buildSearchCandidates(address, mode);
  for (const q of candidates) {
    const pt = (await geocodePhoton(q, sLat, sLng)) || (await geocodeNominatim(q));
    if (pt) {
      // If pickup mode, ignore wildly distant geocodes (> 60km away) so local fallback can catch Muzaffarpur areas
      if (mode === "pickup" && haversineKm(sLat, sLng, pt.lat, pt.lng) > 60) {
        continue;
      }
      const routed = await osrmRouteKm(sLat, sLng, pt.lat, pt.lng);
      return sendJson(res, 200, { ok: true, km: routed.km, source: routed.source, detectedSectorSl });
    }
  }

  // Fallback to comprehensive Muzaffarpur & India locality coordinates + OSRM road route
  for (const [place, coords] of Object.entries(FALLBACK_COORDS)) {
    if (lower.includes(place)) {
      const routed = await osrmRouteKm(sLat, sLng, coords[0], coords[1]);
      return sendJson(res, 200, { ok: true, km: routed.km, source: `${routed.source} (${place.toUpperCase()})`, detectedSectorSl: detectedSectorSl || (mode === "pickup" ? 1 : null) });
    }
  }

  return sendJson(res, 200, {
    ok: false,
    message: "Tip: Add your area/city (e.g. 'Chandwara, Muzaffarpur'), tap Use GPS, or enter km manually.",
    detectedSectorSl
  });
}
