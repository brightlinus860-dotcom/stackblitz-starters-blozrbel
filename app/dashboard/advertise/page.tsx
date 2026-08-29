import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import AdvertiseClient from './advertise-client';

export default async function AdvertisePage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();

  if (!user) {
    redirect('/login');
  }

  const { data: ads } = await supabase
    .from('advertisements')
    .select('*')
    .eq('status', 'published')
    .order('created_at', { ascending: false });

  return <AdvertiseClientClient ads={ads ?? []} />;
}

function AdvertiseClientClient({ ads }: { ads: any[] }) {
  return <AdvertiseClient ads={ads} />;
}
