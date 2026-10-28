# Instagram DM automation setup

The Automation UI is available at `/automation`. Incoming webhooks are stored idempotently and processed by the Factory scheduler. Outbound delivery is simulator-only unless `META_DM_LIVE=true` is deliberately set after testing and approval.

## Local-only secrets

Set these in the ignored `.env.local`; never commit or paste the secret values into source files:

```dotenv
FACTORY_AUTH_USER=your-login
FACTORY_AUTH_PASSWORD=use-a-long-unique-password
FACTORY_AUTH_SECRET=use-at-least-32-random-characters
CRON_SECRET=use-a-separate-random-secret
META_APP_ID=your-meta-app-id
META_APP_SECRET=your-meta-app-secret
META_WEBHOOK_VERIFY_TOKEN=your-own-random-verification-token
META_IG_REDIRECT_URI=https://your-approved-host/api/integrations/instagram/callback
# Keep disabled through app review, webhook verification, simulator testing, and consent review.
META_DM_LIVE=false
```

Restart the app and scheduler after changing environment values. Until the three `FACTORY_AUTH_*` values exist, the workspace fails closed and `/login` displays setup instructions.

## Meta setup checklist

1. Use a Meta app with the Instagram API with Instagram Login / Business Login configured for the account type and permissions applicable to the account.
2. Register the exact redirect URI above and request only the required scopes: basic account, insights, manage comments, and manage messages. Complete Meta App Review and business verification when required.
3. Expose `/api/webhooks/instagram` over HTTPS. Subscribe to the message and comment fields required by the automations, and configure the verify token and app secret. The server checks both subscription verification and `X-Hub-Signature-256`.
4. Run the Factory scheduler (`node scripts/scheduler.js`) with `CRON_SECRET`; it processes inbound events, the delivery queue, and token refresh.
5. Exercise the local flow simulator. It never calls an AI provider or Meta. Verify a second test account, messaging windows, comment private replies, opt-out, human takeover, and idempotent webhook retries before considering live mode.
6. Keep `META_DM_LIVE=false` unless the owner intentionally enables sending after confirming app review, consent, rate limits, and the exact external behavior. No live send was performed during implementation.

## Delivery and compliance behavior

- Instagram direct messages are blocked outside the 24-hour messaging window. Comment private replies use the originating comment time and are blocked after seven days.
- Opted-out contacts and automation-held contacts are excluded. Human takeover blocks automation; a human reply can still be queued.
- The delivery queue limits throughput to 180 successful messages per rolling hour and retries temporary failures up to three times.
- When `META_DM_LIVE` is not `true`, queue entries become `simulated`; that status means no message left the app.
- Meta approval, OAuth connection, webhook subscriptions, tunneling, and a second-account test require owner access and cannot be truthfully completed in this workspace.

## Other channels

Telegram, WhatsApp, TikTok, Stripe, and email are displayed as disconnected until provider-specific OAuth/webhook and permission flows are implemented and verified. A token being present alone is not proof that a channel works. TikTok DM support may require partner-level access; no unsupported send is attempted.
