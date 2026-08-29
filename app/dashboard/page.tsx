import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import DashboardHomeClient from './home-client';

export default async function DashboardHomePage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();

  if (!user) {
    redirect('/login');
  }

  const { data: profile } = await supabase
    .from('profiles')
    .select('*')
    .eq('id', user.id)
    .maybeSingle();

  const { data: wallet } = await supabase
    .from('wallets')
    .select('*')
    .eq('user_id', user.id)
    .maybeSingle();

  const { data: notifications } = await supabase
    .from('notifications')
    .select('*')
    .eq('user_id', user.id)
    .eq('is_read', false)
    .limit(5);

  return (
    <DashboardHomeClient
      profile={profile}
      wallet={wallet}
      unreadCount={notifications?.length ?? 0}
    />
  );
}
