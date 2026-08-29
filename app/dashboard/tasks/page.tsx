import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import TasksClient from './tasks-client';

export default async function TasksPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();

  if (!user) {
    redirect('/login');
  }

  const { data: tasks } = await supabase
    .from('tasks')
    .select('*')
    .eq('status', 'active')
    .order('created_at', { ascending: false });

  const { data: submissions } = await supabase
    .from('task_submissions')
    .select('*')
    .eq('user_id', user.id)
    .order('created_at', { ascending: false });

  return <TasksClient tasks={tasks ?? []} submissions={submissions ?? []} />;
}
