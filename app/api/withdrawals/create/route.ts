import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { generateReference } from '@/lib/utils';

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { amount, bankCode, accountNumber, accountName } = body;

    if (!amount || amount < 100) {
      return NextResponse.json({ error: 'Minimum withdrawal is ₦100' }, { status: 400 });
    }

    if (!bankCode || !accountNumber || !accountName) {
      return NextResponse.json({ error: 'Bank details required' }, { status: 400 });
    }

    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const adminClient = createAdminClient();

    // Check wallet balance
    const { data: wallet } = await adminClient
      .from('wallets')
      .select('available_balance')
      .eq('user_id', user.id)
      .maybeSingle();

    if (!wallet || wallet.available_balance < amount * 100) {
      return NextResponse.json({ error: 'Insufficient balance' }, { status: 400 });
    }

    const internalRef = generateReference('WTH');

    // Deduct from wallet immediately (reserve the funds)
    await adminClient
      .from('wallets')
      .update({ available_balance: wallet.available_balance - amount * 100 })
      .eq('user_id', user.id);

    // Create withdrawal record
    const { error } = await adminClient
      .from('withdrawals')
      .insert({
        user_id: user.id,
        amount: amount * 100,
        currency: 'NGN',
        status: 'processing',
        internal_reference: internalRef,
        bank_code: bankCode,
        account_number: accountNumber,
        account_name: accountName,
      });

    if (error) {
      // Refund the wallet if withdrawal record creation failed
      await adminClient
        .from('wallets')
        .update({ available_balance: wallet.available_balance })
        .eq('user_id', user.id);
      return NextResponse.json({ error: 'Failed to create withdrawal' }, { status: 500 });
    }

    // Record transaction
    await adminClient.from('transactions').insert({
      user_id: user.id,
      type: 'withdrawal',
      direction: 'debit',
      amount: amount * 100,
      status: 'pending',
      reference: generateReference('TXN'),
      description: `Withdrawal of ₦${amount.toLocaleString()}`,
      metadata: { withdrawal_reference: internalRef },
    });

    return NextResponse.json({ reference: internalRef, status: 'processing' });
  } catch {
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
