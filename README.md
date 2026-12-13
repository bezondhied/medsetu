# MedSetu: website and app (draft)

**Connecting Healthcare Through Technology**
Powered by Bezond Hied · In technology partnership with Horizon

MedSetu is a bilingual (Hindi and English) online pharmacy for Prayagraj and nearby districts of Uttar Pradesh. One codebase works as:

- a **website** in any browser, and
- an **installable phone app** (Progressive Web App) on Android and iPhone: "Install app" on Android, or "Add to Home Screen" on iPhone.

There is no build step: plain HTML, CSS and JavaScript, so Horizon's developers can open any file and change it.

## Live addresses (GitHub Pages)

- Company website: https://takshila-source1.github.io/medsetu/
- Customer app and staff admin: https://takshila-source1.github.io/medsetu/app/ (admin at `app/#admin`)

Repository layout: the company website is `index.html` and `assets/` at the root; the app lives in `app/` (paths below are inside `app/`); the database scripts are in `supabase/`.

## What it does

**Customers (Hindi or English, switch at the top):**
- Browse and search medicines by brand or salt, category filters, sorting
- Cart with coupons (`SETU20`, `HEALTH10`), ₹49 delivery below ₹499
- Prescription photo upload; orders with Rx medicines can't be placed without one
- Lab tests with home sample collection, doctor consults with day and time slot
- Mobile login (OTP simulated in this draft), checkout (cash or UPI on delivery)
- Delivery only to served pin codes (Prayagraj, Kaushambi, Fatehpur, Varanasi, Jaunpur, Pratapgarh, Mirzapur)
- "My orders" with live status tracking
- "Join as partner" sign-up for chemists and doctors

**Staff back office (`#admin`):**
- Dashboard: orders in last 24 hours, open order value, prescriptions waiting, active chemists, 7-day and city charts
- Orders: change status (Placed → Verified → Packed → Out for delivery → Delivered, or Cancelled; stock returns on cancel)
- Rx verification: pharmacist sees the prescription photo and approves or rejects
- Inventory: edit price (capped at MRP) and stock
- Partner chemists: add, activate, record wholesale supply; shows the 4% distribution margin
- Partner requests: approve chemists and doctors who signed up
- Lab and consult bookings

Roles: `admin` (everything), `pharmacist` (prescriptions, order status), `ops` (orders, inventory), `distribution` (chemists, partner requests).

## Folder structure

```
index.html              App shell
css/app.css             Styles (navy and teal brand)
js/config.js            Supabase URL and key go here
js/i18n.js              English and Hindi text
js/api.js               Data layer: live Supabase or offline demo
js/app.js               Customer storefront
js/admin.js             Staff back office
js/demo-data.js         Demo catalogue (generated)
manifest.webmanifest    PWA install settings
sw.js                   Offline cache for the app shell
assets/                 Logos and app icons
supabase/schema.sql     Tables, security rules and server functions
supabase/seed.sql       Catalogue, service areas, sample chemists, first staff logins
tools/build_data.py     Regenerates seed.sql and demo-data.js from one list
```

## Run it locally

```bash
npx serve .            # or: python3 -m http.server 8080
```

Open the address shown. `js/config.js` points at the live MedSetu Supabase project (Mumbai). If it is blank or the backend can't be reached, the app runs in **demo mode**: everything works, and data is saved only in that browser.

Demo-mode staff logins (offline demo only): `admin@medsetu.in` / `MedSetu@2026` and `pharmacist@medsetu.in` / `Pharma@2026`. The live database uses different passwords, shared separately.

## Connect the real backend (Supabase)

1. Create a Supabase project (Mumbai region, `ap-south-1`).
2. In **SQL Editor**, run `supabase/schema.sql`, then `supabase/seed.sql`.
3. In **Project Settings → API**, copy the project URL and the publishable (anon) key into `js/config.js`.
4. Change the staff passwords straight away:
   ```sql
   update staff set password_hash = extensions.crypt('NEW-STRONG-PASSWORD', extensions.gen_salt('bf')) where email = 'admin@medsetu.in';
   ```
5. Add staff:
   ```sql
   insert into staff (name, email, role, password_hash)
   values ('Name', 'name@medsetu.in', 'pharmacist', extensions.crypt('PASSWORD', extensions.gen_salt('bf')));
   ```

Security model: customers can only **read** the catalogue. Every write (orders, partner sign-ups, staff actions) goes through server functions that re-check prices, stock, coupons, pin codes and prescriptions, so the browser can't change what an order costs. Staff functions need a valid staff session token and the right role.

## Deploy the website

Any static host works: GitHub Pages, Netlify, Vercel or Cloudflare Pages. Upload the folder as-is; HTTPS is needed for the install-as-app feature.

**Android Play Store (optional):** wrap the PWA with Google's Bubblewrap (Trusted Web Activity) to publish the same app in the Play Store without rewriting it.

## Before public launch (to-do)

| Area | Draft today | Needed for launch |
|---|---|---|
| Login | OTP simulated | SMS OTP through a provider such as MSG91 or Twilio (Supabase Auth phone login) |
| Payments | Cash or UPI on delivery | Razorpay or another gateway for online UPI and cards |
| Prescriptions | Compressed photo stored in the order | Supabase Storage private bucket, with retention rules |
| Staff login | Email and password checked in the database | Supabase Auth with roles, two-factor for admin |
| Order history | Looked up by mobile number | Tie to verified login so only the owner sees orders |
| Compliance | Rx check flow built in | Bezond Hied licence numbers and pharmacist registration on invoices; DPDP Act privacy notice and consent; grievance officer details |
| Notifications | None | WhatsApp and SMS order updates |

Catalogue items, prices and doctors in the seed data are samples for the draft.

---

# MedSetu: वेबसाइट और ऐप (ड्राफ़्ट)

MedSetu प्रयागराज और आस-पास के ज़िलों के लिए हिंदी और अंग्रेज़ी में चलने वाली ऑनलाइन फ़ार्मेसी है। एक ही कोड वेबसाइट भी है और फ़ोन पर इंस्टॉल होने वाला ऐप भी।

- **ग्राहक:** दवा खोजें, पर्चा अपलोड करें, लैब टेस्ट और डॉक्टर परामर्श बुक करें, ऑर्डर ट्रैक करें, केमिस्ट या डॉक्टर के रूप में जुड़ें।
- **स्टाफ़ (`#admin`):** डैशबोर्ड, ऑर्डर, पर्चे की जाँच, इन्वेंटरी, पार्टनर केमिस्ट और पार्टनर अनुरोध।
- **चलाने के लिए:** `npx serve .` चलाएँ। `js/config.js` खाली होने पर ऐप डेमो मोड में चलता है।
- **असली बैकएंड:** Supabase में `supabase/schema.sql` और फिर `supabase/seed.sql` चलाएँ, और URL व key `js/config.js` में डालें।
- **लॉन्च से पहले:** SMS OTP, ऑनलाइन भुगतान, पर्चों के लिए सुरक्षित स्टोरेज, और लाइसेंस व डेटा-सुरक्षा से जुड़ी जानकारी जोड़ें।
