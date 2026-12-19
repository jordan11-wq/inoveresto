# Inov Resto — SaaS Multi-Restaurants de Commande par QR Code (Côte d'Ivoire)

Application SaaS full-stack **Next.js 14 (App Router) + Supabase (PostgreSQL, Auth, Realtime, RLS) + Tailwind CSS** conçue pour les restaurants, maquis, terrasses, fast-foods et hôtels en Côte d'Ivoire (montants en **FCFA**, interface en **français**, **mobile-first** optimisé pour smartphones d'entrée de gamme et connexion 3G).

## Démarrage rapide (Mode Démo Interactif Live)

```bash
npm install
npm run dev
```

Ouvrez `http://localhost:3000` :
- `/` : Landing Page SaaS Inov Resto
- `/demo` : Portail interactif permettant d'ouvrir simultanément les 5 rôles dans plusieurs onglets (synchronisés en temps réel via `BroadcastChannel`) :
  - **Consommateur QR** (`/r/chez-baobab/t/table-1-baobab`)
  - **Serveur** (`/serveur`)
  - **Cuisine KDS** (`/cuisine`)
  - **Caisse** (`/caisse`)
  - **Gérant / Propriétaire** (`/gerant`)

## Passage en Production avec Supabase

1. Créez un projet Supabase et exécutez dans l'ordre les migrations du dossier `supabase/migrations/` :
   - `0001_core_multitenant.sql`
   - `0002_orders_payments.sql`
   - `0003_stock_inventory.sql`
   - `0004_rls_policies.sql`
   - `0005_triggers_rpcs.sql`
   - `0006_realtime_pub.sql`
2. Copiez `.env.example` vers `.env.local` et renseignez :
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - `SUPABASE_SERVICE_ROLE_KEY`
   - `NEXT_PUBLIC_APP_URL`
3. Vérifiez l'isolation multi-restaurants réelle avec 2 faux restaurants (*Maquis Chez Tantie Awa* vs *Le Grill du Plateau*) :
   ```bash
   npm test
   npm run test:rls
   ```

## Déploiement sur Vercel

1. Connectez le dépôt sur Vercel (Framework Preset : **Next.js**).
2. Ajoutez les variables d'environnement de `.env.example` dans **Project Settings → Environment Variables**.
3. Déployez : `next build` génère automatiquement les routes statiques, dynamiques, API sécurisées et le middleware de protection par rôle.
