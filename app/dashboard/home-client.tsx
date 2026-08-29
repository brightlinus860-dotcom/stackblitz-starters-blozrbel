'use client';

import Link from 'next/link';
import { formatNaira } from '@/lib/utils';
import { Wallet, TrendingUp, Users, Megaphone, ListChecks, Gamepad2 } from 'lucide-react';

type Profile = {
  id: string;
  full_name: string;
  email: string;
  is_activated: boolean;
  referral_code: string;
};

type Wallet = {
  available_balance: number;
  pending_balance: number;
  task_earnings: number;
  ad_earnings: number;
  referral_earnings: number;
};

export default function DashboardHomeClient({
  profile,
  wallet,
  unreadCount,
}: {
  profile: Profile | null;
  wallet: Wallet | null;
  unreadCount: number;
}) {
  const available = wallet?.available_balance ?? 0;
  const pending = wallet?.pending_balance ?? 0;
  const taskEarn = wallet?.task_earnings ?? 0;
  const adEarn = wallet?.ad_earnings ?? 0;
  const refEarn = wallet?.referral_earnings ?? 0;

  return (
    <div className="space-y-6">
      {/* Greeting */}
      <div>
        <h1 className="text-2xl font-bold text-gray-900">
          Welcome{profile?.full_name ? `, ${profile.full_name}` : ''}
        </h1>
        <p className="mt-1 text-sm text-gray-500">
          {profile?.is_activated
            ? 'Your account is active. Start earning now.'
            : 'Please activate your account (₦500) to start earning.'}
        </p>
      </div>

      {/* Activation banner */}
      {profile && !profile.is_activated && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 p-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="font-semibold text-amber-800">Account Not Activated</p>
              <p className="mt-1 text-sm text-amber-700">
                Pay ₦500 one-time activation fee to unlock all earning features.
              </p>
            </div>
            <Link
              href="/dashboard/profile"
              className="shrink-0 rounded-lg bg-amber-500 px-4 py-2 text-sm font-semibold text-white hover:bg-amber-600"
            >
              Activate
            </Link>
          </div>
        </div>
      )}

      {/* Wallet overview */}
      <div className="rounded-2xl bg-gradient-to-br from-green-600 to-green-700 p-5 text-white shadow-lg">
        <div className="flex items-center gap-2 text-green-100">
          <Wallet className="h-4 w-4" />
          <span className="text-sm font-medium">Available Balance</span>
        </div>
        <p className="mt-2 text-3xl font-bold">{formatNaira(available)}</p>
        <div className="mt-4 flex gap-6 text-sm">
          <div>
            <p className="text-green-200">Pending</p>
            <p className="font-semibold">{formatNaira(pending)}</p>
          </div>
          <div>
            <p className="text-green-200">Total Earned</p>
            <p className="font-semibold">{formatNaira(taskEarn + adEarn + refEarn)}</p>
          </div>
        </div>
      </div>

      {/* Earnings breakdown */}
      <div className="grid grid-cols-3 gap-3">
        <div className="rounded-xl border border-gray-200 bg-white p-4">
          <ListChecks className="h-5 w-5 text-green-600" />
          <p className="mt-2 text-xs text-gray-500">Task Earnings</p>
          <p className="font-bold text-gray-900">{formatNaira(taskEarn)}</p>
        </div>
        <div className="rounded-xl border border-gray-200 bg-white p-4">
          <Megaphone className="h-5 w-5 text-green-600" />
          <p className="mt-2 text-xs text-gray-500">Ad Earnings</p>
          <p className="font-bold text-gray-900">{formatNaira(adEarn)}</p>
        </div>
        <div className="rounded-xl border border-gray-200 bg-white p-4">
          <Users className="h-5 w-5 text-green-600" />
          <p className="mt-2 text-xs text-gray-500">Referral Earnings</p>
          <p className="font-bold text-gray-900">{formatNaira(refEarn)}</p>
        </div>
      </div>

      {/* Quick actions */}
      <div>
        <h2 className="mb-3 text-sm font-semibold text-gray-700">Quick Actions</h2>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          <Link
            href="/dashboard/tasks"
            className="flex flex-col items-center gap-2 rounded-xl border border-gray-200 bg-white p-4 transition hover:border-green-300 hover:bg-green-50"
          >
            <ListChecks className="h-6 w-6 text-green-600" />
            <span className="text-sm font-medium text-gray-700">Tasks</span>
          </Link>
          <Link
            href="/dashboard/advertise"
            className="flex flex-col items-center gap-2 rounded-xl border border-gray-200 bg-white p-4 transition hover:border-green-300 hover:bg-green-50"
          >
            <Megaphone className="h-6 w-6 text-green-600" />
            <span className="text-sm font-medium text-gray-700">Advertise</span>
          </Link>
          <Link
            href="/dashboard/investments"
            className="flex flex-col items-center gap-2 rounded-xl border border-gray-200 bg-white p-4 transition hover:border-green-300 hover:bg-green-50"
          >
            <TrendingUp className="h-6 w-6 text-green-600" />
            <span className="text-sm font-medium text-gray-700">Invest</span>
          </Link>
          <Link
            href="/dashboard/game-hub"
            className="flex flex-col items-center gap-2 rounded-xl border border-gray-200 bg-white p-4 transition hover:border-green-300 hover:bg-green-50"
          >
            <Gamepad2 className="h-6 w-6 text-green-600" />
            <span className="text-sm font-medium text-gray-700">Game Hub</span>
          </Link>
          <Link
            href="/dashboard/referrals"
            className="flex flex-col items-center gap-2 rounded-xl border border-gray-200 bg-white p-4 transition hover:border-green-300 hover:bg-green-50"
          >
            <Users className="h-6 w-6 text-green-600" />
            <span className="text-sm font-medium text-gray-700">Refer & Earn</span>
          </Link>
          <Link
            href="/dashboard/wallet"
            className="flex flex-col items-center gap-2 rounded-xl border border-gray-200 bg-white p-4 transition hover:border-green-300 hover:bg-green-50"
          >
            <Wallet className="h-6 w-6 text-green-600" />
            <span className="text-sm font-medium text-gray-700">Wallet</span>
          </Link>
        </div>
      </div>

      {/* Unread notifications */}
      {unreadCount > 0 && (
        <Link
          href="/dashboard/notifications"
          className="block rounded-xl border border-green-200 bg-green-50 p-4 transition hover:bg-green-100"
        >
          <p className="text-sm font-medium text-green-700">
            You have {unreadCount} unread notification{unreadCount > 1 ? 's' : ''}
          </p>
        </Link>
      )}
    </div>
  );
}
