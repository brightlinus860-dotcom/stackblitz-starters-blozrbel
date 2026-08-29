import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { generateReference } from '@/lib/utils';

export async function POST(request: NextRequest) {
  try {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const internalRef = generateReference('ACT');

    // We need the admin client to insert since deposits table is service-role only
    const { createAdminClient } = await import('@/lib/supabase/admin');
    const adminClient = createAdminClient();

    const { error } = await adminClient
      .from('activation_payments')
      .insert({
        user_id: user.id,
        amount: 50000,
        status: 'pending',
        internal_reference: internalRef,
      });

    if (error) {
      return NextResponse.json({ error: 'Failed to create activation record' }, { status: 500 });
    }

    const publicKey = process.env.FLUTTERWAVE_PUBLIC_KEY;

    return NextResponse.json({
      reference: internalRef,
      publicKey,
      amount: 500,
      currency: 'NGN',
      email: user.email,
    });
  } catch {
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
