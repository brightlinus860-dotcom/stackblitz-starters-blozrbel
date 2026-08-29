import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import ReferralsClient from './referrals-client';

export default async function ReferralsPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();

  if (!user) {
    redirect('/login');
  }

  const { data: profile } = await supabase
    .from('profiles')
    .select('referral_code')
    .eq('id', user.id)
    .maybeSingle();

  const { data: referrals } = await supabase
    .from('referrals')
    .select('*, referred:profiles!referrals_referred_id_fkey(email, full_name)')
    .eq('referrer_id', user.id)
    .order('created_at', { ascending: false });

  return <ReferralsClient referralCode={profile?.referral_code ?? ''} referrals={referrals ?? []} />;
}
