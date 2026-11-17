# Morning checklist — L.Y.F.E deployment

This build is prepared for Render, not Vercel. Do these steps in order; do not publish personal data until the security review and database permissions are complete.

1. In Render, create a Blueprint from the private `the-factory` GitHub repository and inspect both proposed services and their current prices before confirming creation.
2. Add the runtime secrets to Render's shared environment group using the variable names listed in `render.yaml`. Generate a long admin password hash locally; never paste the plaintext password or any secret into chat, Git, or logs.
3. Set the Supabase transaction-pooler URI as `DATABASE_URL`; set `DIRECT_URL` for manually run migration scripts only. Ensure the URI belongs to the Lifesium project.
4. Set `NEXT_PUBLIC_GOOGLE_MAPS_API_KEY` and `NEXT_PUBLIC_VAPID_PUBLIC_KEY` before the first build. Configure Google Maps API/referrer restrictions and the other VAPID values as described in `DEPLOY.md`.
5. After the web service has its Render URL, set `NEXTAUTH_URL` and the worker's `FACTORY_URL` to that HTTPS origin, then redeploy.
6. Run `npm run smoke -- https://<render-host>` and finish the real-iPhone checks in `review/iphone-checklist.md`.

Not configured in this environment: Render account access, production environment variables, OAuth providers and device permissions. The app must show clean disconnected states for optional integrations.
