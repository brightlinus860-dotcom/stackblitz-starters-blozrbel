'use client';

import { formatNaira, formatDate } from '@/lib/utils';
import { Users, Gift, Copy, Check } from 'lucide-react';
import { useState } from 'react';

type Referral = {
  id: string;
  status: string;
  reward_amount: number;
  created_at: string;
  referred: { email: string; full_name: string } | null;
};

export default function ReferralsClient({ referralCode, referrals }: { referralCode: string; referrals: Referral[] }) {
  const [copied, setCopied] = useState(false);
  const referralLink = typeof window !== 'undefined'
    ? `${window.location.origin}/signup?ref=${referralCode}`
    : '';

  const copyLink = () => {
    navigator.clipboard.writeText(referralLink);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const totalEarned = referrals
    .filter((r) => r.status === 'rewarded')
    .reduce((sum, r) => sum + r.reward_amount, 0);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Referrals</h1>
        <p className="mt-1 text-sm text-gray-500">Earn {formatNaira(20000)} for each qualified referral.</p>
      </div>

      {/* Referral code card */}
      <div className="rounded-2xl border border-green-200 bg-green-50 p-5">
        <div className="mb-3 flex items-center gap-2">
          <Gift className="h-5 w-5 text-green-600" />
          <h2 className="text-sm font-semibold text-green-800">Your Referral Link</h2>
        </div>
        <div className="flex items-center gap-2">
          <input
            readOnly
            value={referralLink}
            className="flex-1 rounded-lg border border-green-300 bg-white px-4 py-2.5 text-sm text-gray-700 outline-none"
          />
          <button
            onClick={copyLink}
            className="rounded-lg bg-green-600 px-4 py-2.5 text-white transition hover:bg-green-700"
          >
            {copied ? <Check className="h-5 w-5" /> : <Copy className="h-5 w-5" />}
          </button>
        </div>
        <p className="mt-2 text-xs text-green-700">Code: <strong>{referralCode}</strong></p>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-3 gap-3">
        <div className="rounded-xl border border-gray-200 bg-white p-4 text-center">
          <Users className="mx-auto h-5 w-5 text-green-600" />
          <p className="mt-1 text-xs text-gray-500">Total Referrals</p>
          <p className="font-bold text-gray-900">{referrals.length}</p>
        </div>
        <div className="rounded-xl border border-gray-200 bg-white p-4 text-center">
          <Gift className="mx-auto h-5 w-5 text-green-600" />
          <p className="mt-1 text-xs text-gray-500">Qualified</p>
          <p className="font-bold text-gray-900">{referrals.filter((r) => r.status === 'qualified' || r.status === 'rewarded').length}</p>
        </div>
        <div className="rounded-xl border border-gray-200 bg-white p-4 text-center">
          <Gift className="mx-auto h-5 w-5 text-green-600" />
          <p className="mt-1 text-xs text-gray-500">Total Earned</p>
          <p className="font-bold text-gray-900">{formatNaira(totalEarned)}</p>
        </div>
      </div>

      {/* Referral list */}
      <div>
        <h2 className="mb-3 text-sm font-semibold text-gray-700">Your Referrals</h2>
        {referrals.length === 0 ? (
          <p className="py-8 text-center text-sm text-gray-400">No referrals yet. Share your link to start earning!</p>
        ) : (
          <div className="space-y-2">
            {referrals.map((ref) => (
              <div key={ref.id} className="flex items-center justify-between rounded-xl border border-gray-200 bg-white p-3">
                <div>
                  <p className="text-sm font-medium text-gray-900">
                    {ref.referred?.email ?? 'Unknown'}
                  </p>
                  <p className="text-xs text-gray-400">{formatDate(ref.created_at)}</p>
                </div>
                <span className={`rounded-full px-3 py-1 text-xs font-medium ${
                  ref.status === 'rewarded' ? 'bg-green-100 text-green-700' :
                  ref.status === 'qualified' ? 'bg-blue-100 text-blue-700' :
                  ref.status === 'rejected' ? 'bg-red-100 text-red-700' :
                  'bg-amber-100 text-amber-700'
                }`}>
                  {ref.status}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
