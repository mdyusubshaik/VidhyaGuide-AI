import { useState } from 'react';
import {
  Briefcase,
  CheckCircle2,
  AlertTriangle,
  Loader2,
  Sparkles,
  Trash2,
  RotateCcw,
} from 'lucide-react';
import {
  SAMPLE_JOB_DESCRIPTION,
  type JobMatchResult,
  type ResumeRow,
} from '../../shared/vgTypes.ts';
import { isRateLimitError, vgApi } from '../../services/vgApi.ts';

interface JobMatchPanelProps {
  resume: ResumeRow;
  onSaveJobMatch: (result: JobMatchResult | undefined) => void;
}

export function JobMatchPanel({ resume, onSaveJobMatch }: JobMatchPanelProps) {
  const saved = resume.job_match;
  const [jdText, setJdText] = useState(saved?.job_description ?? '');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [rateLimited, setRateLimited] = useState(false);

  const handleMatch = async () => {
    const trimmed = jdText.trim();
    if (trimmed.length < 20) {
      setError('Paste a full job description (at least 20 characters) before matching.');
      setRateLimited(false);
      return;
    }
    setError(null);
    setRateLimited(false);
    setLoading(true);
    try {
      const { match } = await vgApi.matchJobDescription({
        jobDescription: trimmed,
        resumeText: resume.raw_text,
        extractedResume: resume.extracted_json,
      });
      onSaveJobMatch(match);
    } catch (err) {
      setRateLimited(isRateLimitError(err));
      setError(err instanceof Error ? err.message : 'Unable to match job description.');
    } finally {
      setLoading(false);
    }
  };

  const handleClear = () => {
    setJdText('');
    setError(null);
    setRateLimited(false);
    onSaveJobMatch(undefined);
  };

  return (
    <section className="bg-white rounded-2xl border border-slate-200 p-6 space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="font-display text-base font-semibold text-[#0F1B3D] flex items-center gap-2">
            <Briefcase className="w-4 h-4 text-[#6D28D9]" />
            <span>Job Description Match</span>
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Paste a job post to check which requested skills your resume proves verbatim and which are missing. This does not change your resume score ({resume.breakdown.total}/100).
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setJdText(SAMPLE_JOB_DESCRIPTION);
            setError(null);
          }}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-medium text-[#0F1B3D] hover:bg-slate-50 transition-colors"
        >
          <Sparkles className="w-3.5 h-3.5 text-[#6D28D9]" />
          <span>Try sample JD</span>
        </button>
      </div>

      <div className="space-y-2.5">
        <label htmlFor="jd-textarea" className="sr-only">
          Job description text
        </label>
        <textarea
          id="jd-textarea"
          rows={5}
          value={jdText}
          onChange={(e) => setJdText(e.target.value)}
          placeholder="Paste the job title, required skills, and preferred qualifications here..."
          className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm leading-relaxed focus:outline-none focus:ring-2 focus:ring-[#6D28D9]/30 focus:border-[#6D28D9]"
        />
        {error && (
          <div
            role="alert"
            className={`flex flex-wrap items-center justify-between gap-2 text-xs rounded-lg px-3 py-2 border ${
              rateLimited
                ? 'text-amber-900 bg-amber-50 border-amber-200'
                : 'text-rose-700 bg-rose-50 border-rose-200'
            }`}
          >
            <span>{error}</span>
            {rateLimited && (
              <button
                type="button"
                disabled={loading}
                onClick={handleMatch}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-[#6D28D9] text-white font-semibold hover:bg-[#5B21B6] disabled:opacity-60 shrink-0"
              >
                <RotateCcw className="w-3 h-3" />
                <span>Retry</span>
              </button>
            )}
          </div>
        )}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs text-slate-500">
            Required skills weigh 2×, preferred skills weigh 1× · calculated in code
          </span>
          <div className="flex items-center gap-2">
            {(jdText || saved) && (
              <button
                type="button"
                disabled={loading}
                onClick={handleClear}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 text-xs font-medium text-slate-600 hover:text-slate-900 hover:bg-slate-50 disabled:opacity-50"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Clear</span>
              </button>
            )}
            <button
              type="button"
              disabled={loading || jdText.trim().length < 20}
              onClick={handleMatch}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#0F1B3D] text-white text-xs font-semibold hover:bg-[#1A2B5C] disabled:opacity-60 transition-colors"
            >
              {loading ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Briefcase className="w-3.5 h-3.5" />
              )}
              <span>{loading ? 'Matching skills...' : 'Match Resume to Job'}</span>
            </button>
          </div>
        </div>
      </div>

      {saved && (
        <div className="pt-4 border-t border-slate-100 space-y-5">
          {/* Score Summary Row */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-[#F8F9FC] rounded-xl p-4 border border-slate-200/80">
            <div className="space-y-0.5">
              <p className="text-xs font-medium text-[#6D28D9]">Match result for</p>
              <h4 className="font-display text-sm font-semibold text-[#0F1B3D]">
                {saved.job_title}
              </h4>
              <p className="text-xs text-slate-600 tabular-nums">
                {saved.proven_count} of {saved.total_skills} JD skills proven · Required:{' '}
                {saved.required_proven}/{saved.required_total}
              </p>
            </div>
            <div className="flex items-baseline gap-1 shrink-0">
              <span className="font-display text-3xl font-bold text-[#0F1B3D] tabular-nums">
                {saved.match_score}%
              </span>
              <span className="text-xs text-slate-500">match</span>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            {/* Proven Skills */}
            <div className="space-y-3">
              <h5 className="text-sm font-semibold text-[#0F1B3D] flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>Proven by Resume ({saved.proven_skills.length})</span>
              </h5>
              {saved.proven_skills.length === 0 ? (
                <p className="text-xs text-slate-500">
                  No skills from this job description were proven verbatim on your resume.
                </p>
              ) : (
                <div className="divide-y divide-slate-100 rounded-xl border border-slate-200 p-3 space-y-3">
                  {saved.proven_skills.map((item) => (
                    <div key={item.skill} className="pt-3 first:pt-0 space-y-1">
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                        <span className="font-semibold text-[#0F1B3D]">{item.skill}</span>
                        <span className="text-slate-500">
                          {item.importance === 'required' ? 'Required (2×)' : 'Preferred (1×)'} ·{' '}
                          <strong className={item.evidence_type === 'project_or_experience' ? 'text-emerald-700' : 'text-amber-700'}>
                            {item.evidence_type === 'project_or_experience' ? 'project/exp' : 'listed only'}
                          </strong>
                        </span>
                      </div>
                      {item.resume_quote && (
                        <p className="text-[11px] font-mono text-slate-600 bg-[#F8F9FC] rounded-lg px-2.5 py-1.5 border border-slate-100">
                          Resume: "{item.resume_quote}"
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Missing Skills */}
            <div className="space-y-3">
              <h5 className="text-sm font-semibold text-rose-900 flex items-center gap-1.5">
                <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
                <span>Missing / Not Proven ({saved.missing_skills.length})</span>
              </h5>
              {saved.missing_skills.length === 0 ? (
                <p className="text-xs text-emerald-700">
                  Every extracted skill from this job post is proven on your resume.
                </p>
              ) : (
                <div className="divide-y divide-slate-100 rounded-xl border border-rose-200/80 bg-rose-50/30 p-3 space-y-3">
                  {saved.missing_skills.map((item) => (
                    <div key={item.skill} className="pt-3 first:pt-0 space-y-1">
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                        <span className="font-semibold text-rose-950">{item.skill}</span>
                        <span className="text-rose-800/80">
                          {item.importance === 'required' ? 'Required (2×)' : 'Preferred (1×)'}
                        </span>
                      </div>
                      <p className="text-[11px] font-mono text-slate-600 bg-white rounded-lg px-2.5 py-1.5 border border-rose-100">
                        Job post: "{item.jd_quote}"
                      </p>
                      {item.negated_note && (
                        <p className="text-[11px] text-amber-800 bg-amber-50 rounded-lg px-2.5 py-1.5 border border-amber-200/70">
                          {item.negated_note}
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {saved.dropped_jd_claims.length > 0 && (
            <p className="text-[11px] text-slate-500">
              {saved.dropped_jd_claims.length} unverified skill extraction(s) were ignored automatically because their quote was not found verbatim in the pasted job post.
            </p>
          )}
        </div>
      )}
    </section>
  );
}
