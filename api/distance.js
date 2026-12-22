import { readDb, BASE_JETLINE_RATES, sendJson } from "./_lib/store.js";

const FALLBACK_COORDS = {
  "zero mile": [26.1465, 85.4070],
  "mithanpura": [26.1120, 85.4050],
  "kalyani": [26.1225, 85.3905],
  "brahmpura": [26.1310, 85.3670],
  "bhagwanpur": [26.1195, 85.3595],
  "patna": [25.5941, 85.1376],
  "darbhanga": [26.1542, 85.8918],
  "sitamarhi": [26.5937, 85.4906],
  "motihari": [26.6470, 84.9189],
  "samastipur": [25.8629, 85.7810],
  "gaya": [24.7914, 85.0002],
  "ranchi": [23.3441, 85.3096],
  "kolkata": [22.5726, 88.3639],
  "delhi": [28.6139, 77.2090],
  "noida": [28.5355, 77.3910],
  "lucknow": [26.8467, 80.9462],
  "gorakhpur": [26.7606, 83.3732],
  "mumbai": [19.0760, 72.8777],
  "ahmedabad": [23.0225, 72.5714],
  "bengaluru": [12.9716, 77.5946],
  "bangalore": [12.9716, 77.5946],
  "hyderabad": [17.3850, 78.4867],
  "chennai": [13.0827, 80.2707],
  "guwahati": [26.1445, 91.7362],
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
  for (const row of BASE_JETLINE_RATES) {
    if (row.keywords.some((kw) => lower.includes(kw))) return row.sl;
  }
  return null;
}

export default async function handler(req, res) {
  if (req.method !== "GET") return sendJson(res, 405, { error: "Method not allowed" });
  const address = String(req.query?.address || "").trim();
  if (!address) return sendJson(res, 400, { ok: false, message: "Address query is required." });

  const db = await readDb();
  const sLat = Number(db.settings.shopLat);
  const sLng = Number(db.settings.shopLng);
  const detectedSectorSl = detectSector(address);

  try {
    const nomUrl = `https://nominatim.openstreetmap.org/search?format=json&limit=1&countrycodes=in&q=${encodeURIComponent(address)}`;
    const nomRes = await fetch(nomUrl, {
      headers: {
        Accept: "application/json",
        "User-Agent": "CourierPro-Bihar-App/1.0"
      }
    });
    if (nomRes.ok) {
      const nomData = await nomRes.json();
      if (Array.isArray(nomData) && nomData.length > 0) {
        const dLat = parseFloat(nomData[0].lat);
        const dLng = parseFloat(nomData[0].lon);
        try {
          const osrmUrl = `https://router.project-osrm.org/route/v1/driving/${sLng},${sLat};${dLng},${dLat}?overview=false`;
          const osrmRes = await fetch(osrmUrl);
          if (osrmRes.ok) {
            const osrmData = await osrmRes.json();
            if (osrmData.routes && osrmData.routes.length > 0) {
              const km = Math.max(0.5, Math.round((osrmData.routes[0].distance / 1000) * 10) / 10);
              return sendJson(res, 200, { ok: true, km, source: "OpenStreetMap OSRM Road Route", detectedSectorSl });
            }
          }
        } catch {}
        const km = Math.max(0.5, Math.round(haversineKm(sLat, sLng, dLat, dLng) * 1.32 * 10) / 10);
        return sendJson(res, 200, { ok: true, km, source: "OpenStreetMap Geocoded Estimate", detectedSectorSl });
      }
    }
  } catch {}

  const lower = address.toLowerCase();
  for (const [city, coords] of Object.entries(FALLBACK_COORDS)) {
    if (lower.includes(city)) {
      const km = Math.max(0.5, Math.round(haversineKm(sLat, sLng, coords[0], coords[1]) * 1.32 * 10) / 10);
      return sendJson(res, 200, { ok: true, km, source: `Estimated Road Distance (${city.toUpperCase()})`, detectedSectorSl });
    }
  }

  return sendJson(res, 200, { ok: false, message: "Address not found on OpenStreetMap. Enter km manually.", detectedSectorSl });
}
