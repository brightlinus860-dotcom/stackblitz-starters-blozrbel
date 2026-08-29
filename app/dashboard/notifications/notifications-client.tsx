'use client';

import { formatDate } from '@/lib/utils';
import { Bell, CheckCheck } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { useState } from 'react';

type Notification = {
  id: string;
  title: string;
  body: string;
  type: string;
  is_read: boolean;
  created_at: string;
};

export default function NotificationsClient({ notifications }: { notifications: Notification[] }) {
  const [items, setItems] = useState(notifications);

  const markAllRead = async () => {
    const supabase = createClient();
    const unreadIds = items.filter((n) => !n.is_read).map((n) => n.id);
    if (unreadIds.length === 0) return;

    for (const id of unreadIds) {
      await supabase.from('notifications').update({ is_read: true }).eq('id', id);
    }
    setItems(items.map((n) => ({ ...n, is_read: true })));
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-gray-900">Notifications</h1>
        {items.some((n) => !n.is_read) && (
          <button
            onClick={markAllRead}
            className="flex items-center gap-1.5 text-sm font-medium text-green-600 hover:text-green-700"
          >
            <CheckCheck className="h-4 w-4" /> Mark all read
          </button>
        )}
      </div>

      {items.length === 0 ? (
        <div className="py-12 text-center">
          <Bell className="mx-auto h-12 w-12 text-gray-300" />
          <p className="mt-3 text-sm text-gray-400">No notifications yet.</p>
        </div>
      ) : (
        <div className="space-y-2">
          {items.map((notif) => (
            <div
              key={notif.id}
              className={`rounded-xl border p-4 ${
                notif.is_read ? 'border-gray-200 bg-white' : 'border-green-200 bg-green-50'
              }`}
            >
              <div className="flex items-start justify-between">
                <div>
                  <p className="font-medium text-gray-900">{notif.title}</p>
                  <p className="mt-1 text-sm text-gray-500">{notif.body}</p>
                </div>
                {!notif.is_read && (
                  <span className="mt-1 h-2 w-2 shrink-0 rounded-full bg-green-500" />
                )}
              </div>
              <p className="mt-2 text-xs text-gray-400">{formatDate(notif.created_at)}</p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
