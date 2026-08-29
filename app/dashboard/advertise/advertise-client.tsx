'use client';

import { useState } from 'react';
import { createClient } from '@/lib/supabase/client';
import { formatNaira } from '@/lib/utils';
import { Megaphone, Users, ExternalLink } from 'lucide-react';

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
  reward_per_participant: number;
};

export default function AdvertiseClient({ ads }: { ads: Ad[] }) {
  const [selectedAd, setSelectedAd] = useState<Ad | null>(null);
  const [evidenceUrl, setEvidenceUrl] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitSuccess, setSubmitSuccess] = useState(false);

  const handleSubmit = async () => {
    if (!selectedAd) return;
    setSubmitting(true);
    setSubmitError(null);
    setSubmitSuccess(false);

    const supabase = createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      setSubmitError('Not authenticated');
      setSubmitting(false);
      return;
    }

    const { error } = await supabase
      .from('advertisement_submissions')
      .insert({
        user_id: user.id,
        advertisement_id: selectedAd.id,
        evidence_url: evidenceUrl,
        status: 'pending',
      });

    if (error) {
      setSubmitError(error.message);
    } else {
      setSubmitSuccess(true);
      setEvidenceUrl('');
      setTimeout(() => {
        setSelectedAd(null);
        setSubmitSuccess(false);
      }, 2000);
    }
    setSubmitting(false);
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Advertise</h1>
        <p className="mt-1 text-sm text-gray-500">
          Complete advertisement tasks to earn {formatNaira(2000)} per approved submission.
        </p>
      </div>

      {/* Available ad campaigns */}
      <div>
        <h2 className="mb-3 text-sm font-semibold text-gray-700">Available Campaigns</h2>
        {ads.length === 0 ? (
          <p className="py-8 text-center text-sm text-gray-400">No campaigns available right now. Check back soon!</p>
        ) : (
          <div className="space-y-3">
            {ads.map((ad) => {
              const slotsLeft = ad.participant_target - ad.participants_completed;
              return (
                <div key={ad.id} className="rounded-xl border border-gray-200 bg-white p-4">
                  <div className="flex items-start justify-between">
                    <div className="min-w-0 flex-1">
                      <h3 className="font-semibold text-gray-900">{ad.title}</h3>
                      <p className="mt-1 text-sm text-gray-500">{ad.description}</p>
                      <div className="mt-2 flex flex-wrap gap-2 text-xs">
                        <span className="rounded-full bg-green-100 px-2 py-0.5 font-medium text-green-700">
                          {formatNaira(ad.reward_per_participant)} reward
                        </span>
                        <span className="rounded-full bg-gray-100 px-2 py-0.5 text-gray-600">
                          {slotsLeft} slots left
                        </span>
                      </div>
                    </div>
                    <button
                      onClick={() => setSelectedAd(ad)}
                      className="shrink-0 rounded-lg bg-green-600 px-4 py-2 text-sm font-semibold text-white hover:bg-green-700"
                    >
                      Join
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Submit modal */}
      {selectedAd && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" onClick={() => setSelectedAd(null)}>
          <div className="w-full max-w-md rounded-2xl bg-white p-6" onClick={(e) => e.stopPropagation()}>
            <h3 className="text-lg font-bold text-gray-900">{selectedAd.title}</h3>
            <p className="mt-2 text-sm text-gray-600">{selectedAd.instructions}</p>
            <div className="mt-3 rounded-lg bg-blue-50 px-3 py-2">
              <p className="text-xs font-medium text-blue-700">Required action:</p>
              <p className="text-sm text-blue-800">{selectedAd.required_action}</p>
            </div>
            <a
              href={selectedAd.destination_url}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-3 flex items-center gap-2 rounded-lg border border-blue-200 px-3 py-2 text-sm font-medium text-blue-700 hover:bg-blue-50"
            >
              <ExternalLink className="h-4 w-4" /> Open destination link
            </a>
            <p className="mt-3 rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-700">
              Evidence required: {selectedAd.evidence_requirements}
            </p>
            <div className="mt-4">
              <label className="mb-1.5 block text-sm font-medium text-gray-700">Evidence URL (screenshot link)</label>
              <input
                type="url"
                value={evidenceUrl}
                onChange={(e) => setEvidenceUrl(e.target.value)}
                placeholder="https://..."
                className="w-full rounded-xl border border-gray-200 px-4 py-2.5 text-gray-900 outline-none focus:border-green-500 focus:ring-2 focus:ring-green-500/20"
              />
            </div>
            {submitError && <p className="mt-2 text-sm text-red-600">{submitError}</p>}
            {submitSuccess && <p className="mt-2 text-sm text-green-600">Submission sent for review!</p>}
            <div className="mt-4 flex gap-3">
              <button
                onClick={() => setSelectedAd(null)}
                className="flex-1 rounded-xl border border-gray-200 py-2.5 text-sm font-medium text-gray-700 hover:bg-gray-50"
              >
                Cancel
              </button>
              <button
                onClick={handleSubmit}
                disabled={submitting}
                className="flex-1 rounded-xl bg-green-600 py-2.5 text-sm font-semibold text-white hover:bg-green-700 disabled:opacity-60"
              >
                {submitting ? 'Submitting…' : 'Submit Evidence'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
