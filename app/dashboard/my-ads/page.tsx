import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import MyAdsClient from './my-ads-client';

export default async function MyAdsPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();

  if (!user) {
    redirect('/login');
  }

  const { data: ads } = await supabase
    .from('advertisements')
    .select('*')
    .eq('advertiser_id', user.id)
    .order('created_at', { ascending: false });

  const adIds = (ads ?? []).map((a) => a.id);
  let submissions: any[] = [];
  if (adIds.length > 0) {
    const { data: subData } = await supabase
      .from('advertisement_submissions')
      .select('*')
      .in('advertisement_id', adIds)
      .order('created_at', { ascending: false });
    submissions = subData ?? [];
  }

  return <MyAdsClient ads={ads ?? []} submissions={submissions} />;
}
