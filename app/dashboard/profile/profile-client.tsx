'use client';

import { useState } from 'react';
import { useAuth } from '@/components/auth-provider';
import { createClient } from '@/lib/supabase/client';
import { formatNaira } from '@/lib/utils';
import { User, Phone, Gift, CheckCircle, XCircle, Copy, Check } from 'lucide-react';

type Profile = {
  id: string;
  full_name: string;
  phone: string;
  email: string;
  referral_code: string;
  is_activated: boolean;
  account_status: string;
  created_at: string;
};

export default function ProfileClient({
  profile,
  email,
  referralCount,
}: {
  profile: Profile | null;
  email: string;
  referralCount: number;
}) {
  const { user } = useAuth();
  const [fullName, setFullName] = useState(profile?.full_name ?? '');
  const [phone, setPhone] = useState(profile?.phone ?? '');
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [copied, setCopied] = useState(false);

  const handleSave = async () => {
    setSaving(true);
    setSaved(false);
    const supabase = createClient();
    const { error } = await supabase
      .from('profiles')
      .update({ full_name: fullName, phone })
      .eq('id', user?.id);

    if (!error) {
      setSaved(true);
      setTimeout(() => setSaved(false), 3000);
    }
    setSaving(false);
  };

  const copyReferralCode = () => {
    navigator.clipboard.writeText(profile?.referral_code ?? '');
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const referralLink = typeof window !== 'undefined'
    ? `${window.location.origin}/signup?ref=${profile?.referral_code ?? ''}`
    : '';

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold text-gray-900">Profile</h1>

      {/* Profile info card */}
      <div className="rounded-2xl border border-gray-200 bg-white p-5">
        <div className="mb-4 flex items-center gap-3">
          <div className="flex h-14 w-14 items-center justify-center rounded-full bg-green-100 text-xl font-bold text-green-600">
            {(profile?.full_name || email).charAt(0).toUpperCase()}
          </div>
          <div>
            <p className="font-semibold text-gray-900">{profile?.full_name || 'Not set'}</p>
            <p className="text-sm text-gray-500">{email}</p>
          </div>
        </div>

        <div className="space-y-3">
          <div className="flex items-center gap-2 text-sm">
            <span className="font-medium text-gray-500">Account Status:</span>
            <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${
              profile?.account_status === 'active' ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'
            }`}>
              {profile?.account_status ?? 'active'}
            </span>
          </div>
          <div className="flex items-center gap-2 text-sm">
            <span className="font-medium text-gray-500">Activated:</span>
            {profile?.is_activated ? (
              <span className="flex items-center gap-1 text-green-600"><CheckCircle className="h-4 w-4" /> Yes</span>
            ) : (
              <span className="flex items-center gap-1 text-red-500"><XCircle className="h-4 w-4" /> No</span>
            )}
          </div>
          <div className="text-sm">
            <span className="font-medium text-gray-500">Member since:</span>{' '}
            <span className="text-gray-700">{new Date(profile?.created_at ?? '').toLocaleDateString('en-NG')}</span>
          </div>
        </div>
      </div>

      {/* Edit form */}
      <div className="rounded-2xl border border-gray-200 bg-white p-5">
        <h2 className="mb-4 text-sm font-semibold text-gray-700">Edit Profile</h2>
        <div className="space-y-4">
          <div>
            <label className="mb-1.5 flex items-center gap-2 text-sm font-medium text-gray-700">
              <User className="h-4 w-4" /> Full Name
            </label>
            <input
              type="text"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="Enter your name"
              className="w-full rounded-xl border border-gray-200 px-4 py-2.5 text-gray-900 outline-none focus:border-green-500 focus:ring-2 focus:ring-green-500/20"
            />
          </div>
          <div>
            <label className="mb-1.5 flex items-center gap-2 text-sm font-medium text-gray-700">
              <Phone className="h-4 w-4" /> Phone Number
            </label>
            <input
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="Enter your phone number"
              className="w-full rounded-xl border border-gray-200 px-4 py-2.5 text-gray-900 outline-none focus:border-green-500 focus:ring-2 focus:ring-green-500/20"
            />
          </div>
          {saved && (
            <p className="text-sm text-green-600">Profile saved successfully!</p>
          )}
          <button
            onClick={handleSave}
            disabled={saving}
            className="w-full rounded-xl bg-green-600 py-2.5 font-semibold text-white transition hover:bg-green-700 disabled:opacity-60"
          >
            {saving ? 'Saving…' : 'Save Changes'}
          </button>
        </div>
      </div>

      {/* Referral section */}
      <div className="rounded-2xl border border-green-200 bg-green-50 p-5">
        <div className="mb-3 flex items-center gap-2">
          <Gift className="h-5 w-5 text-green-600" />
          <h2 className="text-sm font-semibold text-green-800">Referral Code</h2>
        </div>
        <div className="flex items-center gap-2">
          <code className="flex-1 rounded-lg border border-green-300 bg-white px-4 py-2.5 font-mono text-lg font-bold text-green-700">
            {profile?.referral_code ?? '—'}
          </code>
          <button
            onClick={copyReferralCode}
            className="rounded-lg bg-green-600 px-4 py-2.5 text-white transition hover:bg-green-700"
          >
            {copied ? <Check className="h-5 w-5" /> : <Copy className="h-5 w-5" />}
          </button>
        </div>
        <p className="mt-3 text-xs text-green-700">
          Share this link: {referralLink}
        </p>
        <div className="mt-3 flex gap-4 text-sm">
          <div>
            <p className="text-green-600">Total Referrals</p>
            <p className="font-bold text-green-800">{referralCount}</p>
          </div>
          <div>
            <p className="text-green-600">Reward per Referral</p>
            <p className="font-bold text-green-800">{formatNaira(20000)}</p>
          </div>
        </div>
      </div>
    </div>
  );
}
