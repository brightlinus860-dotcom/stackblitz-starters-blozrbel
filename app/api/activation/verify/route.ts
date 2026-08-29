import { NextRequest, NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { generateReference } from '@/lib/utils';

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { reference } = body;

    if (!reference) {
      return NextResponse.json({ error: 'Missing transaction reference' }, { status: 400 });
    }

    const secretKey = process.env.FLUTTERWAVE_SECRET_KEY;
    if (!secretKey) {
      return NextResponse.json({ error: 'Payment configuration missing' }, { status: 500 });
    }

    // Verify with Flutterwave server-side
    const verifyUrl = `https://api.flutterwave.com/v3/transactions/verify_by_reference?tx_ref=${reference}`;
    const flwResponse = await fetch(verifyUrl, {
      headers: { 'Authorization': `Bearer ${secretKey}` },
    });
    const flwData = await flwResponse.json();

    if (!flwData.status || flwData.data?.status !== 'successful') {
      return NextResponse.json({ error: 'Payment not verified', status: 'failed' }, { status: 400 });
    }

    const verifiedAmount = flwData.data?.amount;
    const flwRef = flwData.data?.id?.toString();
    const expectedAmount = 50000; // ₦500 in kobo

    if (verifiedAmount * 100 !== expectedAmount) {
      return NextResponse.json({ error: 'Amount mismatch' }, { status: 400 });
    }

    const adminClient = createAdminClient();

    // Find the activation payment record
    const { data: activation } = await adminClient
      .from('activation_payments')
      .select('*')
      .eq('internal_reference', reference)
      .maybeSingle();

    if (!activation) {
      return NextResponse.json({ error: 'Activation record not found' }, { status: 404 });
    }

    if (activation.status === 'completed') {
      return NextResponse.json({ status: 'already_activated' });
    }

    // Update activation payment status
    await adminClient
      .from('activation_payments')
      .update({ status: 'completed', flutterwave_reference: flwRef })
      .eq('id', activation.id);

    // Mark profile as activated
    await adminClient
      .from('profiles')
      .update({ is_activated: true })
      .eq('id', activation.user_id);

    // Record transaction
    await adminClient.from('transactions').insert({
      user_id: activation.user_id,
      type: 'activation',
      direction: 'debit',
      amount: expectedAmount,
      status: 'completed',
      reference: generateReference('TXN'),
      description: 'Account activation fee ₦500',
      metadata: { activation_id: activation.id, flutterwave_ref: flwRef },
    });

    // Create notification
    await adminClient.from('notifications').insert({
      user_id: activation.user_id,
      title: 'Account Activated',
      body: 'Your Gold Pay account is now activated. You can start earning!',
      type: 'activation',
    });

    return NextResponse.json({ status: 'completed' });
  } catch {
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
