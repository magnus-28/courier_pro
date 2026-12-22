# CourierPro — Courier Booking & Management System (Vercel + Telegram Bot)

Full-stack courier booking website for **Uma Nagar, Muzaffarpur, Bihar 842004** (`597W+C6J, Uma Nagar, Rasulpur Saidpur Bazid, Rasulpur Saiyad Salem, Bihar 842004`), ready to upload to GitHub and deploy on **Vercel** with instant booking alerts to **`@Courier_pro_details_bot`** on Telegram.

## Setup Telegram Bot Alerts (`@Courier_pro_details_bot`) on Vercel
> **Security Note:** Never paste your BotFather token into public GitHub files—always store it in Vercel Environment Variables.

1. Open Telegram, go to `https://t.me/Courier_pro_details_bot`, and tap **Start** (send `/start` so the bot is allowed to message you).
2. Push this `courierpro-vercel` folder to GitHub and import it into [vercel.com/new](https://vercel.com/new) (Framework Preset: **Other**).
3. In Vercel **Project Settings → Environment Variables**, add:
   - `TELEGRAM_BOT_TOKEN` = your BotFather token for `@Courier_pro_details_bot`
   - `AUTH_SECRET` = any long random string
   - *(Optional)* `RESEND_API_KEY` to also email confirmation messages to customers who enter an email address.
   - *(Optional)* Connect **Upstash Redis** in Vercel Storage for permanent cloud database persistence.
4. Deploy! Then visit `https://<your-vercel-domain>/api/telegram-setup` once to see your `TELEGRAM_CHAT_ID`, add `TELEGRAM_CHAT_ID` to Vercel Environment Variables, and redeploy (even before setting `TELEGRAM_CHAT_ID`, `api/book.js` automatically looks up your latest `/start` chat ID).
5. Private Admin Login: visit `https://<your-vercel-domain>/admin` (hidden from public navigation).
