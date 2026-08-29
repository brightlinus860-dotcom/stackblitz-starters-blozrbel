import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const reference = searchParams.get('reference');

    if (!reference) {
      return NextResponse.json({ error: 'Missing reference' }, { status: 400 });
    }

    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const adminClient = createAdminClient();
    const { data: withdrawal } = await adminClient
      .from('withdrawals')
      .select('*')
      .eq('internal_reference', reference)
      .eq('user_id', user.id)
      .maybeSingle();

    if (!withdrawal) {
      return NextResponse.json({ error: 'Withdrawal not found' }, { status: 404 });
    }

    return NextResponse.json({ status: withdrawal.status, reference: withdrawal.internal_reference });
  } catch {
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
