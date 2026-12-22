import { BASE_JETLINE_RATES, buildMarkedUpRates, formatINR, calculateParcelCharge } from "./rates.js";
import { api, setAuthToken } from "./api.js";

let state = {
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
  accounts: [],
  bookings: []
};

let currentAdminUser = null;
let currentAdminTab = "bookings";
let lastViewedReceiptBooking = null;

function escapeHtml(str) {
  return String(str || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function showToast(message, type = "info") {
  const container = document.getElementById("toast-container");
  const colors = { success: "bg-emerald-700 text-white", error: "bg-red-600 text-white", info: "bg-slate-900 text-white" };
  const el = document.createElement("div");
  el.className = `pointer-events-auto rounded-xl px-4 py-3 text-xs sm:text-sm font-semibold shadow-lg transition ${colors[type] || colors.info}`;
  el.textContent = message;
  container.appendChild(el);
  setTimeout(() => {
    el.style.opacity = "0";
    setTimeout(() => el.remove(), 250);
  }, 3200);
}

function generateDefaultQrSvg(upiId) {
  let hash = 2166136261;
  for (let i = 0; i < upiId.length; i++) {
    hash ^= upiId.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const size = 21;
  let rects = "";
  const isFinder = (r, c) => (r < 7 && c < 7) || (r < 7 && c >= size - 7) || (r >= size - 7 && c < 7);
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      let dark = false;
      if (isFinder(r, c)) {
        const lr = r < 7 ? r : r - (size - 7);
        const lc = c < 7 ? c : c - (size - 7);
        dark = lr === 0 || lr === 6 || lc === 0 || lc === 6 || (lr >= 2 && lr <= 4 && lc >= 2 && lc <= 4);
      } else {
        dark = (Math.abs(Math.imul(hash ^ (r * 31 + c * 17), 2654435761)) % 100) < 46;
      }
      if (dark) rects += `<rect x="${c + 1}" y="${r + 1}" width="1" height="1" fill="#0f172a"/>`;
    }
  }
  return `<svg viewBox="0 0 ${size + 2} ${size + 2}" class="w-full h-full" role="img" aria-label="UPI QR Code"><rect width="${size + 2}" height="${size + 2}" fill="#ffffff"/>${rects}</svg>`;
}

function switchView(viewName) {
  document.querySelectorAll(".tab-panel").forEach((el) => el.classList.remove("active"));
  const target = document.getElementById(`view-${viewName}`);
  if (target) target.classList.add("active");
  document.querySelectorAll(".nav-link").forEach((btn) => btn.classList.toggle("active", btn.dataset.view === viewName));
  document.getElementById("mobile-nav").classList.add("hidden");
  if (viewName === "services") renderPublicRateTable();
  if (viewName === "book") updateBookingSummary();
  if (viewName === "admin") renderAdminView();
  window.scrollTo({ top: 0, behavior: "smooth" });
}

function populateSectorSelects() {
  const optionsHtml = state.rates.map((r) => `<option value="${r.sl}">${r.sl}. ${escapeHtml(r.sector)}</option>`).join("");
  const qSel = document.getElementById("quick-sector");
  const bSel = document.getElementById("book-sector");
  const qPrev = qSel.value || "1";
  const bPrev = bSel.value || "2";
  qSel.innerHTML = optionsHtml;
  bSel.innerHTML = optionsHtml;
  qSel.value = qPrev;
  bSel.value = bPrev;
}

function syncGlobalShopInfo() {
  const s = state.settings;
  document.getElementById("header-shop-name").textContent = s.shopName;
  const aboutAddr = document.getElementById("about-shop-address");
  if (aboutAddr) aboutAddr.textContent = s.shopAddress;
  document.getElementById("contact-shop-phone").textContent = s.shopPhone;
  const cEmail = document.getElementById("contact-shop-email");
  if (cEmail) cEmail.textContent = s.shopEmail || "manashmanish271@gmail.com";
  const cUpi = document.getElementById("contact-shop-upi");
  if (cUpi) cUpi.textContent = s.upiId;
  document.getElementById("home-pickup-rate-stat").textContent = `₹${s.pickupPerKm}/km`;
  document.getElementById("pickup-rate-label").textContent = `₹${s.pickupPerKm}`;
  document.getElementById("summary-pickup-rate").textContent = s.pickupPerKm;
  document.getElementById("rates-pickup-badge").textContent = s.pickupPerKm;
  document.getElementById("booking-upi-id").textContent = s.upiId;

  const qrHolder = document.getElementById("booking-qr-holder");
  qrHolder.innerHTML = s.customQrDataUrl
    ? `<img src="${s.customQrDataUrl}" alt="Shop UPI QR" class="w-full h-full object-contain" />`
    : generateDefaultQrSvg(s.upiId);
}

function updateQuickEstimate() {
  const res = calculateParcelCharge(
    state.rates,
    document.getElementById("quick-sector").value,
    document.getElementById("quick-service").value,
    parseFloat(document.getElementById("quick-weight").value)
  );
  const valEl = document.getElementById("quick-estimate-val");
  valEl.textContent = res.valid ? formatINR(res.charge) : "N.A.";
  valEl.className = res.valid ? "text-xl font-extrabold text-slate-900" : "text-lg font-extrabold text-red-600";
}

function getWeightInKg() {
  const raw = parseFloat(document.getElementById("book-weight").value);
  const unit = document.getElementById("book-weight-unit").value;
  if (isNaN(raw) || raw <= 0) return 0;
  return unit === "g" ? raw / 1000 : raw;
}

function updateBookingSummary() {
  const sectorSl = Number(document.getElementById("book-sector").value || 1);
  const service = document.getElementById("book-service").value;
  const weightKg = getWeightInKg();
  const pickupMode = document.querySelector('input[name="pickup-mode"]:checked').value;
  const pickupKm = pickupMode === "home" ? Math.max(0, parseFloat(document.getElementById("pickup-distance-km").value) || 0) : 0;
  const destKm = Math.max(0, parseFloat(document.getElementById("dest-distance-km").value) || 0);

  document.getElementById("home-pickup-box").classList.toggle("hidden", pickupMode !== "home");
  const payMethod = document.querySelector('input[name="payment-method"]:checked').value;
  document.getElementById("upi-payment-panel").classList.toggle("hidden", payMethod !== "UPI/QR");

  const rateRow = state.rates.find((r) => r.sl === sectorSl) || state.rates[0];
  const parcelRes = calculateParcelCharge(state.rates, sectorSl, service, weightKg);
  const pickupCharge = pickupMode === "home" ? Math.round(pickupKm * Number(state.settings.pickupPerKm) * 100) / 100 : 0;

  const warnEl = document.getElementById("service-na-warning");
  const submitBtn = document.getElementById("confirm-booking-btn");
  if (!parcelRes.valid) {
    warnEl.textContent = parcelRes.error;
    warnEl.classList.remove("hidden");
    submitBtn.disabled = true;
  } else {
    warnEl.classList.add("hidden");
    submitBtn.disabled = false;
  }

  const total = parcelRes.valid ? Math.round((parcelRes.charge + pickupCharge) * 100) / 100 : 0;
  document.getElementById("summary-sector").textContent = rateRow.sector;
  document.getElementById("summary-slab").textContent = parcelRes.slabLabel;
  document.getElementById("summary-parcel-charge").textContent = parcelRes.valid ? formatINR(parcelRes.charge) : "N.A.";
  document.getElementById("summary-pickup-label").textContent = pickupMode === "home" ? `Home Pickup (${pickupKm} km × ₹${state.settings.pickupPerKm})` : "Shop Drop-off";
  document.getElementById("summary-pickup-charge").textContent = formatINR(pickupCharge);
  document.getElementById("summary-dest-km").textContent = destKm > 0 ? `${destKm} km` : "Auto via OSM";
  document.getElementById("summary-total").textContent = parcelRes.valid ? formatINR(total) : "N.A.";
  document.getElementById("summary-total-bottom").textContent = parcelRes.valid ? formatINR(total) : "N.A.";
}

function setFieldError(inputId, msg) {
  const input = document.getElementById(inputId);
  const errEl = input.closest("div").parentElement.querySelector(".field-error") || input.parentElement.querySelector(".field-error");
  if (msg) {
    input.classList.add("border-red-500", "ring-1", "ring-red-400");
    if (errEl) { errEl.textContent = msg; errEl.classList.remove("hidden"); }
    return false;
  }
  input.classList.remove("border-red-500", "ring-1", "ring-red-400");
  if (errEl) errEl.classList.add("hidden");
  return true;
}

async function handleBookingSubmit(e) {
  e.preventDefault();
  let valid = true;
  const phoneRe = /^[6-9]\d{9}$/;
  const senderName = document.getElementById("sender-name").value.trim();
  const senderPhone = document.getElementById("sender-phone").value.trim().replace(/\D/g, "");
  const receiverName = document.getElementById("receiver-name").value.trim();
  const receiverPhone = document.getElementById("receiver-phone").value.trim().replace(/\D/g, "");
  const destAddress = document.getElementById("dest-address").value.trim();
  const contents = document.getElementById("parcel-contents").value.trim();
  const pickupMode = document.querySelector('input[name="pickup-mode"]:checked').value;
  const pickupAddress = document.getElementById("pickup-address").value.trim();
  const weightKg = getWeightInKg();

  if (!setFieldError("sender-name", senderName.length < 2 ? "Enter sender's full name." : "")) valid = false;
  if (!setFieldError("sender-phone", !phoneRe.test(senderPhone) ? "Enter a valid 10-digit Indian mobile number." : "")) valid = false;
  if (!setFieldError("receiver-name", receiverName.length < 2 ? "Enter receiver's full name." : "")) valid = false;
  if (!setFieldError("receiver-phone", !phoneRe.test(receiverPhone) ? "Enter a valid 10-digit Indian mobile number." : "")) valid = false;
  if (!setFieldError("dest-address", destAddress.length < 5 ? "Enter complete destination address." : "")) valid = false;
  if (!setFieldError("parcel-contents", contents.length < 2 ? "Describe parcel contents." : "")) valid = false;
  if (pickupMode === "home" && !setFieldError("pickup-address", pickupAddress.length < 4 ? "Enter home pickup address." : "")) valid = false;
  if (!setFieldError("book-weight", weightKg <= 0 ? "Enter a valid parcel weight." : "")) valid = false;

  if (!valid) {
    showToast("Please fix the highlighted fields.", "error");
    return;
  }

  const payload = {
    senderName,
    senderPhone,
    senderEmail: document.getElementById("sender-email").value.trim(),
    packagingNeeded: document.getElementById("packaging-needed").checked,
    pickupMode,
    pickupAddress,
    pickupDistanceKm: pickupMode === "home" ? parseFloat(document.getElementById("pickup-distance-km").value) || 0.5 : 0,
    receiverName,
    receiverPhone,
    destAddress,
    destDistanceKm: parseFloat(document.getElementById("dest-distance-km").value) || 0,
    sectorSl: Number(document.getElementById("book-sector").value),
    service: document.getElementById("book-service").value,
    weightKg,
    contents,
    paymentMethod: document.querySelector('input[name="payment-method"]:checked').value
  };

  try {
    const { booking } = await api.createBooking(payload);
    showToast(`Booking ${booking.id} confirmed!`, "success");
    openReceiptModal(booking);
    document.getElementById("booking-form").reset();
    document.getElementById("book-weight").value = "0.25";
    updateBookingSummary();
  } catch (err) {
    showToast(err.message, "error");
  }
}

function openReceiptModal(b) {
  if (!b) return;
  lastViewedReceiptBooking = b;
  document.getElementById("rec-shop-name").textContent = state.settings.shopName;
  document.getElementById("rec-shop-phone").textContent = `Phone: ${state.settings.shopPhone} | Email: ${state.settings.shopEmail || "manashmanish271@gmail.com"} | UPI: ${state.settings.upiId}`;
  document.getElementById("rec-id").textContent = b.id;
  document.getElementById("rec-date").textContent = b.createdAt;
  document.getElementById("rec-sender").textContent = b.senderName;
  document.getElementById("rec-sender-phone").textContent = b.senderPhone;
  document.getElementById("rec-pickup-info").textContent = b.pickupMode === "home" ? `Home Pickup (${b.pickupDistanceKm} km): ${b.pickupAddress}` : "Drop at Shop";
  document.getElementById("rec-receiver").textContent = b.receiverName;
  document.getElementById("rec-receiver-phone").textContent = b.receiverPhone;
  document.getElementById("rec-dest-address").textContent = b.destAddress;
  document.getElementById("rec-sector").textContent = b.sectorName;
  document.getElementById("rec-parcel").textContent = `${b.slabLabel} (${b.weightKg} kg) — ${b.contents}`;
  document.getElementById("rec-dist").textContent = b.destDistanceKm > 0 ? `${b.destDistanceKm} km` : "Standard Sector Route";
  document.getElementById("rec-parcel-amt").textContent = formatINR(b.parcelCharge);
  document.getElementById("rec-pickup-amt").textContent = formatINR(b.pickupCharge);
  document.getElementById("rec-total").textContent = formatINR(b.totalAmount);
  document.getElementById("rec-pay-method").textContent = b.paymentMethod;
  document.getElementById("rec-pay-status").textContent = b.paymentStatus;
  document.getElementById("rec-status").textContent = b.status;
  document.getElementById("rec-packaging-note").classList.toggle("hidden", !b.packagingNeeded);
  const fallbackMsg = b.pickupMode === "home"
    ? `Hi ${b.senderName}, your parcel (Booking ID: ${b.id}) is successfully booked! Your parcel will be picked up shortly, and tracking details will be provided shortly.`
    : `Hi ${b.senderName}, your parcel (Booking ID: ${b.id}) is successfully booked! Tracking details will be provided shortly.`;
  document.getElementById("rec-customer-msg-text").textContent = b.customerMessage || fallbackMsg;
  document.getElementById("receipt-modal").classList.remove("hidden");
}

function renderPublicRateTable() {
  const q = (document.getElementById("rate-search-input").value || "").trim().toLowerCase();
  const tbody = document.getElementById("public-rate-table-body");
  const filtered = state.rates.filter((r) => {
    if (!q) return true;
    const base = BASE_JETLINE_RATES.find((b) => b.sl === r.sl);
    return r.sector.toLowerCase().includes(q) || (base && base.keywords.some((k) => k.includes(q)));
  });
  tbody.innerHTML = filtered.map((r) => `<tr class="hover:bg-slate-50">
    <td class="px-4 py-3 font-semibold text-slate-500">${r.sl}</td>
    <td class="px-4 py-3 font-bold text-slate-900">${escapeHtml(r.sector)}</td>
    <td class="px-3 py-3 text-right font-medium">${formatINR(r.dox100)}</td>
    <td class="px-3 py-3 text-right font-medium">${formatINR(r.dox250)}</td>
    <td class="px-3 py-3 text-right font-medium">${formatINR(r.dox500)}</td>
    <td class="px-3 py-3 text-right font-medium">${formatINR(r.dox1000)}</td>
    <td class="px-3 py-3 text-right font-semibold text-blue-700">${formatINR(r.surf10)}</td>
    <td class="px-3 py-3 text-right font-semibold text-blue-700">${formatINR(r.surfAbove10)}</td>
    <td class="px-3 py-3 text-right font-semibold text-indigo-700">${formatINR(r.air10)}</td>
    <td class="px-3 py-3 text-right font-semibold text-indigo-700">${formatINR(r.airAbove10)}</td>
  </tr>`).join("");
}

const ROADMAP_STEPS = {
  1: { num: "01", title: "Step 1: Book Online in Seconds", desc: "Enter sender, receiver, and parcel weight. Auto-detect your sector and see the full fare upfront with zero hidden charges." },
  2: { num: "02", title: "Step 2: Home Pickup & Optional Packaging", desc: "Bring your parcel to our counter for ₹0 or book ₹20/km doorstep pickup. Protective packaging is available (charges vary by parcel size & material)." },
  3: { num: "03", title: "Step 3: Pay via UPI or Cash on Delivery", desc: "Scan our QR or pay directly to UPI ID magnus28@slc, or choose Cash on Delivery/Pickup. Print your receipt immediately." },
  4: { num: "04", title: "Step 4: Instant Booking Confirmation", desc: "Your booking goes straight to our dispatch team—you receive confirmation right away, and tracking details are shared shortly." },
  5: { num: "05", title: "Step 5: Fast Pan-India Delivery", desc: "Your shipment moves reliably via Surface or Air Express across all 17 Indian delivery sectors right to the receiver's door." }
};

const POLISHED_FAQS = [
  {
    q: "How does Home Pickup work and what are the charges?",
    a: "When you choose Home Pickup during booking, our rider collects the parcel right from your doorstep. Home pickup is charged at ₹20 per km based on road distance measured automatically via OpenStreetMap. Dropping your parcel at our counter is completely free (₹0)."
  },
  {
    q: "Is Parcel Packaging Service available?",
    a: "Yes! We offer protective parcel packaging including corrugated boxes, bubble wrap, and waterproof sealing. Packaging charges are not fixed—they depend on parcel size, fragility, and the packing material required, and are confirmed at handover."
  },
  {
    q: "What payment methods do you accept?",
    a: "You can pay directly via any UPI app (GPay, PhonePe, Paytm) using our QR code or official UPI ID magnus28@slc, or select Cash on Delivery / Pickup. No money passes through the website; our team verifies your payment at handover."
  },
  {
    q: "When will I receive confirmation and tracking details?",
    a: "As soon as you submit a booking, your order is logged immediately with a printable Booking ID receipt. If you choose Drop at Shop, tracking details will be shared shortly; if you choose Home Pickup, our rider will reach out and pick up your parcel shortly."
  },
  {
    q: "Which cities and regions across India do you cover?",
    a: "We deliver across all 17 pan-India courier sectors—covering local city deliveries, Bihar & Jharkhand headquarters and satellite towns, Kolkata, West Bengal, Delhi NCR, Uttar Pradesh, Mumbai, Gujarat, South India metros, Odisha, Guwahati, and the North East via DOX, Surface, and Air Express."
  },
  {
    q: "How can I reach CourierPro for bulk orders or support?",
    a: "Call us directly at +91 9334915791 or email manashmanish271@gmail.com during operating hours (Monday – Saturday, 9:30 AM – 8:00 PM) for custom bulk dispatch rates or urgent assistance."
  }
];

let heroSlideIdx = 0;
let heroSliderTimer = null;
let reviewSlideIdx = 0;
let reviewSliderTimer = null;
let faqAllExpanded = false;

function initInteractiveHome() {
  // 1. Hero Sliding Carousel
  const heroTrack = document.getElementById("hero-slider-track");
  const heroDots = document.querySelectorAll(".slider-dot");
  const goHeroSlide = (idx) => {
    heroSlideIdx = (idx + 4) % 4;
    if (heroTrack) heroTrack.style.transform = `translateX(-${heroSlideIdx * 100}%)`;
    heroDots.forEach((d, i) => {
      d.className = i === heroSlideIdx
        ? "slider-dot w-5 h-2 rounded-full bg-amber-400 transition-all"
        : "slider-dot w-2 h-2 rounded-full bg-white/50 hover:bg-white transition-all";
    });
  };
  document.getElementById("slider-prev")?.addEventListener("click", () => goHeroSlide(heroSlideIdx - 1));
  document.getElementById("slider-next")?.addEventListener("click", () => goHeroSlide(heroSlideIdx + 1));
  heroDots.forEach((d) => d.addEventListener("click", () => goHeroSlide(Number(d.dataset.slide))));

  const startHeroAuto = () => {
    clearInterval(heroSliderTimer);
    heroSliderTimer = setInterval(() => goHeroSlide(heroSlideIdx + 1), 4200);
  };
  startHeroAuto();
  const sliderWrap = document.getElementById("hero-slider");
  sliderWrap?.addEventListener("mouseenter", () => clearInterval(heroSliderTimer));
  sliderWrap?.addEventListener("mouseleave", startHeroAuto);

  // 2. Customer Reviews Slider
  const revTrack = document.getElementById("review-slider-track");
  const revDots = document.querySelectorAll(".review-dot");
  const goRevSlide = (idx) => {
    reviewSlideIdx = (idx + 3) % 3;
    if (revTrack) revTrack.style.transform = `translateX(-${reviewSlideIdx * 100}%)`;
    revDots.forEach((d, i) => {
      d.className = i === reviewSlideIdx
        ? "review-dot w-6 h-2 rounded-full bg-blue-600 transition-all"
        : "review-dot w-2 h-2 rounded-full bg-slate-300 hover:bg-slate-400 transition-all";
    });
  };
  revDots.forEach((d) => d.addEventListener("click", () => goRevSlide(Number(d.dataset.review))));
  clearInterval(reviewSliderTimer);
  reviewSliderTimer = setInterval(() => goRevSlide(reviewSlideIdx + 1), 5000);

  // 3. Interactive Snake Roadmap Nodes
  const nodes = document.querySelectorAll(".roadmap-node");
  const selectRoadmapStep = (stepNum) => {
    const info = ROADMAP_STEPS[stepNum];
    if (!info) return;
    nodes.forEach((n) => n.classList.toggle("active-step", Number(n.dataset.roadmapStep) === Number(stepNum)));
    document.getElementById("roadmap-active-num").textContent = info.num;
    document.getElementById("roadmap-active-title").textContent = info.title;
    document.getElementById("roadmap-active-desc").textContent = info.desc;
  };
  nodes.forEach((n) => {
    n.addEventListener("click", () => selectRoadmapStep(n.dataset.roadmapStep));
    n.addEventListener("mouseenter", () => selectRoadmapStep(n.dataset.roadmapStep));
  });

  // 4. Service Cards Quick-Book Buttons
  document.querySelectorAll(".service-book-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      if (btn.dataset.quickService) {
        document.getElementById("book-service").value = btn.dataset.quickService;
      }
      if (btn.dataset.quickPickup === "home") {
        const homeRadio = document.querySelector('input[name="pickup-mode"][value="home"]');
        if (homeRadio) homeRadio.checked = true;
      }
      if (btn.dataset.quickPackaging === "true") {
        document.getElementById("packaging-needed").checked = true;
      }
      switchView("book");
    });
  });

  // 5. Scroll Reveal Slide-In Observer
  const reveals = document.querySelectorAll(".reveal-slide");
  if ("IntersectionObserver" in window) {
    const io = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add("is-visible");
          io.unobserve(entry.target);
        }
      });
    }, { threshold: 0.12 });
    reveals.forEach((el) => io.observe(el));
  } else {
    reveals.forEach((el) => el.classList.add("is-visible"));
  }
}

function renderPolishedFaqs(filterText = "") {
  const q = filterText.trim().toLowerCase();
  const list = POLISHED_FAQS.filter((f) => !q || f.q.toLowerCase().includes(q) || f.a.toLowerCase().includes(q));
  const container = document.getElementById("faq-list");
  if (!list.length) {
    container.innerHTML = `<div class="bg-white rounded-2xl border border-slate-200 p-6 text-center text-sm text-slate-500">No matching questions found. Call us at +91 9334915791 for help.</div>`;
    return;
  }
  container.innerHTML = list.map((item, idx) => `
    <div class="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-sm hover:border-blue-300 transition">
      <button type="button" class="faq-toggle w-full flex items-center justify-between gap-3 px-5 py-4 text-left font-bold text-slate-900 text-sm sm:text-base hover:bg-slate-50">
        <span>${escapeHtml(item.q)}</span>
        <i data-lucide="chevron-down" class="faq-chevron w-4 h-4 text-slate-500 shrink-0 transition-transform duration-200 ${faqAllExpanded || idx === 0 ? "rotate-180" : ""}"></i>
      </button>
      <div class="faq-body ${faqAllExpanded || idx === 0 ? "" : "hidden"} px-5 pb-4 text-sm text-slate-600 leading-relaxed border-t border-slate-100 pt-3">${escapeHtml(item.a)}</div>
    </div>`).join("");
  container.querySelectorAll(".faq-toggle").forEach((btn) => {
    btn.addEventListener("click", () => {
      const body = btn.nextElementSibling;
      const icon = btn.querySelector(".faq-chevron");
      body.classList.toggle("hidden");
      if (icon) icon.classList.toggle("rotate-180");
    });
  });
  if (window.lucide && typeof window.lucide.createIcons === "function") {
    window.lucide.createIcons();
  }
}

async function renderAdminView() {
  const loginPanel = document.getElementById("admin-login-panel");
  const workspace = document.getElementById("admin-workspace");
  if (!currentAdminUser) {
    loginPanel.classList.remove("hidden");
    workspace.classList.add("hidden");
    return;
  }
  loginPanel.classList.add("hidden");
  workspace.classList.remove("hidden");
  document.getElementById("admin-user-name").textContent = currentAdminUser.name;
  document.getElementById("admin-user-email").textContent = currentAdminUser.email;
  document.getElementById("admin-avatar").textContent = currentAdminUser.name.charAt(0).toUpperCase();
  document.getElementById("admin-role-badge").textContent = currentAdminUser.role === "owner" ? "Owner" : "Staff";
  const isOwner = currentAdminUser.role === "owner";
  document.getElementById("admin-tab-settings").classList.toggle("hidden", !isOwner);
  document.getElementById("admin-tab-staff").classList.toggle("hidden", !isOwner);
  if (!isOwner && currentAdminTab !== "bookings") currentAdminTab = "bookings";
  await switchAdminTab(currentAdminTab);
}

async function switchAdminTab(tab) {
  currentAdminTab = tab;
  document.querySelectorAll(".admin-tab-btn").forEach((btn) => {
    const active = btn.dataset.adminTab === tab;
    btn.className = active
      ? "admin-tab-btn px-3.5 py-2 rounded-xl text-sm font-semibold bg-indigo-600 text-white"
      : "admin-tab-btn px-3.5 py-2 rounded-xl text-sm font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200";
  });
  document.getElementById("admin-panel-bookings").classList.toggle("hidden", tab !== "bookings");
  document.getElementById("admin-panel-settings").classList.toggle("hidden", tab !== "settings");
  document.getElementById("admin-panel-staff").classList.toggle("hidden", tab !== "staff");

  if (tab === "bookings") {
    try {
      const { bookings } = await api.listBookings();
      state.bookings = bookings;
      renderAdminBookings();
    } catch (err) { showToast(err.message, "error"); }
  }
  if (tab === "settings") renderOwnerSettings();
  if (tab === "staff") {
    try {
      const { accounts } = await api.listStaff();
      state.accounts = accounts;
      renderStaffList();
    } catch (err) { showToast(err.message, "error"); }
  }
}

function renderAdminBookings() {
  const q = (document.getElementById("admin-search").value || "").trim().toLowerCase();
  const statusF = document.getElementById("admin-filter-status").value;
  const payF = document.getElementById("admin-filter-payment").value;

  document.getElementById("kpi-total").textContent = state.bookings.length;
  document.getElementById("kpi-active").textContent = state.bookings.filter((b) => ["Booked", "Picked Up", "In Transit"].includes(b.status)).length;
  document.getElementById("kpi-paid").textContent = formatINR(state.bookings.filter((b) => b.paymentStatus === "Paid" && b.status !== "Cancelled").reduce((a, b) => a + b.totalAmount, 0));
  document.getElementById("kpi-unpaid").textContent = formatINR(state.bookings.filter((b) => b.paymentStatus === "Unpaid" && b.status !== "Cancelled").reduce((a, b) => a + b.totalAmount, 0));

  const filtered = state.bookings.filter((b) => {
    if (statusF !== "All" && b.status !== statusF) return false;
    if (payF !== "All" && b.paymentStatus !== payF) return false;
    if (!q) return true;
    return [b.id, b.senderName, b.senderPhone, b.receiverName, b.receiverPhone, b.destAddress, b.sectorName].join(" ").toLowerCase().includes(q);
  });

  const tbody = document.getElementById("admin-bookings-tbody");
  if (!filtered.length) {
    tbody.innerHTML = `<tr><td colspan="7" class="px-4 py-8 text-center text-slate-500">No bookings match your filters.</td></tr>`;
    return;
  }

  const statuses = ["Booked", "Picked Up", "In Transit", "Delivered", "Cancelled"];
  tbody.innerHTML = filtered.map((b) => `<tr class="hover:bg-slate-50">
    <td class="px-4 py-3"><div class="font-mono font-bold text-blue-700">${escapeHtml(b.id)}</div><div class="text-[11px] text-slate-500">${escapeHtml(b.createdAt)}</div></td>
    <td class="px-4 py-3"><div class="font-semibold text-slate-900">${escapeHtml(b.senderName)}</div><div class="text-xs text-slate-500">${escapeHtml(b.senderPhone)}</div><div class="text-[11px] text-amber-700">${b.pickupMode === "home" ? `Home Pickup (${b.pickupDistanceKm} km)` : "Shop Drop"}</div></td>
    <td class="px-4 py-3"><div class="font-semibold text-slate-900">${escapeHtml(b.receiverName)}</div><div class="text-xs text-slate-500 max-w-[200px] truncate">${escapeHtml(b.destAddress)}</div><div class="text-[11px] text-indigo-700 font-medium">${escapeHtml(b.sectorName)}</div></td>
    <td class="px-4 py-3"><div class="font-bold text-slate-900">${formatINR(b.totalAmount)}</div><div class="text-[11px] text-slate-500">${b.weightKg} kg · ${b.service.toUpperCase()}</div></td>
    <td class="px-4 py-3"><select data-status-id="${escapeHtml(b.id)}" class="booking-status-select rounded-lg border border-slate-300 bg-white px-2 py-1 text-xs font-semibold outline-none">${statuses.map((st) => `<option value="${st}" ${b.status === st ? "selected" : ""}>${st}</option>`).join("")}</select></td>
    <td class="px-4 py-3"><button type="button" data-pay-id="${escapeHtml(b.id)}" class="booking-pay-toggle px-2.5 py-1 rounded-lg text-xs font-bold border transition ${b.paymentStatus === "Paid" ? "bg-emerald-50 text-emerald-700 border-emerald-200" : "bg-amber-50 text-amber-800 border-amber-200"}">${escapeHtml(b.paymentStatus)} · ${escapeHtml(b.paymentMethod)}</button></td>
    <td class="px-4 py-3 text-right"><button type="button" data-rec-id="${escapeHtml(b.id)}" class="admin-receipt-btn text-xs font-bold text-indigo-600 hover:underline">View</button></td>
  </tr>`).join("");

  tbody.querySelectorAll(".booking-status-select").forEach((sel) => {
    sel.addEventListener("change", async () => {
      try {
        const { booking } = await api.updateBooking({ id: sel.dataset.statusId, status: sel.value });
        const idx = state.bookings.findIndex((x) => x.id === booking.id);
        if (idx >= 0) state.bookings[idx] = booking;
        renderAdminBookings();
        showToast(`Updated ${booking.id} to ${booking.status}`, "success");
      } catch (err) { showToast(err.message, "error"); }
    });
  });

  tbody.querySelectorAll(".booking-pay-toggle").forEach((btn) => {
    btn.addEventListener("click", async () => {
      const existing = state.bookings.find((x) => x.id === btn.dataset.payId);
      if (!existing) return;
      const nextPay = existing.paymentStatus === "Paid" ? "Unpaid" : "Paid";
      try {
        const { booking } = await api.updateBooking({ id: existing.id, paymentStatus: nextPay });
        const idx = state.bookings.findIndex((x) => x.id === booking.id);
        if (idx >= 0) state.bookings[idx] = booking;
        renderAdminBookings();
        showToast(`Marked ${booking.id} as ${booking.paymentStatus}`, "success");
      } catch (err) { showToast(err.message, "error"); }
    });
  });

  tbody.querySelectorAll(".admin-receipt-btn").forEach((btn) => {
    btn.addEventListener("click", () => openReceiptModal(state.bookings.find((x) => x.id === btn.dataset.recId)));
  });
}

function renderOwnerSettings() {
  const s = state.settings;
  document.getElementById("set-shop-name").value = s.shopName;
  document.getElementById("set-shop-address").value = s.shopAddress;
  document.getElementById("set-shop-lat").value = s.shopLat;
  document.getElementById("set-shop-lng").value = s.shopLng;
  document.getElementById("set-shop-phone").value = s.shopPhone;
  document.getElementById("set-upi-id").value = s.upiId;
  document.getElementById("set-markup-pct").value = s.markupPct;
  document.getElementById("set-pickup-per-km").value = s.pickupPerKm;

  const fields = ["dox100", "dox250", "dox500", "dox1000", "surf10", "surfAbove10", "air10", "airAbove10"];
  document.getElementById("owner-rate-matrix-body").innerHTML = state.rates.map((r) => `<tr>
    <td class="px-3 py-2 font-semibold text-slate-800 whitespace-nowrap">${r.sl}. ${escapeHtml(r.sector)}</td>
    ${fields.map((f) => `<td class="px-1.5 py-1.5"><input type="number" step="0.5" min="0" data-sl="${r.sl}" data-field="${f}" value="${r[f] === null ? "" : r[f]}" placeholder="N.A." class="rate-cell-input w-16 rounded-lg border border-slate-300 px-2 py-1 text-xs text-right outline-none" /></td>`).join("")}
  </tr>`).join("");
}

function renderStaffList() {
  const list = document.getElementById("staff-accounts-list");
  list.innerHTML = state.accounts.map((acc) => `<div class="py-3 flex items-center justify-between gap-3">
    <div><div class="font-bold text-sm text-slate-900">${escapeHtml(acc.name)} <span class="ml-1 text-[10px] uppercase px-2 py-0.5 rounded-full ${acc.role === "owner" ? "bg-indigo-100 text-indigo-700" : "bg-slate-100 text-slate-600"}">${acc.role}</span></div><div class="text-xs text-slate-500">${escapeHtml(acc.email)}</div></div>
    ${acc.role === "owner" ? `<span class="text-xs text-slate-400 font-medium">Primary Owner</span>` : `<button type="button" data-del-acc="${escapeHtml(acc.id)}" class="del-staff-btn text-xs font-bold text-red-600 hover:bg-red-50 px-3 py-1.5 rounded-lg border border-red-200">Remove</button>`}
  </div>`).join("");

  list.querySelectorAll(".del-staff-btn").forEach((btn) => {
    btn.addEventListener("click", async () => {
      try {
        await api.deleteStaff(btn.dataset.delAcc);
        state.accounts = state.accounts.filter((a) => a.id !== btn.dataset.delAcc);
        renderStaffList();
        showToast("Staff account removed.", "info");
      } catch (err) { showToast(err.message, "error"); }
    });
  });
}

async function init() {
  try {
    const cfg = await api.getConfig();
    state.settings = cfg.settings;
    state.rates = cfg.rates;
  } catch (err) {
    console.warn("Using default local config:", err.message);
  }

  populateSectorSelects();
  syncGlobalShopInfo();
  updateQuickEstimate();
  updateBookingSummary();
  renderPublicRateTable();
  renderPolishedFaqs();
  initInteractiveHome();
  document.getElementById("faq-search-input")?.addEventListener("input", (e) => renderPolishedFaqs(e.target.value));
  document.getElementById("faq-toggle-all-btn")?.addEventListener("click", (e) => {
    faqAllExpanded = !faqAllExpanded;
    e.target.textContent = faqAllExpanded ? "Collapse All" : "Expand All";
    renderPolishedFaqs(document.getElementById("faq-search-input").value);
  });

  document.querySelectorAll("[data-view]").forEach((btn) => btn.addEventListener("click", () => switchView(btn.dataset.view)));
  document.getElementById("brand-home-btn").addEventListener("click", () => switchView("home"));
  document.getElementById("mobile-menu-toggle").addEventListener("click", () => document.getElementById("mobile-nav").classList.toggle("hidden"));

  ["quick-sector", "quick-service", "quick-weight"].forEach((id) => {
    document.getElementById(id).addEventListener("input", updateQuickEstimate);
    document.getElementById(id).addEventListener("change", updateQuickEstimate);
  });
  document.getElementById("quick-proceed-btn").addEventListener("click", () => {
    document.getElementById("book-sector").value = document.getElementById("quick-sector").value;
    document.getElementById("book-service").value = document.getElementById("quick-service").value;
    document.getElementById("book-weight").value = document.getElementById("quick-weight").value;
    document.getElementById("book-weight-unit").value = "kg";
    switchView("book");
  });

  ["book-sector", "book-service", "book-weight", "book-weight-unit", "pickup-distance-km", "dest-distance-km"].forEach((id) => {
    document.getElementById(id).addEventListener("input", updateBookingSummary);
    document.getElementById(id).addEventListener("change", updateBookingSummary);
  });
  document.querySelectorAll('input[name="pickup-mode"], input[name="payment-method"]').forEach((el) => el.addEventListener("change", updateBookingSummary));
  document.getElementById("booking-form").addEventListener("submit", handleBookingSubmit);

  document.getElementById("copy-upi-btn").addEventListener("click", () => {
    navigator.clipboard?.writeText(state.settings.upiId).then(() => showToast("UPI ID copied!", "success"));
  });

  document.getElementById("calc-pickup-osm-btn").addEventListener("click", async () => {
    const addr = document.getElementById("pickup-address").value.trim();
    const statusEl = document.getElementById("pickup-osm-status");
    statusEl.textContent = "Calculating road distance via OpenStreetMap...";
    try {
      const res = await api.getDistance(addr, "pickup");
      if (res.ok) {
        document.getElementById("pickup-distance-km").value = res.km;
        statusEl.innerHTML = `<span class="text-emerald-700 font-semibold">${res.km} km</span> (${escapeHtml(res.source)}) → Pickup: <strong>${formatINR(res.km * state.settings.pickupPerKm)}</strong>`;
        updateBookingSummary();
      } else {
        statusEl.innerHTML = `<span class="text-amber-700">${escapeHtml(res.message)}</span>`;
      }
    } catch (err) { statusEl.textContent = err.message; }
  });

  document.getElementById("calc-pickup-gps-btn")?.addEventListener("click", () => {
    const statusEl = document.getElementById("pickup-osm-status");
    if (!navigator.geolocation) {
      statusEl.innerHTML = `<span class="text-amber-700">GPS not supported on this browser. Enter your area or km manually.</span>`;
      return;
    }
    statusEl.textContent = "Fetching your GPS location...";
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        try {
          const res = await api.getDistanceByCoords(pos.coords.latitude, pos.coords.longitude);
          if (res.ok) {
            document.getElementById("pickup-distance-km").value = res.km;
            statusEl.innerHTML = `<span class="text-emerald-700 font-semibold">${res.km} km</span> (${escapeHtml(res.source)}) → Pickup: <strong>${formatINR(res.km * state.settings.pickupPerKm)}</strong>`;
            updateBookingSummary();
          }
        } catch (err) {
          statusEl.textContent = err.message;
        }
      },
      () => {
        statusEl.innerHTML = `<span class="text-amber-700">Location permission denied. Type your area (e.g. Chandwara, Muzaffarpur) or enter km manually.</span>`;
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  });

  document.getElementById("calc-dest-osm-btn").addEventListener("click", async () => {
    const addr = document.getElementById("dest-address").value.trim();
    const statusEl = document.getElementById("dest-osm-status");
    statusEl.textContent = "Calculating road route via OpenStreetMap...";
    try {
      const res = await api.getDistance(addr);
      if (res.detectedSectorSl) document.getElementById("book-sector").value = String(res.detectedSectorSl);
      if (res.ok) {
        document.getElementById("dest-distance-km").value = res.km;
        statusEl.innerHTML = `<span class="text-emerald-700 font-semibold">Route: ${res.km} km</span> (${escapeHtml(res.source)})`;
        updateBookingSummary();
      } else {
        statusEl.innerHTML = `<span class="text-amber-700">${escapeHtml(res.message)}</span>`;
      }
    } catch (err) { statusEl.textContent = err.message; }
  });

  document.getElementById("rate-search-input").addEventListener("input", renderPublicRateTable);
  document.getElementById("contact-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    const btn = e.target.querySelector('button[type="submit"]');
    const origText = btn ? btn.textContent : "Send Inquiry";
    if (btn) { btn.disabled = true; btn.textContent = "Sending..."; }
    try {
      await api.sendEnquiry({
        name: document.getElementById("contact-name").value.trim(),
        phone: document.getElementById("contact-phone").value.trim(),
        message: document.getElementById("contact-msg").value.trim()
      });
      showToast("Thank you! Your enquiry has been sent to our team.", "success");
      e.target.reset();
    } catch (err) {
      showToast(err.message || "Could not send enquiry. Please call +91 9334915791.", "error");
    } finally {
      if (btn) { btn.disabled = false; btn.textContent = origText; }
    }
  });

  document.getElementById("print-receipt-btn").addEventListener("click", () => window.print());
  document.getElementById("close-receipt-btn").addEventListener("click", () => document.getElementById("receipt-modal").classList.add("hidden"));

  document.getElementById("fill-owner-btn").addEventListener("click", () => {
    document.getElementById("login-email").value = "owner@courierpro.in";
    document.getElementById("login-password").value = "owner123";
  });
  document.getElementById("fill-staff-btn").addEventListener("click", () => {
    document.getElementById("login-email").value = "staff@courierpro.in";
    document.getElementById("login-password").value = "staff123";
  });

  document.getElementById("admin-login-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    const errEl = document.getElementById("login-error");
    try {
      const { token, user } = await api.login(document.getElementById("login-email").value, document.getElementById("login-password").value);
      setAuthToken(token);
      currentAdminUser = user;
      currentAdminTab = "bookings";
      errEl.classList.add("hidden");
      await renderAdminView();
      showToast(`Signed in as ${user.name} (${user.role})`, "success");
    } catch (err) {
      errEl.textContent = err.message;
      errEl.classList.remove("hidden");
    }
  });

  document.getElementById("admin-logout-btn").addEventListener("click", () => {
    setAuthToken("");
    currentAdminUser = null;
    renderAdminView();
    showToast("Signed out of Admin area.", "info");
  });

  document.querySelectorAll(".admin-tab-btn").forEach((btn) => btn.addEventListener("click", () => switchAdminTab(btn.dataset.adminTab)));
  ["admin-search", "admin-filter-status", "admin-filter-payment"].forEach((id) => {
    document.getElementById(id).addEventListener("input", renderAdminBookings);
    document.getElementById(id).addEventListener("change", renderAdminBookings);
  });

  document.getElementById("export-csv-btn").addEventListener("click", () => {
    const headers = ["Booking ID", "Date", "Sender", "Phone", "Pickup Mode", "Pickup Km", "Pickup Charge", "Receiver", "Destination", "Sector", "Weight Kg", "Total", "Payment", "Payment Status", "Status"];
    const rows = state.bookings.map((b) => [b.id, b.createdAt, b.senderName, b.senderPhone, b.pickupMode, b.pickupDistanceKm, b.pickupCharge, b.receiverName, b.destAddress, b.sectorName, b.weightKg, b.totalAmount, b.paymentMethod, b.paymentStatus, b.status].map((v) => `"${String(v ?? "").replace(/"/g, '""')}"`).join(","));
    const blob = new Blob([[headers.join(","), ...rows].join("\n")], { type: "text/csv;charset=utf-8;" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "courierpro_bookings.csv";
    a.click();
  });

  document.getElementById("shop-settings-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    try {
      const updated = await api.updateConfig({
        settings: {
          shopName: document.getElementById("set-shop-name").value.trim(),
          shopAddress: document.getElementById("set-shop-address").value.trim(),
          shopLat: parseFloat(document.getElementById("set-shop-lat").value) || 26.163587,
          shopLng: parseFloat(document.getElementById("set-shop-lng").value) || 85.395516,
          shopPhone: document.getElementById("set-shop-phone").value.trim(),
          upiId: document.getElementById("set-upi-id").value.trim()
        }
      });
      state.settings = updated.settings;
      syncGlobalShopInfo();
      showToast("Shop & UPI details saved to backend.", "success");
    } catch (err) { showToast(err.message, "error"); }
  });

  document.getElementById("set-qr-upload").addEventListener("change", (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async () => {
      try {
        const updated = await api.updateConfig({ settings: { customQrDataUrl: reader.result } });
        state.settings = updated.settings;
        syncGlobalShopInfo();
        showToast("Custom UPI QR saved!", "success");
      } catch (err) { showToast(err.message, "error"); }
    };
    reader.readAsDataURL(file);
  });

  document.getElementById("reset-qr-btn").addEventListener("click", async () => {
    try {
      const updated = await api.updateConfig({ settings: { customQrDataUrl: "" } });
      state.settings = updated.settings;
      syncGlobalShopInfo();
      showToast("Restored default UPI QR.", "info");
    } catch (err) { showToast(err.message, "error"); }
  });

  document.getElementById("pricing-rules-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    const pct = parseFloat(document.getElementById("set-markup-pct").value);
    const perKm = parseFloat(document.getElementById("set-pickup-per-km").value);
    try {
      const updated = await api.updateConfig({
        settings: { pickupPerKm: isNaN(perKm) ? 20 : perKm },
        recalculateMarkup: isNaN(pct) ? 40 : pct
      });
      state.settings = updated.settings;
      state.rates = updated.rates;
      syncGlobalShopInfo();
      renderOwnerSettings();
      renderPublicRateTable();
      updateQuickEstimate();
      updateBookingSummary();
      showToast(`Applied +${state.settings.markupPct}% markup & ₹${state.settings.pickupPerKm}/km pickup.`, "success");
    } catch (err) { showToast(err.message, "error"); }
  });

  document.getElementById("reset-default-rates-btn").addEventListener("click", async () => {
    try {
      const updated = await api.updateConfig({ settings: { pickupPerKm: 20 }, recalculateMarkup: 40 });
      state.settings = updated.settings;
      state.rates = updated.rates;
      syncGlobalShopInfo();
      renderOwnerSettings();
      renderPublicRateTable();
      updateQuickEstimate();
      updateBookingSummary();
      showToast("Reset to Jetline +40% and ₹20/km.", "info");
    } catch (err) { showToast(err.message, "error"); }
  });

  document.getElementById("save-rate-matrix-btn").addEventListener("click", async () => {
    const cloned = JSON.parse(JSON.stringify(state.rates));
    document.querySelectorAll(".rate-cell-input").forEach((inp) => {
      const row = cloned.find((r) => r.sl === Number(inp.dataset.sl));
      if (row) row[inp.dataset.field] = inp.value === "" ? null : parseFloat(inp.value);
    });
    try {
      const updated = await api.updateConfig({ rates: cloned });
      state.rates = updated.rates;
      renderPublicRateTable();
      updateQuickEstimate();
      updateBookingSummary();
      showToast("Custom backend rate table saved!", "success");
    } catch (err) { showToast(err.message, "error"); }
  });

  document.getElementById("add-staff-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    try {
      const { account } = await api.addStaff({
        name: document.getElementById("staff-name").value.trim(),
        email: document.getElementById("staff-email").value.trim(),
        password: document.getElementById("staff-password").value
      });
      state.accounts.push(account);
      renderStaffList();
      e.target.reset();
      showToast(`Created staff account for ${account.name}.`, "success");
    } catch (err) { showToast(err.message, "error"); }
  });

  const checkDirectAdminRoute = () => {
    if (window.location.hash === "#admin" || window.location.pathname === "/admin") {
      switchView("admin");
    }
  };
  checkDirectAdminRoute();
  window.addEventListener("hashchange", checkDirectAdminRoute);

  if (window.lucide && typeof window.lucide.createIcons === "function") {
    window.lucide.createIcons();
  }
}

window.addEventListener("DOMContentLoaded", init);
