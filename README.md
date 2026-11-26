# ReVParts

ReVParts is a vehicle recovery workspace and marketplace for reusable automotive components. The demo includes 8 vehicles, 40 parts, 10 categories, 5 staff accounts and 3 historical orders. Demo prices, inspections, fitment records and estimated diversion are illustrative. Product photographs in the seed catalog are generated illustrations.

## Run locally

Requires Node.js 22 or newer and npm.

```sh
npm ci
npm run dev
npm run build
npm run preview
```

Open the terminal's local URL. The marketplace starts at `/` and staff sign-in is at `/admin/login`. With the Supabase variables blank, data is stored in the current browser. Retain the same host and port to keep the same demo inventory. Demo accounts share the password `demo1234`.

| Email | Role |
| --- | --- |
| admin@revparts.demo | Super Admin |
| inventory@revparts.demo | Inventory Manager |
| inspector@revparts.demo | Inspector |
| processing@revparts.demo | Processing Staff |
| sales@revparts.demo | Sales Manager |
| customer@revparts.demo | Customer |

The sign-in screens also have one-click demo access. To switch roles, sign out from the sidebar or customer profile, then choose the next account. New local demo customer accounts also use the shared demo password.

## Walk through a recovery

1. Run the staff demo and open **Parts inventory**. Filter on **Awaiting inspection**.
2. Open the Roof rack record, **PT-4119**. Record a performed functional test with a passing result, safety clearance and legal review for this fictional record.
3. Open **Recovery**. Review direct reuse, material recovery and advanced processing. Advance to the final comparison and accept the viable recommendation or document a gated override.
4. Start processing, then submit the draft. Refurbished and transformed parts require a passing post-processing retest before submission.
5. Open **Listing**, approve it and open **QR labels** to preview, copy, download or print the label.
6. Open the scan URL in the same browser, add the part to the cart, then sign in as the demo customer to place a simulated order.
7. Reload the scan page and verify availability. For a one-unit component, it will show **Sold**. Staff can track the order under **Orders**.

## Supabase setup

1. Create a Supabase project and apply `supabase/migrations/202611260001_revparts.sql`. For a CLI-managed project, initialize local CLI configuration if needed, sign in, link the project and run `supabase db push --remote`. Use the migration workflow supported by your installed CLI version. [Supabase migration guide](https://supabase.com/docs/guides/deployment/database-migrations)
2. Create a confirmed account under Authentication → Users. Bootstrap its role in the SQL Editor, substituting the Auth account email.

   ```sql
   insert into public.revparts_staff (id, name, email, role)
   select id, 'Workspace owner', lower(email), 'Super Admin'
   from auth.users
   where lower(email) = lower('owner@example.com');
   ```

3. Copy `.env.example` to `.env.local`. Set `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` to the project's URL and publishable key. Set `VITE_PUBLIC_BASE_URL` to the canonical customer origin for shared QR links. Vite exposes these values to browsers. Keep the Supabase secret and service role keys on the server. [Supabase API key guide](https://supabase.com/docs/guides/getting-started/migrating-to-new-api-keys)
4. Restart Vite. The hosted workspace starts empty. Create other accounts in Supabase Auth before assigning roles in **Staff & roles**. Configure Auth redirect URLs for your local and customer-facing origins if using customer email confirmation.
5. When deploying the Vite build, configure the host to rewrite application URLs to `index.html` so direct product and scan links work.

Supabase mode applies staff checks in PostgreSQL functions and uses RLS on the underlying tables and storage objects. Customer and QR responses use an allowlist of public fields. Both photo buckets are private. Part photos for approved public listings are available through short-lived signed URLs. Checkout locks the affected stock rows, snapshots item prices and clears the cart in the same transaction. Payment collection and carrier tracking integrations are outside this version.

## Project structure

| Path | Purpose |
| --- | --- |
| `src/main.tsx` | App entry point and portal routes |
| `src/admin.tsx` | Staff navigation, operational dashboard and analytics |
| `src/records.tsx` | Vehicle and inventory screens and forms |
| `src/workflow.tsx` | Inspections, recovery, processing, pricing and approval |
| `src/operations.tsx` | QR labels, fulfillment, staff, settings and audit |
| `src/customer.tsx` | Marketplace, product pages, cart, checkout, orders and profiles |
| `src/domain.ts`, `src/store.tsx`, `src/seed.ts` | Domain rules, storage adapters and demo fixtures |
| `src/ui.tsx`, `src/media.tsx`, `src/components/ui/` | Shared UI and image components |
| `supabase/migrations/` | Database schema, access rules, checkout and storage policies |

Recovery efficiency measures non-disposal decisions as a share of assessed components. Waste avoided is a separate estimated weight based on component weight, material yield or proposed output weight. Currency settings change the display denomination without converting stored numbers.
