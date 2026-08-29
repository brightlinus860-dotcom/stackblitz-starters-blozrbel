import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { generateReference } from '@/lib/utils';

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { amount } = body;

    if (!amount || amount < 100) {
      return NextResponse.json({ error: 'Minimum deposit is ₦100' }, { status: 400 });
    }

    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const internalRef = generateReference('DEP');

    const adminClient = createAdminClient();
    const { error: depositError } = await adminClient
      .from('deposits')
      .insert({
        user_id: user.id,
        amount: amount * 100,
        currency: 'NGN',
        status: 'pending',
        internal_reference: internalRef,
      });

    if (depositError) {
      return NextResponse.json({ error: 'Failed to create deposit record' }, { status: 500 });
    }

    const publicKey = process.env.FLUTTERWAVE_PUBLIC_KEY;
    if (!publicKey) {
      return NextResponse.json({ error: 'Payment configuration missing' }, { status: 500 });
    }

    return NextResponse.json({
      reference: internalRef,
      publicKey,
      amount,
      currency: 'NGN',
      email: user.email,
      customerName: user.email,
    });
  } catch {
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
