'use client';

import { useRouter } from 'next/navigation';
import { useAuth } from '@/components/auth-provider';

export default function DashboardClient({ email }: { email: string }) {
  const { signOut } = useAuth();
  const router = useRouter();

  const handleSignOut = async () => {
    await signOut();
    router.push('/login');
  };

  return (
    <main className="flex min-h-screen flex-col bg-gradient-to-b from-amber-50 to-white">
      <header className="flex items-center justify-between border-b border-amber-100 bg-white/80 px-4 py-4 backdrop-blur sm:px-6">
        <div className="flex items-center gap-2">
          <div className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-amber-500 to-yellow-600 text-lg font-bold text-white">
            G
          </div>
          <span className="text-lg font-bold text-gray-900">Gold Pay</span>
        </div>
        <button
          onClick={handleSignOut}
          className="rounded-lg border border-gray-200 px-4 py-2 text-sm font-medium text-gray-700 transition hover:bg-gray-50"
        >
          Sign Out
        </button>
      </header>

      <div className="flex flex-1 items-center justify-center px-4 py-12">
        <div className="w-full max-w-md">
          <div className="rounded-2xl border border-amber-100 bg-white p-6 shadow-sm">
            <div className="mb-6 text-center">
              <div className="mx-auto mb-3 inline-flex h-16 w-16 items-center justify-center rounded-full bg-amber-100 text-2xl font-bold text-amber-600">
                {email.charAt(0).toUpperCase()}
              </div>
              <h1 className="text-xl font-bold text-gray-900">Welcome to Gold Pay</h1>
              <p className="mt-1 text-sm text-gray-500">{email}</p>
            </div>

            <div className="space-y-3">
              <div className="rounded-xl bg-amber-50 px-4 py-3">
                <p className="text-sm text-amber-700">
                  Your account is set up and ready. More features are coming soon.
                </p>
              </div>
            </div>
          </div>

          <p className="mt-6 text-center text-xs text-gray-400">
            Gold Pay — secure authentication foundation
          </p>
        </div>
      </div>
    </main>
  );
}
