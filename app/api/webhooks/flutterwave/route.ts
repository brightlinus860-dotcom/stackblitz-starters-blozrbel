import { NextRequest, NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { generateReference } from '@/lib/utils';

export async function POST(request: NextRequest) {
  try {
    const secret = process.env.FLUTTERWAVE_WEBHOOK_SECRET;
    if (!secret) {
      return NextResponse.json({ error: 'Webhook not configured' }, { status: 500 });
    }

    // Verify Flutterwave webhook signature
    const signature = request.headers.get('verif-hash');
    if (!signature || signature !== secret) {
      return NextResponse.json({ error: 'Invalid signature' }, { status: 401 });
    }

    const body = await request.json();
    const eventType = body?.event;
    const txRef = body?.data?.tx_ref || body?.data?.reference || '';
    const flwRef = body?.data?.id?.toString() || '';
    const amount = body?.data?.amount;
    const status = body?.data?.status;

    if (!txRef) {
      return NextResponse.json({ error: 'Missing transaction reference' }, { status: 400 });
    }

    const adminClient = createAdminClient();

    // Check if this webhook event was already processed (idempotency)
    const { data: existing } = await adminClient
      .from('webhook_events')
      .select('*')
      .eq('reference', txRef)
      .maybeSingle();

    if (existing?.processed) {
      return NextResponse.json({ status: 'already_processed' });
    }

    // Record the webhook event
    if (!existing) {
      await adminClient.from('webhook_events').insert({
        provider: 'flutterwave',
        event_type: eventType,
        reference: txRef,
        payload: body,
        processed: false,
      });
    }

    // Process based on event type
    if (status === 'successful') {
      // Try to find as deposit
      const { data: deposit } = await adminClient
        .from('deposits')
        .select('*')
        .eq('internal_reference', txRef)
        .maybeSingle();

      if (deposit && deposit.status !== 'completed') {
        if (amount * 100 === deposit.amount) {
          await adminClient.from('deposits').update({ status: 'completed', flutterwave_reference: flwRef }).eq('id', deposit.id);

          const { data: wallet } = await adminClient.from('wallets').select('*').eq('user_id', deposit.user_id).maybeSingle();
          if (wallet) {
            await adminClient.from('wallets').update({ available_balance: wallet.available_balance + deposit.amount }).eq('id', wallet.id);
          }

          await adminClient.from('transactions').insert({
            user_id: deposit.user_id, type: 'deposit', direction: 'credit', amount: deposit.amount, status: 'completed',
            reference: generateReference('TXN'), description: `Deposit of ₦${(deposit.amount / 100).toLocaleString()}`,
            metadata: { deposit_id: deposit.id, flutterwave_ref: flwRef },
          });

          await adminClient.from('notifications').insert({
            user_id: deposit.user_id, title: 'Deposit Successful',
            body: `Your deposit of ₦${(deposit.amount / 100).toLocaleString()} has been credited.`, type: 'deposit',
          });
        }
      }

      // Try to find as activation payment
      const { data: activation } = await adminClient
        .from('activation_payments')
        .select('*')
        .eq('internal_reference', txRef)
        .maybeSingle();

      if (activation && activation.status !== 'completed') {
        if (amount * 100 === activation.amount) {
          await adminClient.from('activation_payments').update({ status: 'completed', flutterwave_reference: flwRef }).eq('id', activation.id);
          await adminClient.from('profiles').update({ is_activated: true }).eq('id', activation.user_id);

          await adminClient.from('transactions').insert({
            user_id: activation.user_id, type: 'activation', direction: 'debit', amount: activation.amount, status: 'completed',
            reference: generateReference('TXN'), description: 'Account activation fee ₦500',
            metadata: { activation_id: activation.id },
          });

          await adminClient.from('notifications').insert({
            user_id: activation.user_id, title: 'Account Activated',
            body: 'Your Gold Pay account is now activated.', type: 'activation',
          });
        }
      }

      // Try to find as ad campaign payment
      const { data: ad } = await adminClient
        .from('advertisements')
        .select('*')
        .eq('payment_reference', txRef)
        .maybeSingle();

      if (ad && !ad.payment_verified) {
        if (amount * 100 === ad.budget) {
          await adminClient.from('advertisements').update({ payment_verified: true, status: 'pending_review' }).eq('id', ad.id);

          await adminClient.from('transactions').insert({
            user_id: ad.advertiser_id, type: 'ad_campaign_payment', direction: 'debit', amount: ad.budget, status: 'completed',
            reference: generateReference('TXN'), description: `Ad campaign payment for "${ad.title}"`,
            metadata: { advertisement_id: ad.id },
          });
        }
      }
    }

    // Mark webhook as processed
    await adminClient.from('webhook_events')
      .update({ processed: true, processed_at: new Date().toISOString() })
      .eq('reference', txRef);

    return NextResponse.json({ status: 'success' });
  } catch {
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
