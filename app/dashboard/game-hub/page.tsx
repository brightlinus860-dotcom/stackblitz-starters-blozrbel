import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import GameHubClient from './game-hub-client';

export default async function GameHubPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();

  if (!user) {
    redirect('/login');
  }

  const { data: rooms } = await supabase
    .from('game_rooms')
    .select('*, game_participants(*)')
    .in('status', ['waiting', 'in_progress'])
    .order('created_at', { ascending: false });

  return <GameHubClient rooms={rooms ?? []} userId={user.id} />;
}
