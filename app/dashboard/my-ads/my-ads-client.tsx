'use client';

import { useState } from 'react';
import { createClient } from '@/lib/supabase/client';
import { formatNaira, generateReference } from '@/lib/utils';
import { Megaphone, Plus, CheckCircle, XCircle, Clock } from 'lucide-react';

type Ad = {
  id: string;
  title: string;
  description: string;
  instructions: string;
  destination_url: string;
  required_action: string;
  evidence_requirements: string;
  participant_target: number;
  participants_completed: number;
  price_per_participant: number;
  reward_per_participant: number;
  budget: number;
  amount_paid_out: number;
  status: string;
  payment_verified: boolean;
};

type Submission = {
  id: string;
  advertisement_id: string;
  user_id: string;
  status: string;
  evidence_url: string;
  rejection_reason: string | null;
  created_at: string;
};

export default function MyAdsClient({ ads, submissions }: { ads: Ad[]; submissions: Submission[] }) {
  const [showCreate, setShowCreate] = useState(false);
  const [form, setForm] = useState({
    title: '',
    description: '',
    instructions: '',
    destination_url: '',
    required_action: '',
    evidence_requirements: '',
    participant_target: 10,
  });
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const PRICE_PER_PARTICIPANT = 5000; // ₦50 in kobo
  const budget = form.participant_target * PRICE_PER_PARTICIPANT;

  const handleCreate = async () => {
    setCreating(true);
    setError(null);

    const supabase = createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      setError('Not authenticated');
      setCreating(false);
      return;
    }

    const { error } = await supabase.from('advertisements').insert({
      advertiser_id: user.id,
      title: form.title,
      description: form.description,
      instructions: form.instructions,
      destination_url: form.destination_url,
      required_action: form.required_action,
      evidence_requirements: form.evidence_requirements,
      participant_target: form.participant_target,
      price_per_participant: PRICE_PER_PARTICIPANT,
      budget,
      status: 'pending_payment',
    });

    if (error) {
      setError(error.message);
    } else {
      setShowCreate(false);
      setForm({
        title: '', description: '', instructions: '', destination_url: '',
        required_action: '', evidence_requirements: '', participant_target: 10,
      });
      window.location.reload();
    }
    setCreating(false);
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-gray-900">My Ads</h1>
        <button
          onClick={() => setShowCreate(true)}
          className="flex items-center gap-1.5 rounded-lg bg-green-600 px-4 py-2 text-sm font-semibold text-white hover:bg-green-700"
        >
          <Plus className="h-4 w-4" /> New Campaign
        </button>
      </div>

      {/* Campaigns list */}
      {ads.length === 0 ? (
        <div className="py-12 text-center">
          <Megaphone className="mx-auto h-12 w-12 text-gray-300" />
          <p className="mt-3 text-sm text-gray-400">No campaigns yet. Create your first ad campaign!</p>
        </div>
      ) : (
        <div className="space-y-3">
          {ads.map((ad) => {
            const adSubs = submissions.filter((s) => s.advertisement_id === ad.id);
            const pending = adSubs.filter((s) => s.status === 'pending');
            const approved = adSubs.filter((s) => s.status === 'approved');
            const rejected = adSubs.filter((s) => s.status === 'rejected');
            const slotsLeft = ad.participant_target - ad.participants_completed;

            return (
              <div key={ad.id} className="rounded-xl border border-gray-200 bg-white p-4">
                <div className="flex items-start justify-between">
                  <div>
                    <h3 className="font-semibold text-gray-900">{ad.title}</h3>
                    <p className="mt-1 text-sm text-gray-500">{ad.description}</p>
                  </div>
                  <span className={`shrink-0 rounded-full px-3 py-1 text-xs font-medium ${
                    ad.status === 'published' ? 'bg-green-100 text-green-700' :
                    ad.status === 'pending_payment' ? 'bg-amber-100 text-amber-700' :
                    ad.status === 'pending_review' ? 'bg-blue-100 text-blue-700' :
                    ad.status === 'completed' ? 'bg-gray-100 text-gray-700' :
                    'bg-red-100 text-red-700'
                  }`}>
                    {ad.status.replace(/_/g, ' ')}
                  </span>
                </div>

                <div className="mt-3 grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
                  <div>
                    <p className="text-xs text-gray-400">Budget</p>
                    <p className="font-semibold text-gray-900">{formatNaira(ad.budget)}</p>
                  </div>
                  <div>
                    <p className="text-xs text-gray-400">Target</p>
                    <p className="font-semibold text-gray-900">{ad.participant_target} participants</p>
                  </div>
                  <div>
                    <p className="text-xs text-gray-400">Completed</p>
                    <p className="font-semibold text-gray-900">{ad.participants_completed}</p>
                  </div>
                  <div>
                    <p className="text-xs text-gray-400">Slots Left</p>
                    <p className="font-semibold text-gray-900">{slotsLeft}</p>
                  </div>
                </div>

                {/* Submissions summary */}
                {adSubs.length > 0 && (
                  <div className="mt-3 flex gap-4 border-t border-gray-100 pt-3 text-xs">
                    <span className="flex items-center gap-1 text-amber-600">
                      <Clock className="h-3 w-3" /> {pending.length} pending
                    </span>
                    <span className="flex items-center gap-1 text-green-600">
                      <CheckCircle className="h-3 w-3" /> {approved.length} approved
                    </span>
                    <span className="flex items-center gap-1 text-red-500">
                      <XCircle className="h-3 w-3" /> {rejected.length} rejected
                    </span>
                  </div>
                )}

                {/* Payment button for unpaid campaigns */}
                {ad.status === 'pending_payment' && !ad.payment_verified && (
                  <div className="mt-3 rounded-lg bg-amber-50 p-3">
                    <p className="text-sm text-amber-700">
                      Campaign budget: <strong>{formatNaira(ad.budget)}</strong>
                    </p>
                    <p className="mt-1 text-xs text-amber-600">
                      Payment verification will be available once Flutterwave is configured.
                    </p>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Create modal */}
      {showCreate && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" onClick={() => setShowCreate(false)}>
          <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl bg-white p-6" onClick={(e) => e.stopPropagation()}>
            <h3 className="text-lg font-bold text-gray-900">Create Ad Campaign</h3>

            <div className="mt-4 space-y-3">
              <div>
                <label className="mb-1 block text-sm font-medium text-gray-700">Campaign Title</label>
                <input
                  type="text"
                  value={form.title}
                  onChange={(e) => setForm({ ...form, title: e.target.value })}
                  placeholder="e.g. Join my Telegram group"
                  className="w-full rounded-xl border border-gray-200 px-4 py-2.5 text-gray-900 outline-none focus:border-green-500 focus:ring-2 focus:ring-green-500/20"
                />
              </div>
              <div>
                <label className="mb-1 block text-sm font-medium text-gray-700">Description</label>
                <textarea
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                  placeholder="Describe your campaign"
                  rows={2}
                  className="w-full rounded-xl border border-gray-200 px-4 py-2.5 text-gray-900 outline-none focus:border-green-500 focus:ring-2 focus:ring-green-500/20"
                />
              </div>
              <div>
                <label className="mb-1 block text-sm font-medium text-gray-700">Instructions for participants</label>
                <textarea
                  value={form.instructions}
                  onChange={(e) => setForm({ ...form, instructions: e.target.value })}
                  placeholder="Step-by-step what participants should do"
                  rows={3}
                  className="w-full rounded-xl border border-gray-200 px-4 py-2.5 text-gray-900 outline-none focus:border-green-500 focus:ring-2 focus:ring-green-500/20"
                />
              </div>
              <div>
                <label className="mb-1 block text-sm font-medium text-gray-700">Destination URL</label>
                <input
                  type="url"
                  value={form.destination_url}
                  onChange={(e) => setForm({ ...form, destination_url: e.target.value })}
                  placeholder="https://t.me/yourgroup"
                  className="w-full rounded-xl border border-gray-200 px-4 py-2.5 text-gray-900 outline-none focus:border-green-500 focus:ring-2 focus:ring-green-500/20"
                />
              </div>
              <div>
                <label className="mb-1 block text-sm font-medium text-gray-700">Required Action</label>
                <input
                  type="text"
                  value={form.required_action}
                  onChange={(e) => setForm({ ...form, required_action: e.target.value })}
                  placeholder="e.g. Join the Telegram group"
                  className="w-full rounded-xl border border-gray-200 px-4 py-2.5 text-gray-900 outline-none focus:border-green-500 focus:ring-2 focus:ring-green-500/20"
                />
              </div>
              <div>
                <label className="mb-1 block text-sm font-medium text-gray-700">Evidence Requirements</label>
                <input
                  type="text"
                  value={form.evidence_requirements}
                  onChange={(e) => setForm({ ...form, evidence_requirements: e.target.value })}
                  placeholder="e.g. Screenshot showing you joined the group"
                  className="w-full rounded-xl border border-gray-200 px-4 py-2.5 text-gray-900 outline-none focus:border-green-500 focus:ring-2 focus:ring-green-500/20"
                />
              </div>
              <div>
                <label className="mb-1 block text-sm font-medium text-gray-700">Number of Participants (min 10)</label>
                <input
                  type="number"
                  min={10}
                  value={form.participant_target}
                  onChange={(e) => setForm({ ...form, participant_target: Math.max(10, parseInt(e.target.value) || 10) })}
                  className="w-full rounded-xl border border-gray-200 px-4 py-2.5 text-gray-900 outline-none focus:border-green-500 focus:ring-2 focus:ring-green-500/20"
                />
              </div>
              <div className="rounded-lg bg-green-50 p-3">
                <div className="flex justify-between text-sm">
                  <span className="text-green-700">Price per participant:</span>
                  <span className="font-semibold text-green-800">{formatNaira(PRICE_PER_PARTICIPANT)}</span>
                </div>
                <div className="mt-1 flex justify-between text-sm">
                  <span className="text-green-700">Total budget ({form.participant_target} × ₦50):</span>
                  <span className="font-bold text-green-800">{formatNaira(budget)}</span>
                </div>
              </div>
            </div>

            {error && <p className="mt-3 text-sm text-red-600">{error}</p>}

            <div className="mt-4 flex gap-3">
              <button
                onClick={() => setShowCreate(false)}
                className="flex-1 rounded-xl border border-gray-200 py-2.5 text-sm font-medium text-gray-700 hover:bg-gray-50"
              >
                Cancel
              </button>
              <button
                onClick={handleCreate}
                disabled={creating}
                className="flex-1 rounded-xl bg-green-600 py-2.5 text-sm font-semibold text-white hover:bg-green-700 disabled:opacity-60"
              >
                {creating ? 'Creating…' : 'Create Campaign'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
