import { NextRequest, NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { generateReference } from '@/lib/utils';

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { reference, advertisementId } = body;

    if (!reference || !advertisementId) {
      return NextResponse.json({ error: 'Missing reference or advertisement ID' }, { status: 400 });
    }

    const secretKey = process.env.FLUTTERWAVE_SECRET_KEY;
    if (!secretKey) {
      return NextResponse.json({ error: 'Payment configuration missing' }, { status: 500 });
    }

    // Verify with Flutterwave
    const verifyUrl = `https://api.flutterwave.com/v3/transactions/verify_by_reference?tx_ref=${reference}`;
    const flwResponse = await fetch(verifyUrl, {
      headers: { 'Authorization': `Bearer ${secretKey}` },
    });
    const flwData = await flwResponse.json();

    if (!flwData.status || flwData.data?.status !== 'successful') {
      return NextResponse.json({ error: 'Payment not verified', status: 'failed' }, { status: 400 });
    }

    const adminClient = createAdminClient();

    const { data: ad } = await adminClient
      .from('advertisements')
      .select('*')
      .eq('id', advertisementId)
      .maybeSingle();

    if (!ad) {
      return NextResponse.json({ error: 'Advertisement not found' }, { status: 404 });
    }

    if (ad.payment_verified) {
      return NextResponse.json({ status: 'already_verified' });
    }

    const verifiedAmount = flwData.data?.amount;
    if (verifiedAmount * 100 !== ad.budget) {
      return NextResponse.json({ error: 'Amount mismatch' }, { status: 400 });
    }

    // Update advertisement
    await adminClient
      .from('advertisements')
      .update({
        payment_verified: true,
        payment_reference: reference,
        status: 'pending_review',
      })
      .eq('id', advertisementId);

    // Record transaction
    await adminClient.from('transactions').insert({
      user_id: ad.advertiser_id,
      type: 'ad_campaign_payment',
      direction: 'debit',
      amount: ad.budget,
      status: 'completed',
      reference: generateReference('TXN'),
      description: `Ad campaign payment for "${ad.title}"`,
      metadata: { advertisement_id: advertisementId, flutterwave_ref: reference },
    });

    // Create notification
    await adminClient.from('notifications').insert({
      user_id: ad.advertiser_id,
      title: 'Campaign Payment Verified',
      body: `Your campaign "${ad.title}" payment has been verified and is pending admin review.`,
      type: 'ad_approval',
    });

    return NextResponse.json({ status: 'verified' });
  } catch {
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
