import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { generateReference } from '@/lib/utils';

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { reference, status } = body;

    if (!reference) {
      return NextResponse.json({ error: 'Missing transaction reference' }, { status: 400 });
    }

    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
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

    const adminClient = createAdminClient();

    // Find the deposit record
    const { data: deposit } = await adminClient
      .from('deposits')
      .select('*')
      .eq('internal_reference', reference)
      .eq('user_id', user.id)
      .maybeSingle();

    if (!deposit) {
      return NextResponse.json({ error: 'Deposit record not found' }, { status: 404 });
    }

    if (deposit.status === 'completed') {
      return NextResponse.json({ status: 'already_processed' });
    }

    if (verifiedAmount * 100 !== deposit.amount) {
      return NextResponse.json({ error: 'Amount mismatch' }, { status: 400 });
    }

    // Update deposit status
    await adminClient
      .from('deposits')
      .update({ status: 'completed', flutterwave_reference: flwRef })
      .eq('id', deposit.id);

    // Credit wallet
    const { data: wallet } = await adminClient
      .from('wallets')
      .select('*')
      .eq('user_id', user.id)
      .maybeSingle();

    if (wallet) {
      await adminClient
        .from('wallets')
        .update({ available_balance: wallet.available_balance + deposit.amount })
        .eq('id', wallet.id);
    }

    // Record transaction
    await adminClient.from('transactions').insert({
      user_id: user.id,
      type: 'deposit',
      direction: 'credit',
      amount: deposit.amount,
      status: 'completed',
      reference: generateReference('TXN'),
      description: `Deposit of ₦${(deposit.amount / 100).toLocaleString()}`,
      metadata: { deposit_id: deposit.id, flutterwave_ref: flwRef },
    });

    // Create notification
    await adminClient.from('notifications').insert({
      user_id: user.id,
      title: 'Deposit Successful',
      body: `Your deposit of ₦${(deposit.amount / 100).toLocaleString()} has been credited to your wallet.`,
      type: 'deposit',
    });

    return NextResponse.json({ status: 'completed' });
  } catch {
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
