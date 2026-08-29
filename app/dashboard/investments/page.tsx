import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import InvestmentsClient from './investments-client';

export default async function InvestmentsPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();

  if (!user) {
    redirect('/login');
  }

  const { data: products } = await supabase
    .from('investment_products')
    .select('*')
    .eq('status', 'active')
    .order('created_at', { ascending: false });

  const { data: investments } = await supabase
    .from('investments')
    .select('*, investment_products(name)')
    .eq('user_id', user.id)
    .order('created_at', { ascending: false });

  return <InvestmentsClient products={products ?? []} investments={investments ?? []} />;
}
