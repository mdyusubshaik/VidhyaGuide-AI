import { useState } from 'react';
import {
  CheckCircle2,
  AlertTriangle,
  Copy,
  Check,
  Code2,
  ArrowRight,
  RefreshCw,
} from 'lucide-react';
import type { JobMatchResult, LineHelpEntry, ResumeRow } from '../../shared/vgTypes.ts';
import { JobMatchPanel } from './JobMatchPanel.tsx';
import { LineByLineHelpPanel } from './LineByLineHelpPanel.tsx';
import { ProgressPanel } from './ProgressPanel.tsx';

interface ReportTabProps {
  resume: ResumeRow;
  resumeHistory: ResumeRow[];
  onSaveFollowUps: (answers: Record<string, string>, weeklyHours: number) => Promise<void>;
  onSaveJobMatch: (result: JobMatchResult | undefined) => void;
  onSaveLineHelp: (lineId: string, entry: LineHelpEntry) => void;
  onDeleteResume: (resumeId: string) => void;
  onClearHistory: () => void;
  updatingPlan: boolean;
  onGoToQuiz: () => void;
  isDark?: boolean;
}

function ScoreBar({ value, max, label }: { value: number; max: number; label: string }) {
  const pct = max > 0 ? Math.max(0, Math.min(100, Math.round((value / max) * 100))) : 0;
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuenow={value}
      aria-valuemin={0}
      aria-valuemax={max}
      className="h-1.5 w-full rounded-full bg-slate-200 dark:bg-slate-700 overflow-hidden mt-2"
    >
      <div
        className="h-full rounded-full bg-[#6D28D9] dark:bg-violet-400 transition-all duration-300"
        style={{ width: `${pct}%` }}
      />
    </div>
  );
}

export function ReportTab({
  resume,
  resumeHistory,
  onSaveFollowUps,
  onSaveJobMatch,
  onSaveLineHelp,
  onDeleteResume,
  onClearHistory,
  updatingPlan,
  onGoToQuiz,
  isDark = false,
}: ReportTabProps) {
  const [answers, setAnswers] = useState<Record<string, string>>(resume.follow_up_answers || {});
  const [showJson, setShowJson] = useState(false);
  const [copied, setCopied] = useState(false);
  const [copyError, setCopyError] = useState<string | null>(null);

  const b = resume.breakdown;
  const weeklyHours = Math.max(
    1,
    Math.min(60, Number(answers['weekly_study_hours'] || resume.weekly_study_hours || 8) || 8),
  );

  const copyJson = async () => {
    setCopyError(null);
    try {
      if (!navigator.clipboard?.writeText) {
        throw new Error('Clipboard API unavailable.');
      }
      await navigator.clipboard.writeText(JSON.stringify(resume.analysis_json, null, 2));
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
      setCopyError(
        'Could not copy to the clipboard. Your browser or embed may block clipboard access — select the JSON text below and press Ctrl+C / Cmd+C.',
      );
    }
  };

  return (
    <div className="space-y-6">
      {/* Score & Code Breakdown */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-4 bg-[#0F1B3D] text-white rounded-2xl p-6 flex flex-col justify-between space-y-5">
          <div>
            <p className="text-xs font-medium text-violet-300">
              {resume.analysis_json.target_role} · Calculated in code
            </p>
            <div className="flex items-baseline gap-2 mt-2">
              <span className="font-display text-5xl font-bold tabular-nums">{b.total}</span>
              <span className="text-lg text-slate-400 tabular-nums">/ 100</span>
            </div>
            <p className="text-xs text-slate-300 leading-relaxed mt-3">
              Your resume score comes strictly from verified resume quotes and role weights. Quizzes and follow-up answers update your learning plan, never this score.
            </p>
          </div>

          <div className="flex flex-wrap gap-2 pt-3 border-t border-white/15">
            <button
              type="button"
              onClick={() => setShowJson((p) => !p)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/15 text-xs font-medium transition-colors"
            >
              <Code2 className="w-3.5 h-3.5" />
              <span>{showJson ? 'Hide JSON' : 'View strict JSON'}</span>
            </button>
            <button
              type="button"
              onClick={onGoToQuiz}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#6D28D9] hover:bg-[#5B21B6] text-xs font-medium transition-colors"
            >
              <span>Take Skill Check</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        <div className="lg:col-span-8 bg-white rounded-2xl border border-slate-200 p-6 space-y-4">
          <h2 className="font-display text-base font-semibold text-[#0F1B3D]">
            Score Breakdown (Total = {b.total} / 100)
          </h2>
          <div className="divide-y divide-slate-100 text-sm">
            <div className="py-3 first:pt-0 space-y-1">
              <div className="flex items-start justify-between gap-4">
                <div className="min-w-0">
                  <p className="font-medium text-[#0F1B3D]">Role skills (core weigh 2×, supporting 1×)</p>
                  <p className="text-xs text-slate-600 mt-0.5">{b.role_skills.details}</p>
                </div>
                <span className="font-mono font-semibold text-[#0F1B3D] tabular-nums shrink-0">
                  {b.role_skills.score} / 60
                </span>
              </div>
              <ScoreBar value={b.role_skills.score} max={60} label="Role skills score" />
            </div>

            <div className="py-3 space-y-2">
              <div className="flex items-start justify-between gap-4">
                <p className="font-medium text-[#0F1B3D]">Projects and experience</p>
                <span className="font-mono font-semibold text-[#0F1B3D] tabular-nums shrink-0">
                  {b.projects_and_experience.score} / 20
                </span>
              </div>
              <ScoreBar value={b.projects_and_experience.score} max={20} label="Projects and experience score" />
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs">
                <div className="rounded-lg bg-[#F8F9FC] p-2.5 border border-slate-100">
                  <p className="font-mono font-semibold text-[#0F1B3D] tabular-nums">
                    Described: {b.projects_and_experience.described.score}/8
                  </p>
                  <ScoreBar value={b.projects_and_experience.described.score} max={8} label="Projects described score" />
                  <p className="text-slate-600 mt-1.5">{b.projects_and_experience.described.note}</p>
                </div>
                <div className="rounded-lg bg-[#F8F9FC] p-2.5 border border-slate-100">
                  <p className="font-mono font-semibold text-[#0F1B3D] tabular-nums">
                    Measurable: {b.projects_and_experience.measurable_result.score}/7
                  </p>
                  <ScoreBar value={b.projects_and_experience.measurable_result.score} max={7} label="Measurable result score" />
                  <p className="text-slate-600 mt-1.5">{b.projects_and_experience.measurable_result.note}</p>
                </div>
                <div className="rounded-lg bg-[#F8F9FC] p-2.5 border border-slate-100">
                  <p className="font-mono font-semibold text-[#0F1B3D] tabular-nums">
                    Project link: {b.projects_and_experience.link.score}/5
                  </p>
                  <ScoreBar value={b.projects_and_experience.link.score} max={5} label="Project link score" />
                  <p className="text-slate-600 mt-1.5 break-all">{b.projects_and_experience.link.note}</p>
                </div>
              </div>
            </div>

            <div className="py-3 space-y-1">
              <div className="flex items-start justify-between gap-4">
                <div className="min-w-0">
                  <p className="font-medium text-[#0F1B3D]">Education</p>
                  <p className="text-xs text-slate-600 mt-0.5">{b.education.note}</p>
                </div>
                <span className="font-mono font-semibold text-[#0F1B3D] tabular-nums shrink-0">
                  {b.education.score} / 10
                </span>
              </div>
              <ScoreBar value={b.education.score} max={10} label="Education score" />
            </div>

            <div className="py-3 space-y-1">
              <div className="flex items-start justify-between gap-4">
                <div className="min-w-0">
                  <p className="font-medium text-[#0F1B3D]">Contact email</p>
                  <p className="text-xs text-slate-600 mt-0.5">
                    {b.contact_email.value ? `Found: ${b.contact_email.value}` : 'No email address detected.'}
                  </p>
                </div>
                <span className="font-mono font-semibold text-[#0F1B3D] tabular-nums shrink-0">
                  {b.contact_email.score} / 5
                </span>
              </div>
              <ScoreBar value={b.contact_email.score} max={5} label="Contact email score" />
            </div>

            <div className="py-3 last:pb-0 space-y-1">
              <div className="flex items-start justify-between gap-4">
                <div className="min-w-0">
                  <p className="font-medium text-[#0F1B3D]">GitHub / LinkedIn link</p>
                  <p className="text-xs text-slate-600 mt-0.5 break-all">
                    {b.profile_link.value ? `Found: ${b.profile_link.value}` : 'No GitHub or LinkedIn profile link detected.'}
                  </p>
                </div>
                <span className="font-mono font-semibold text-[#0F1B3D] tabular-nums shrink-0">
                  {b.profile_link.score} / 5
                </span>
              </div>
              <ScoreBar value={b.profile_link.score} max={5} label="Profile link score" />
            </div>
          </div>
        </div>
      </section>

      {/* Progress Tracking (Score Over Time & Latest-Two Role Comparison) */}
      <ProgressPanel
        history={resumeHistory}
        activeResumeId={resume.id}
        onDeleteResume={onDeleteResume}
        onClearHistory={onClearHistory}
        isDark={isDark}
      />

      {/* Strict JSON Output */}
      {showJson && (
        <section className="bg-[#0F172A] text-slate-100 rounded-2xl p-5 space-y-3">
          <div className="flex items-center justify-between">
            <p className="text-xs font-mono text-violet-300">Strict Analysis JSON Output</p>
            <button
              type="button"
              onClick={copyJson}
              className="inline-flex items-center gap-1.5 text-xs text-slate-300 hover:text-white"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copied ? 'Copied' : 'Copy JSON'}</span>
            </button>
          </div>
          {copyError && (
            <p
              role="alert"
              className="text-xs text-rose-200 bg-rose-950/60 border border-rose-400/40 rounded-lg px-3 py-2"
            >
              {copyError}
            </p>
          )}
          <pre className="text-xs font-mono overflow-x-auto leading-relaxed">
            {JSON.stringify(resume.analysis_json, null, 2)}
          </pre>
        </section>
      )}

      {/* Matched Skills with Verbatim Proof Quotes */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-8 bg-white rounded-2xl border border-slate-200 p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="font-display text-base font-semibold text-[#0F1B3D]">
              Verified Matched Skills ({resume.verified_matches.length})
            </h3>
            <span className="text-xs text-slate-500">Every quote checked verbatim against resume</span>
          </div>

          {resume.verified_matches.length === 0 ? (
            <p className="text-sm text-slate-500">No target-role skills could be verified from your resume quotes.</p>
          ) : (
            <div className="divide-y divide-slate-100">
              {resume.verified_matches.map((m) => (
                <div key={m.skill} className="py-3 first:pt-0 last:pb-0 space-y-1">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-sm font-semibold text-[#0F1B3D] flex items-center gap-1.5">
                      <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                      {m.skill}
                    </span>
                    <span className="text-xs text-slate-500 tabular-nums">
                      {m.tier === 'core' ? 'Core (2× weight)' : 'Supporting (1× weight)'} ·{' '}
                      <strong className={m.credit_pct === 100 ? 'text-emerald-700' : 'text-amber-700'}>
                        {m.credit_pct}% credit ({m.evidence_type === 'project_or_experience' ? 'project/experience' : 'listed only'})
                      </strong>
                    </span>
                  </div>
                  <p className="text-xs font-mono text-slate-600 bg-[#F8F9FC] px-3 py-2 rounded-lg border border-slate-100">
                    "{m.quote}"
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="lg:col-span-4 space-y-6">
          <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-3">
            <h3 className="font-display text-base font-semibold text-rose-900">
              Missing Role Skills ({resume.analysis_json.missing_skills.length})
            </h3>
            {resume.analysis_json.missing_skills.length === 0 ? (
              <p className="text-sm text-slate-600">All rubric skills for this role are verified.</p>
            ) : (
              <ul className="space-y-1.5 text-sm text-slate-700">
                {resume.analysis_json.missing_skills.map((s) => (
                  <li key={s} className="flex items-center gap-2">
                    <AlertTriangle className="w-3.5 h-3.5 text-rose-600 shrink-0" />
                    <span>{s}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>

          {resume.dropped_claims.length > 0 && (
            <div className="bg-amber-50/70 rounded-2xl border border-amber-200 p-5 space-y-2.5">
              <h3 className="font-display text-sm font-semibold text-amber-950">
                Dropped Non-Verified Claims ({resume.dropped_claims.length})
              </h3>
              <p className="text-xs text-amber-900/80">
                Rejected automatically in code (either negated/aspirational or quote not found verbatim):
              </p>
              <ul className="space-y-2 text-xs text-amber-950">
                {resume.dropped_claims.map((d, idx) => (
                  <li key={idx} className="bg-white/70 rounded-lg p-2.5 border border-amber-200/70">
                    <p className="font-semibold">
                      {d.skill}{' '}
                      <span className="font-normal text-amber-800">
                        ({d.reason === 'negated_or_aspirational' ? 'aspirational / negated' : 'quote unverified'})
                      </span>
                    </p>
                    <p className="font-mono text-[11px] text-slate-600 mt-0.5">"{d.quote}"</p>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </section>

      {/* Specific Suggestions & Career Recommendations */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-6 bg-white rounded-2xl border border-slate-200 p-6 space-y-4">
          <h3 className="font-display text-base font-semibold text-[#0F1B3D]">
            Specific Suggestions
          </h3>
          <div className="divide-y divide-slate-100">
            {resume.detailed_suggestions.map((s, idx) => (
              <div key={idx} className="py-3 first:pt-0 last:pb-0 space-y-1">
                <p className="text-xs font-semibold text-[#6D28D9]">{s.target}</p>
                {s.quote && (
                  <p className="text-[11px] font-mono text-slate-500">Line: "{s.quote}"</p>
                )}
                <p className="text-sm text-slate-700 leading-relaxed">{s.recommendation}</p>
              </div>
            ))}
          </div>
        </div>

        <div className="lg:col-span-6 bg-white rounded-2xl border border-slate-200 p-6 space-y-4">
          <h3 className="font-display text-base font-semibold text-[#0F1B3D]">
            Recommended Career Roles (up to 3)
          </h3>
          <div className="divide-y divide-slate-100">
            {resume.career_recommendations.slice(0, 3).map((rec, idx) => (
              <div key={idx} className="py-3.5 first:pt-0 last:pb-0 space-y-1.5">
                <h4 className="font-display font-semibold text-[#0F1B3D]">
                  0{idx + 1}. {rec.role}
                </h4>
                <p className="text-sm text-slate-700 leading-relaxed">{rec.fit_reason}</p>
                <p className="text-xs text-slate-500">
                  <strong className="text-emerald-700">Strengths:</strong> {rec.key_strengths.join(', ') || '—'} ·{' '}
                  <strong className="text-rose-700">Gaps:</strong> {rec.key_gaps.join(', ') || '—'}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Line-by-Line Resume Help */}
      <LineByLineHelpPanel key={resume.id} resume={resume} onSaveLineHelp={onSaveLineHelp} />

      {/* Job Description Match */}
      <JobMatchPanel key={resume.id} resume={resume} onSaveJobMatch={onSaveJobMatch} />

      {/* Follow-up Questions (affect the Plan, never the resume score) */}
      <section className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4">
        <div>
          <h3 className="font-display text-base font-semibold text-[#0F1B3D]">
            Follow-Up Questions (Tailors Your Learning Plan)
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Answering these adjusts your weekly roadmap and study pace without changing your resume score ({b.total}/100).
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {resume.follow_up_questions.map((fq) => (
            <div key={fq.id} className="space-y-1.5">
              <label htmlFor={`fq-${fq.id}`} className="block text-xs font-semibold text-slate-700">
                {fq.question}
              </label>
              {fq.kind === 'hours' ? (
                <input
                  id={`fq-${fq.id}`}
                  type="number"
                  min={1}
                  max={60}
                  value={answers[fq.id] ?? String(resume.weekly_study_hours || 8)}
                  onChange={(e) => setAnswers((prev) => ({ ...prev, [fq.id]: e.target.value }))}
                  className="w-32 rounded-lg border border-slate-300 px-3 py-2 text-sm tabular-nums"
                />
              ) : (
                <input
                  id={`fq-${fq.id}`}
                  type="text"
                  value={answers[fq.id] ?? ''}
                  placeholder={fq.placeholder}
                  onChange={(e) => setAnswers((prev) => ({ ...prev, [fq.id]: e.target.value }))}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              )}
            </div>
          ))}
        </div>

        <div className="flex justify-end pt-2 border-t border-slate-100">
          <button
            type="button"
            disabled={updatingPlan}
            onClick={() => onSaveFollowUps(answers, weeklyHours)}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#6D28D9] text-white text-sm font-semibold hover:bg-[#5B21B6] disabled:opacity-60 transition-colors"
          >
            <RefreshCw className={`w-4 h-4 ${updatingPlan ? 'animate-spin' : ''}`} />
            <span>{updatingPlan ? 'Updating plan...' : 'Save Answers & Update Plan'}</span>
          </button>
        </div>
      </section>
    </div>
  );
}
