# CourierPro — Courier Booking & Management System

A full-stack courier booking website built for **Uma Nagar, Muzaffarpur, Bihar 842004** (`597W+C6J, Uma Nagar, Rasulpur Saidpur Bazid, Rasulpur Saiyad Salem, Bihar 842004`), ready to upload to GitHub and deploy directly on **Vercel** with zero build step.

## What's Included
- **Backend Pricing Engine (`api/_lib/store.js`)**: All 17 sectors from the Jetline Rate List automatically increased by **+40%** before applying to the backend, plus **₹20/km** home pickup pricing from the Uma Nagar shop coordinates (`26.163587, 85.395516`).
- **Free OpenStreetMap Routing (`api/distance.js`)**: Server-side Nominatim geocoding + OSRM driving route calculation (no Google Maps API key needed).
- **Public Customer Pages (`public/index.html`)**: Home, Book Parcel (with validation, UPI/QR & Cash on Delivery, printable receipt), Track Parcel, Services & Rates, About, Contact, and FAQ.
- **Role-Based Admin Portal (`api/auth/login.js`, `api/bookings.js`, `api/config.js`, `api/staff.js`)**:
  - **Owner** (`owner@courierpro.in` / `owner123`): Full control over bookings, payment status, sector rates, global markup %, ₹/km pickup rate, shop details, UPI ID, custom QR upload, and staff accounts.
  - **Staff** (`staff@courierpro.in` / `staff123`): View, search, filter, and update booking & payment statuses (cannot access Settings or Staff management).

## Folder Structure
```text
courierpro-vercel/
├── api/
│   ├── _lib/store.js       # Backend rate engine (+40%), auth & Redis/KV store
│   ├── auth/login.js       # POST /api/auth/login (Owner & Staff sign-in)
│   ├── bookings.js         # GET/POST/PATCH /api/bookings (book, track, manage)
│   ├── config.js           # GET/PUT /api/config (shop, UPI/QR & rate matrix)
│   ├── distance.js         # GET /api/distance (OpenStreetMap Nominatim + OSRM)
│   └── staff.js            # GET/POST/DELETE /api/staff (Owner-only staff mgmt)
├── public/
│   ├── assets/hero-hub.png # Shop hero banner
│   ├── css/styles.css      # Custom styles & print receipt rules
│   ├── js/
│   │   ├── api.js          # Backend API client (with local fallback)
│   │   ├── rates.js        # Shared Jetline +40% price calculator helpers
│   │   └── app.js          # Complete frontend UI & Admin Dashboard controller
│   └── index.html          # Main multi-view application
├── package.json
├── vercel.json
├── .env.example
└── .gitignore
```

## Deploy to GitHub & Vercel (3 Steps)
1. **Upload to GitHub**:
   ```bash
   cd courierpro-vercel
   git init
   git add .
   git commit -m "Initial CourierPro deployment"
   git branch -M main
   git remote add origin https://github.com/<your-username>/courierpro.git
   git push -u origin main
   ```
2. **Import into Vercel**:
   - Go to [vercel.com/new](https://vercel.com/new), import your `courierpro` repository, keep **Framework Preset** as `Other` (handled automatically by `vercel.json`), and click **Deploy**.
3. **Optional — Permanent Cloud Database (Free Tier)**:
   - In your Vercel Project Dashboard, go to **Storage → Create Database → Upstash Redis** (or add `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN` + `AUTH_SECRET` in **Settings → Environment Variables**) and redeploy. Bookings, custom rates, UPI QR, and staff accounts will then persist permanently across deployments.
