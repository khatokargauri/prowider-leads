// src/app/api/webhook/route.ts
import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { eventId, type, providerId } = body;

    // 1. Basic validation
    if (!eventId || type !== 'quota-reset') {
      return NextResponse.json({ error: 'Invalid payload configuration' }, { status: 400 });
    }

    // 2. Idempotency Check: Look up eventId inside WebhookEvent table
    const existingEvent = await prisma.webhookEvent.findUnique({
      where: { eventId },
    });

    if (existingEvent) {
      // Event already processed! Return 200 immediately and skip execution
      return NextResponse.json({ status: 'already processed' }, { status: 200 });
    }

    // 3. Atomically record the webhook event and execute the data update
    await prisma.$transaction(async (tx) => {
      // Record eventId to guarantee future duplicates are rejected
      await tx.webhookEvent.create({
  data: {
    eventId: String(eventId),
    type: String(type), // This satisfies the 'type' field requirement in your schema!
  },
});

      if (providerId) {
        // Reset specific provider's usedQuota to 0
        await tx.provider.update({
          where: { id: Number(providerId) },
          data: { usedQuota: 0 },
        });
      } else {
        // Reset ALL providers' usedQuota to 0
        await tx.provider.updateMany({
          data: { usedQuota: 0 },
        });
      }
    });

    return NextResponse.json({ status: 'success' }, { status: 200 });
  } catch (error) {
    console.error('Webhook handling execution failure:', error);
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}