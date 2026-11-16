import { NextResponse } from "next/server";
import { getPrisma } from "../../../../lib/prisma";
export const dynamic = "force-dynamic";
export async function GET() {
  const prisma = getPrisma(); const setting = await prisma.setting.findUnique({ where: { key: "instagram_token" } }); const token = setting?.value as any;
  const [receivedEvents, pending, connected] = await Promise.all([
    prisma.webhookEvent.count({ where: { source: "instagram", status: "received" } }),
    prisma.outboundQueue.count({ where: { status: "pending" } }),
    Promise.resolve(Boolean(token?.accessToken && token?.igUserId && new Date(token.expiresAt || 0).getTime() > Date.now())),
  ]);
  return NextResponse.json({ instagramConnected: connected, liveDelivery: process.env.META_DM_LIVE === "true", webhookReady: Boolean(process.env.META_WEBHOOK_VERIFY_TOKEN && process.env.META_APP_SECRET), receivedEvents, pendingOutbound: pending, channels: { telegram: Boolean(process.env.TELEGRAM_BOT_TOKEN), whatsapp: Boolean(process.env.WHATSAPP_ACCESS_TOKEN), tiktok: Boolean(process.env.TIKTOK_ACCESS_TOKEN), stripe: Boolean(process.env.STRIPE_SECRET_KEY), email: Boolean(process.env.RESEND_API_KEY || process.env.SENDGRID_API_KEY) } });
}
