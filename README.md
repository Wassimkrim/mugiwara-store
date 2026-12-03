# MUGIWARA STORE

E-commerce storefront and Arabic RTL admin dashboard for **MUGIWARA STORE** (printed mugs, magic mugs, posters/frames, infinite puzzle hexagonal frames, and custom orders across all 58 Algerian wilayas with **ZR EXPRESS** Cash on Delivery).

---

## 1. Fonts Setup

The app uses two global CSS variables in `src/index.css`:
- `--font-latin`: `Barlow` ExtraBold (`800`), loaded from Google Fonts.
- `--font-arabic`: `Abdo Logo` Regular (`400`), with fallback `"Abdo Logo", "Cairo", sans-serif`.

Place your `AbdoLogo-Regular.ttf` file at:
```
public/fonts/AbdoLogo-Regular.ttf
```
You can also upload/replace both fonts directly inside **Admin Panel (`/admin`) > الإعدادات العامة**.

---

## 2. Create Supabase Project & Environment Variables

1. Create a new project on [Supabase](https://supabase.com).
2. Copy `.env.example` to `.env` and fill in your project keys (public anon key only — never put `service_role` in frontend env):
   ```env
   VITE_SUPABASE_URL="https://YOUR_PROJECT_ID.supabase.co"
   VITE_SUPABASE_ANON_KEY="YOUR_SUPABASE_ANON_KEY"
   ```

---

## 3. Database Schema & `create_order` RPC

Run your Supabase SQL script to create:
- Tables: `settings`, `categories`, `sub_filters`, `product_types`, `sections`, `hero_slides`, `products`, `delivery_rates`, `orders`, `admin_users`.
- Postgres RPC function `create_order(p jsonb)` which validates `customer_name`, Algerian `phone` (`05`/`06`/`07` + 8 digits), `wilaya_code`, `products`, rate-limits per phone, computes server-side prices + delivery fee, and returns `MGW-XXXXXX`.
- Row-Level Security (RLS):
  - Public `anon` read on catalog/settings/delivery tables.
  - No direct `INSERT` on `orders` from `anon` (orders go through `create_order(p)`).
  - Full read/write for authenticated users present in `admin_users`.
- Enable **Supabase Realtime** on `settings`, `categories`, `sub_filters`, `product_types`, `sections`, `hero_slides`, `products`, and `delivery_rates`.

---

## 4. Create Storage Buckets

In **Supabase Dashboard > Storage**, create two buckets:
1. **`site-images`** — **Public** bucket (for products, categories, sections, hero slides, logo, favicon, backgrounds, and custom fonts).
2. **`custom-designs`** — **Private** bucket (for customer uploads on `/custom-order`; admins view/download them via signed URLs).

Add Storage RLS policies allowing:
- `anon` upload (`INSERT`) to `custom-designs` (images only, max 5 MB).
- Authenticated admins (`auth.uid() IN (SELECT user_id FROM admin_users)`) full access to both buckets.

---

## 5. Create Your First Admin User

1. Go to **Supabase Dashboard > Authentication > Users** and create an email/password user.
2. Copy the user's UUID and insert it into `admin_users`:
   ```sql
   INSERT INTO admin_users (user_id) VALUES ('YOUR-AUTH-USER-UUID');
   ```
3. Visit `/admin`, log in, go to **الإعدادات العامة**, and click **"تحميل بيانات تجريبية"** to populate ~30 demo products, 6 categories, anime sub-filters, product types, sections, hero slides, and all 58 wilayas delivery rates.

---

## 6. ZR EXPRESS Integration

`src/services/zrExpress.ts` includes the `createZrExpressShipment(order)` placeholder. When ready to automate dispatch, deploy a **Supabase Edge Function** that holds your ZR EXPRESS API token/key in Supabase Secrets and invoke it from `createZrExpressShipment`.

---

## 7. Build & Deploy

```bash
npm install
npm run build
```
Deploy the generated `dist/` folder to Vercel, Netlify, or Cloudflare Pages with `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` configured in your hosting environment variables (and SPA fallback routing to `index.html`).
