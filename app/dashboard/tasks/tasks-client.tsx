'use client';

import { useState } from 'react';
import { createClient } from '@/lib/supabase/client';
import { formatNaira } from '@/lib/utils';
import { ListChecks, Clock, CheckCircle, XCircle, Upload } from 'lucide-react';

type Task = {
  id: string;
  title: string;
  description: string;
  instructions: string;
  reward: number;
  task_limit: number;
  submission_count: number;
  requires_evidence: boolean;
  evidence_instructions: string;
};

type Submission = {
  id: string;
  task_id: string;
  status: string;
  evidence_url: string;
  rejection_reason: string | null;
  created_at: string;
};

export default function TasksClient({ tasks, submissions }: { tasks: Task[]; submissions: Submission[] }) {
  const [selectedTask, setSelectedTask] = useState<Task | null>(null);
  const [evidenceUrl, setEvidenceUrl] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitSuccess, setSubmitSuccess] = useState(false);

  const submissionMap = new Map(submissions.map((s) => [s.task_id, s]));

  const handleSubmit = async () => {
    if (!selectedTask) return;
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
      .from('task_submissions')
      .insert({
        user_id: user.id,
        task_id: selectedTask.id,
        evidence_url: evidenceUrl,
        status: 'pending',
      });

    if (error) {
      setSubmitError(error.message);
    } else {
      setSubmitSuccess(true);
      setEvidenceUrl('');
      setTimeout(() => {
        setSelectedTask(null);
        setSubmitSuccess(false);
      }, 2000);
    }
    setSubmitting(false);
  };

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold text-gray-900">Tasks</h1>

      {/* My submissions summary */}
      {submissions.length > 0 && (
        <div>
          <h2 className="mb-3 text-sm font-semibold text-gray-700">My Submissions</h2>
          <div className="grid grid-cols-3 gap-3">
            <div className="rounded-xl border border-gray-200 bg-white p-3 text-center">
              <Clock className="mx-auto h-5 w-5 text-amber-500" />
              <p className="mt-1 text-xs text-gray-500">Pending</p>
              <p className="font-bold text-gray-900">{submissions.filter((s) => s.status === 'pending').length}</p>
            </div>
            <div className="rounded-xl border border-gray-200 bg-white p-3 text-center">
              <CheckCircle className="mx-auto h-5 w-5 text-green-600" />
              <p className="mt-1 text-xs text-gray-500">Approved</p>
              <p className="font-bold text-gray-900">{submissions.filter((s) => s.status === 'approved').length}</p>
            </div>
            <div className="rounded-xl border border-gray-200 bg-white p-3 text-center">
              <XCircle className="mx-auto h-5 w-5 text-red-500" />
              <p className="mt-1 text-xs text-gray-500">Rejected</p>
              <p className="font-bold text-gray-900">{submissions.filter((s) => s.status === 'rejected').length}</p>
            </div>
          </div>
        </div>
      )}

      {/* Available tasks */}
      <div>
        <h2 className="mb-3 text-sm font-semibold text-gray-700">Available Tasks</h2>
        {tasks.length === 0 ? (
          <p className="py-8 text-center text-sm text-gray-400">No tasks available right now. Check back soon!</p>
        ) : (
          <div className="space-y-3">
            {tasks.map((task) => {
              const existing = submissionMap.get(task.id);
              const slotsLeft = task.task_limit - task.submission_count;
              return (
                <div key={task.id} className="rounded-xl border border-gray-200 bg-white p-4">
                  <div className="flex items-start justify-between">
                    <div className="min-w-0 flex-1">
                      <h3 className="font-semibold text-gray-900">{task.title}</h3>
                      <p className="mt-1 text-sm text-gray-500">{task.description}</p>
                      <div className="mt-2 flex flex-wrap gap-2 text-xs">
                        <span className="rounded-full bg-green-100 px-2 py-0.5 font-medium text-green-700">
                          {formatNaira(task.reward)}
                        </span>
                        <span className="rounded-full bg-gray-100 px-2 py-0.5 text-gray-600">
                          {slotsLeft} slots left
                        </span>
                      </div>
                    </div>
                    {existing ? (
                      <span className={`shrink-0 rounded-full px-3 py-1 text-xs font-medium ${
                        existing.status === 'approved' ? 'bg-green-100 text-green-700' :
                        existing.status === 'rejected' ? 'bg-red-100 text-red-700' :
                        'bg-amber-100 text-amber-700'
                      }`}>
                        {existing.status}
                      </span>
                    ) : (
                      <button
                        onClick={() => setSelectedTask(task)}
                        className="shrink-0 rounded-lg bg-green-600 px-4 py-2 text-sm font-semibold text-white hover:bg-green-700"
                      >
                        Start
                      </button>
                    )}
                  </div>
                  {existing?.status === 'rejected' && existing.rejection_reason && (
                    <p className="mt-2 rounded-lg bg-red-50 px-3 py-2 text-xs text-red-600">
                      Rejected: {existing.rejection_reason}
                    </p>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Submit modal */}
      {selectedTask && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" onClick={() => setSelectedTask(null)}>
          <div className="w-full max-w-md rounded-2xl bg-white p-6" onClick={(e) => e.stopPropagation()}>
            <h3 className="text-lg font-bold text-gray-900">{selectedTask.title}</h3>
            <p className="mt-2 text-sm text-gray-600">{selectedTask.instructions}</p>
            {selectedTask.requires_evidence && (
              <p className="mt-2 rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-700">
                Evidence required: {selectedTask.evidence_instructions}
              </p>
            )}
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
                onClick={() => setSelectedTask(null)}
                className="flex-1 rounded-xl border border-gray-200 py-2.5 text-sm font-medium text-gray-700 hover:bg-gray-50"
              >
                Cancel
              </button>
              <button
                onClick={handleSubmit}
                disabled={submitting}
                className="flex-1 rounded-xl bg-green-600 py-2.5 text-sm font-semibold text-white hover:bg-green-700 disabled:opacity-60"
              >
                {submitting ? 'Submitting…' : 'Submit Task'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
