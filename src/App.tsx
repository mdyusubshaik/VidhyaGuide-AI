import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import {
  Home,
  FileText,
  ClipboardCheck,
  Map as MapIcon,
  MessageSquareText,
  Mic,
  GraduationCap,
  Upload,
  Sun,
  Moon,
  RotateCcw,
} from 'lucide-react';
import {
  ROLE_RUBRICS,
  type InterviewSessionRecord,
  type InterviewTurn,
  type JobMatchResult,
  type LineHelpEntry,
  type MentorMessageRow,
  type QuizResult,
  type ResumeRow,
  type RoadmapRow,
  type StudentRow,
  type VgRole,
} from './shared/vgTypes.ts';
import { vgStorage } from './services/vgStorage.ts';
import { isRateLimitError, vgApi } from './services/vgApi.ts';
import { matchTrustedResources } from './services/vgResources.ts';
import { IntakeView } from './components/vg/IntakeView.tsx';
import { DashboardTab, type WorkspaceTabKey } from './components/vg/DashboardTab.tsx';
import { ReportTab } from './components/vg/ReportTab.tsx';
import { SkillCheckTab } from './components/vg/SkillCheckTab.tsx';
import { PlanTab } from './components/vg/PlanTab.tsx';
import { MentorTab } from './components/vg/MentorTab.tsx';
import { InterviewTab } from './components/vg/InterviewTab.tsx';
import { DownloadPdfMenu } from './components/vg/DownloadPdfMenu.tsx';
import { NoticeBanner, type NoticeState } from './components/ui/NoticeBanner.tsx';

type TabKey = WorkspaceTabKey;

const THEME_STORAGE_KEY = 'vidyaguide_theme';

const TABS: Array<{ id: TabKey; label: string; icon: typeof FileText }> = [
  { id: 'home', label: 'Home', icon: Home },
  { id: 'report', label: 'Report', icon: FileText },
  { id: 'quiz', label: 'Skill Check', icon: ClipboardCheck },
  { id: 'plan', label: 'Plan', icon: MapIcon },
  { id: 'mentor', label: 'Mentor', icon: MessageSquareText },
  { id: 'interview', label: 'Interview', icon: Mic },
];

export default function App() {
  const [student, setStudent] = useState<StudentRow | null>(null);
  const [resume, setResume] = useState<ResumeRow | null>(null);
  const [resumeHistory, setResumeHistory] = useState<ResumeRow[]>([]);
  const [roadmap, setRoadmap] = useState<RoadmapRow[]>([]);
  const [mentorMessages, setMentorMessages] = useState<MentorMessageRow[]>([]);
  const [interviewTurns, setInterviewTurns] = useState<InterviewTurn[]>([]);
  const [interviewSessions, setInterviewSessions] = useState<InterviewSessionRecord[]>([]);

  const [activeTab, setActiveTab] = useState<TabKey>('home');
  const [editingIntake, setEditingIntake] = useState(false);
  const [analyzing, setAnalyzing] = useState(false);
  const [updatingPlan, setUpdatingPlan] = useState(false);
  const [aiConfigured, setAiConfigured] = useState(true);
  const [notice, setNotice] = useState<NoticeState | null>(null);
  const [rateLimitBanner, setRateLimitBanner] = useState<{
    message: string;
    retry: () => void;
  } | null>(null);
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const [isDark, setIsDark] = useState<boolean>(() => {
    try {
      return window.localStorage.getItem(THEME_STORAGE_KEY) === 'dark';
    } catch {
      return false;
    }
  });

  useEffect(() => {
    document.documentElement.classList.toggle('dark', isDark);
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, isDark ? 'dark' : 'light');
    } catch {
      // ignore storage errors
    }
  }, [isDark]);

  const handleTabKeyDown = (e: KeyboardEvent<HTMLButtonElement>, index: number) => {
    let nextIndex: number | null = null;
    if (e.key === 'ArrowRight') nextIndex = (index + 1) % TABS.length;
    else if (e.key === 'ArrowLeft') nextIndex = (index - 1 + TABS.length) % TABS.length;
    else if (e.key === 'Home') nextIndex = 0;
    else if (e.key === 'End') nextIndex = TABS.length - 1;
    if (nextIndex !== null) {
      e.preventDefault();
      const targetTab = TABS[nextIndex];
      setActiveTab(targetTab.id);
      tabRefs.current[nextIndex]?.focus();
    }
  };

  useEffect(() => {
    const savedStudent = vgStorage.getActiveStudent();
    if (savedStudent) {
      setStudent(savedStudent);
      const history = vgStorage.getResumeHistory(savedStudent.id);
      setResumeHistory(history);
      setResume(history.length ? history[history.length - 1] : null);
      setRoadmap(vgStorage.getRoadmaps(savedStudent.id));
      setMentorMessages(vgStorage.getMentorMessages(savedStudent.id));
      setInterviewTurns(
        vgStorage.getInterviewTurns(savedStudent.id).map(({ student_id: _, ...rest }) => rest),
      );
      setInterviewSessions(vgStorage.getInterviewSessions(savedStudent.id));
    }
    vgApi
      .checkHealth()
      .then((h) => setAiConfigured(h.aiConfigured))
      .catch(() => {});
  }, []);

  const handleAnalyze = async (payload: {
    student: { name: string; branch: string; year: string; target_role: VgRole };
    fileName: string;
    resumeText: string;
  }) => {
    setNotice(null);
    setRateLimitBanner(null);
    setAnalyzing(true);
    try {
      const savedStudent = vgStorage.saveStudent({
        id: student?.id,
        ...payload.student,
      });

      const res = await vgApi.analyzeResume({
        resumeText: payload.resumeText,
        targetRole: savedStudent.target_role,
        student: {
          name: savedStudent.name,
          branch: savedStudent.branch,
          year: savedStudent.year,
        },
      });

      const resumeRow: ResumeRow = {
        id: `res_${Date.now()}`,
        student_id: savedStudent.id,
        file_name: payload.fileName,
        raw_text: payload.resumeText,
        extracted_json: res.extracted_json,
        score: res.score,
        analysis_json: res.analysis_json,
        breakdown: res.breakdown,
        verified_matches: res.verified_matches,
        dropped_claims: res.dropped_claims,
        detailed_suggestions: res.detailed_suggestions,
        follow_up_questions: res.follow_up_questions,
        follow_up_answers: { weekly_study_hours: '8' },
        weekly_study_hours: 8,
        career_recommendations: res.career_recommendations,
        analyzed_at: new Date().toISOString(),
      };
      vgStorage.saveResume(resumeRow);
      setResumeHistory(vgStorage.getResumeHistory(savedStudent.id));

      // Seed saved browser-storage roadmaps table directly from the strict analysis JSON
      const initialWeeks: RoadmapRow[] = res.analysis_json.roadmap.map((w) => {
        const resMatch = matchTrustedResources(w.topic, 2);
        const isMissing = res.analysis_json.missing_skills.some(
          (ms) => w.topic.toLowerCase().includes(ms.toLowerCase()) || ms.toLowerCase().includes(w.topic.toLowerCase()),
        );
        return {
          id: `rm_${savedStudent.id}_w${w.week}_${Date.now()}`,
          student_id: savedStudent.id,
          week: w.week,
          topic: w.topic,
          why_included: isMissing
            ? `Covers a missing ${savedStudent.target_role} role skill from your resume report.`
            : `Builds core readiness for the ${savedStudent.target_role} target role.`,
          mini_project: `Build a small practice demo applying ${w.topic} and push it to GitHub.`,
          milestone: `Complete practical exercise covering ${w.topic}`,
          tasks: [`Study core concepts of ${w.topic}`, `Build a small demo applying ${w.topic}`],
          estimated_hours: 8,
          status: 'pending',
          resources: resMatch.resources,
          search_phrase: resMatch.search_phrase,
        };
      });
      vgStorage.replaceRoadmaps(savedStudent.id, initialWeeks);

      setStudent(savedStudent);
      setResume(resumeRow);
      setRoadmap(initialWeeks);
      setEditingIntake(false);
      setActiveTab('home');
      setNotice({
        type: 'success',
        message: `Resume verified and scored (${res.score}/100) for ${savedStudent.target_role}.`,
      });
    } catch (err) {
      if (isRateLimitError(err)) {
        setRateLimitBanner({
          message: err.message,
          retry: () => handleAnalyze(payload),
        });
        return;
      }
      setNotice({
        type: 'error',
        message: err instanceof Error ? err.message : 'Unable to analyze resume.',
      });
    } finally {
      setAnalyzing(false);
    }
  };

  const regeneratePlan = async (
    currentResume: ResumeRow,
    currentStudent: StudentRow,
    weeksCount: number,
    overrideWeeklyHours?: number,
  ) => {
    setNotice(null);
    setRateLimitBanner(null);
    setUpdatingPlan(true);
    try {
      const effectiveHours = overrideWeeklyHours
        ? Math.max(1, Math.min(60, overrideWeeklyHours))
        : currentResume.weekly_study_hours || 8;

      // Save updated study hours preference on resume row without changing score
      let resumeToUse = currentResume;
      if (effectiveHours !== currentResume.weekly_study_hours) {
        resumeToUse = {
          ...currentResume,
          weekly_study_hours: effectiveHours,
          follow_up_answers: {
            ...currentResume.follow_up_answers,
            weekly_study_hours: String(effectiveHours),
          },
        };
        syncUpdatedResume(resumeToUse);
      }

      const doneWeeks = roadmap
        .filter((w) => w.status === 'done')
        .sort((a, b) => a.week - b.week);
      const pendingTarget = Math.max(2, weeksCount - doneWeeks.length);

      // Compute untested rubric skills explicitly so they are never treated as weak or strong
      const testedSet = new Set([
        ...(resumeToUse.quiz_result?.weak_topics ?? []),
        ...(resumeToUse.quiz_result?.strong_topics ?? []),
        ...Object.keys(resumeToUse.quiz_result?.skill_levels ?? {}),
      ]);
      const untestedSkills = (ROLE_RUBRICS[currentStudent.target_role] ?? [])
        .map((s) => s.name)
        .filter((name) => !testedSet.has(name));

      const res = await vgApi.generatePlan({
        targetRole: currentStudent.target_role,
        weeklyHours: effectiveHours,
        matchedSkills: resumeToUse.analysis_json.matched_skills,
        missingSkills: resumeToUse.analysis_json.missing_skills,
        followUpAnswers: resumeToUse.follow_up_answers,
        weakQuizTopics: resumeToUse.quiz_result?.weak_topics ?? [],
        strongQuizTopics: resumeToUse.quiz_result?.strong_topics ?? [],
        untestedQuizTopics: resumeToUse.quiz_result ? untestedSkills : [],
        completedTopics: doneWeeks.map((w) => w.topic),
        weeksCount: Math.max(4, pendingTarget),
      });

      const usedWeekNumbers = new Set(doneWeeks.map((w) => w.week));
      const newPending: RoadmapRow[] = [];
      let candidateWeek = 1;
      for (const w of res.weeks.slice(0, pendingTarget)) {
        while (usedWeekNumbers.has(candidateWeek)) {
          candidateWeek += 1;
        }
        usedWeekNumbers.add(candidateWeek);
        newPending.push({
          id: `rm_${currentStudent.id}_w${candidateWeek}_${Date.now()}`,
          student_id: currentStudent.id,
          week: candidateWeek,
          topic: w.topic,
          why_included: w.why_included,
          mini_project: w.mini_project,
          milestone: w.milestone,
          tasks: w.tasks,
          estimated_hours: w.estimated_hours,
          status: 'pending',
          resources: w.resources,
          search_phrase: w.search_phrase,
        });
      }

      const mergedRows = [...doneWeeks, ...newPending].sort((a, b) => a.week - b.week);
      vgStorage.replaceRoadmaps(currentStudent.id, mergedRows);
      setRoadmap(mergedRows);
      setActiveTab('plan');
      setNotice({
        type: 'success',
        message:
          doneWeeks.length > 0
            ? `Rebuilt pending weeks for ~${effectiveHours} hrs/week while keeping ${doneWeeks.length} completed week${doneWeeks.length === 1 ? '' : 's'}. Your resume score is unchanged.`
            : `Learning plan updated for ~${effectiveHours} hrs/week. Your resume score is unchanged.`,
      });
    } catch (err) {
      if (isRateLimitError(err)) {
        setRateLimitBanner({
          message: err.message,
          retry: () => regeneratePlan(currentResume, currentStudent, weeksCount, overrideWeeklyHours),
        });
        return;
      }
      setNotice({
        type: 'error',
        message: err instanceof Error ? err.message : 'Failed to update learning plan.',
      });
    } finally {
      setUpdatingPlan(false);
    }
  };

  const handleReschedulePlan = (currentWeek: number) => {
    if (!student) return;
    const startWeek = Math.max(1, Math.floor(currentWeek));
    const doneWeeks = roadmap
      .filter((w) => w.status === 'done')
      .sort((a, b) => a.week - b.week);
    const pendingWeeks = roadmap
      .filter((w) => w.status !== 'done')
      .sort((a, b) => a.week - b.week);

    if (pendingWeeks.length === 0) return;

    const occupied = new Set(doneWeeks.map((w) => w.week));
    let cursor = startWeek;
    const movedPending: RoadmapRow[] = pendingWeeks.map((w) => {
      while (occupied.has(cursor)) {
        cursor += 1;
      }
      occupied.add(cursor);
      const next = { ...w, week: cursor };
      cursor += 1;
      return next;
    });

    const merged = [...doneWeeks, ...movedPending].sort((a, b) => a.week - b.week);
    vgStorage.replaceRoadmaps(student.id, merged);
    setRoadmap(merged);
    setNotice({
      type: 'success',
      message: `Moved ${movedPending.length} unfinished week${movedPending.length === 1 ? '' : 's'} forward starting at Week ${movedPending[0]?.week}. Completed weeks stayed unchanged.`,
    });
  };

  const syncUpdatedResume = (updatedResume: ResumeRow) => {
    vgStorage.saveResume(updatedResume);
    setResume(updatedResume);
    setResumeHistory((prev) =>
      prev.map((r) => (r.id === updatedResume.id ? updatedResume : r)),
    );
  };

  const handleSaveFollowUps = async (answers: Record<string, string>, weeklyHours: number) => {
    if (!resume || !student) return;
    const updatedResume: ResumeRow = {
      ...resume,
      follow_up_answers: answers,
      weekly_study_hours: weeklyHours,
    };
    syncUpdatedResume(updatedResume);
    await regeneratePlan(updatedResume, student, Math.max(4, Math.min(12, roadmap.length || 6)));
  };

  const handleQuizComplete = (result: QuizResult) => {
    if (!resume) return;
    syncUpdatedResume({ ...resume, quiz_result: result });
  };

  const handleToggleReportQuestion = (questionKey: string) => {
    if (!resume?.quiz_result) return;
    const current = new Set(resume.quiz_result.reported_question_ids ?? []);
    if (current.has(questionKey)) current.delete(questionKey);
    else current.add(questionKey);
    syncUpdatedResume({
      ...resume,
      quiz_result: {
        ...resume.quiz_result,
        reported_question_ids: Array.from(current),
      },
    });
  };

  const handleSaveJobMatch = (result: JobMatchResult | undefined) => {
    if (!resume) return;
    syncUpdatedResume({ ...resume, job_match: result });
  };

  const handleSaveLineHelp = (lineId: string, entry: LineHelpEntry) => {
    if (!resume) return;
    syncUpdatedResume({
      ...resume,
      line_help: {
        ...(resume.line_help ?? {}),
        [lineId]: entry,
      },
    });
  };

  const handleDeleteResume = (resumeId: string) => {
    if (!student) return;
    const remaining = vgStorage.deleteResume(student.id, resumeId);
    setResumeHistory(remaining);
    if (resume?.id === resumeId) {
      const next = remaining.length ? remaining[remaining.length - 1] : null;
      setResume(next);
      if (!next) {
        setEditingIntake(true);
      }
    }
    setNotice({ type: 'success', message: 'Removed saved resume upload from history.' });
  };

  const handleClearHistory = () => {
    if (!student) return;
    vgStorage.clearResumeHistory(student.id);
    setResumeHistory([]);
    setResume(null);
    setEditingIntake(true);
    setNotice({ type: 'success', message: 'Cleared all saved resume upload history.' });
  };

  const handleToggleDone = (roadmapId: string) => {
    const updated = vgStorage.toggleRoadmapStatus(roadmapId);
    setRoadmap(updated);
  };

  const handleAppendMentor = (msg: MentorMessageRow) => {
    setMentorMessages(vgStorage.appendMentorMessage(msg));
  };

  const handleClearMentor = () => {
    if (!student) return;
    vgStorage.clearMentorMessages(student.id);
    setMentorMessages([]);
  };

  const handleSaveInterviewTurns = (turns: InterviewTurn[]) => {
    if (!student) return;
    vgStorage.saveInterviewTurns(student.id, turns);
    setInterviewTurns(turns);
  };

  const handleSaveInterviewSession = (session: InterviewSessionRecord) => {
    setInterviewSessions(vgStorage.saveInterviewSession(session));
  };

  const handleDeleteInterviewSession = (sessionId: string) => {
    if (!student) return;
    setInterviewSessions(vgStorage.deleteInterviewSession(student.id, sessionId));
  };

  const handleClearInterviewSessions = () => {
    if (!student) return;
    vgStorage.clearInterviewSessions(student.id);
    setInterviewSessions([]);
  };

  const showWorkspace = Boolean(student && resume && !editingIntake);

  return (
    <div className="min-h-screen bg-[#F8F9FC] dark:bg-[#0B1120] text-[#0F172A] dark:text-slate-100 flex flex-col overflow-x-hidden">
      {/* Clean 1-row Header */}
      <header className="sticky top-0 z-30 bg-white/95 dark:bg-[#0F172A]/95 backdrop-blur border-b border-slate-200 dark:border-slate-800">
        <div className="max-w-[1160px] mx-auto px-3 sm:px-6 h-16 flex items-center justify-between gap-2 sm:gap-4">
          <button
            type="button"
            onClick={() => {
              if (showWorkspace) setActiveTab('home');
            }}
            className="flex items-center gap-2 min-w-0 rounded-lg shrink-0"
            aria-label="VidyaGuide home"
          >
            <div className="w-8 h-8 rounded-lg bg-[#0F1B3D] dark:bg-[#6D28D9] text-white flex items-center justify-center shrink-0">
              <GraduationCap className="w-4 h-4" />
            </div>
            <span className="font-display font-bold text-sm sm:text-base tracking-tight text-[#0F1B3D] dark:text-white whitespace-nowrap">
              VidyaGuide
            </span>
          </button>

          {showWorkspace && student && (
            <div className="hidden lg:flex items-center gap-2 text-xs text-slate-600 truncate min-w-0">
              <span className="font-medium text-[#0F1B3D]">{student.name}</span>
              <span aria-hidden="true">·</span>
              <span>{student.branch}</span>
              <span aria-hidden="true">·</span>
              <span>{student.year}</span>
              <span aria-hidden="true">·</span>
              <span className="font-medium text-[#6D28D9]">{student.target_role}</span>
            </div>
          )}

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setIsDark((prev) => !prev)}
              aria-pressed={isDark}
              aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
              title={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
              className="inline-flex items-center justify-center w-9 h-9 rounded-lg border border-slate-300 bg-white text-[#0F1B3D] hover:bg-slate-50 shrink-0"
            >
              {isDark ? <Sun className="w-4 h-4 text-amber-300" /> : <Moon className="w-4 h-4" />}
            </button>

            {showWorkspace && student && resume && (
              <>
                <DownloadPdfMenu
                  student={student}
                  resume={resume}
                  roadmap={roadmap}
                  onNotice={setNotice}
                />
                <button
                  type="button"
                  onClick={() => setEditingIntake(true)}
                  aria-label="Upload new resume"
                  className="inline-flex items-center gap-1.5 px-2.5 sm:px-3.5 py-2 rounded-lg border border-slate-300 bg-white text-xs font-medium text-[#0F1B3D] hover:bg-slate-50 whitespace-nowrap shrink-0"
                >
                  <Upload className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">New Resume</span>
                </button>
              </>
            )}
          </div>
        </div>
      </header>

      {!aiConfigured && (
        <div className="bg-amber-50 border-b border-amber-200 px-4 py-2 text-center text-xs text-amber-900">
          GEMINI_API_KEY is not configured on the server. Add it in the Secrets panel to run resume extraction, quizzes, plans, mentoring, and interviews.
        </div>
      )}

      {!showWorkspace ? (
        <main className="flex-1">
          {rateLimitBanner && (
            <div className="max-w-[1160px] mx-auto px-4 sm:px-6 pt-6">
              <div
                role="alert"
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-950"
              >
                <span className="leading-relaxed">
                  <strong>Please wait a moment.</strong> {rateLimitBanner.message} Your typed details were kept.
                </span>
                <button
                  type="button"
                  disabled={analyzing}
                  onClick={rateLimitBanner.retry}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#6D28D9] text-white font-semibold hover:bg-[#5B21B6] disabled:opacity-60 shrink-0"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Retry</span>
                </button>
              </div>
            </div>
          )}
          {notice && (
            <div className="max-w-[1160px] mx-auto px-4 sm:px-6 pt-6">
              <NoticeBanner notice={notice} onDismiss={() => setNotice(null)} />
            </div>
          )}
          <IntakeView
            initialStudent={student}
            analyzing={analyzing}
            onAnalyze={handleAnalyze}
            onCancel={student && resume ? () => setEditingIntake(false) : undefined}
          />
        </main>
      ) : (
        <main className="flex-1 max-w-[1160px] w-full mx-auto px-3 sm:px-6 py-5 sm:py-6 space-y-6 min-w-0">
          {/* Mobile-friendly Keyboard-navigable Tab Bar */}
          <nav
            role="tablist"
            aria-label="VidyaGuide workspace sections"
            className="flex items-center gap-1 p-1 bg-slate-200/70 rounded-xl overflow-x-auto"
          >
            {TABS.map(({ id, label, icon: Icon }, idx) => {
              const active = activeTab === id;
              return (
                <button
                  key={id}
                  ref={(el) => {
                    tabRefs.current[idx] = el;
                  }}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  tabIndex={active ? 0 : -1}
                  onKeyDown={(e) => handleTabKeyDown(e, idx)}
                  onClick={() => setActiveTab(id)}
                  className={`flex-1 min-w-fit inline-flex items-center justify-center gap-1.5 sm:gap-2 px-3 sm:px-4 py-2.5 rounded-lg text-xs sm:text-sm font-medium transition-colors whitespace-nowrap shrink-0 ${
                    active
                      ? 'bg-white text-[#0F1B3D] shadow-sm'
                      : 'text-slate-600 hover:text-[#0F1B3D]'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span>{label}</span>
                </button>
              );
            })}
          </nav>

          {rateLimitBanner && (
            <div
              role="alert"
              className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-950"
            >
              <span className="leading-relaxed">
                <strong>Please wait a moment.</strong> {rateLimitBanner.message}
              </span>
              <button
                type="button"
                disabled={updatingPlan || analyzing}
                onClick={rateLimitBanner.retry}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#6D28D9] text-white font-semibold hover:bg-[#5B21B6] disabled:opacity-60 shrink-0"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Retry</span>
              </button>
            </div>
          )}

          <NoticeBanner notice={notice} onDismiss={() => setNotice(null)} />

          {student && resume && activeTab === 'home' && (
            <DashboardTab
              student={student}
              resume={resume}
              roadmap={roadmap}
              interviewSessions={interviewSessions}
              onNavigate={setActiveTab}
            />
          )}

          {student && resume && activeTab === 'report' && (
            <ReportTab
              key={resume.id}
              resume={resume}
              resumeHistory={resumeHistory}
              onSaveFollowUps={handleSaveFollowUps}
              onSaveJobMatch={handleSaveJobMatch}
              onSaveLineHelp={handleSaveLineHelp}
              onDeleteResume={handleDeleteResume}
              onClearHistory={handleClearHistory}
              updatingPlan={updatingPlan}
              onGoToQuiz={() => setActiveTab('quiz')}
              isDark={isDark}
            />
          )}

          {student && resume && activeTab === 'quiz' && (
            <SkillCheckTab
              key={resume.id}
              resume={resume}
              onQuizComplete={handleQuizComplete}
              onToggleReportQuestion={handleToggleReportQuestion}
              onUpdatePlanFromQuiz={() =>
                regeneratePlan(resume, student, Math.max(4, Math.min(12, roadmap.length || 6)))
              }
              updatingPlan={updatingPlan}
            />
          )}

          {student && resume && activeTab === 'plan' && (
            <PlanTab
              key={resume.id}
              resume={resume}
              roadmap={roadmap}
              onToggleDone={handleToggleDone}
              onRegenerate={(weeks, hours) => regeneratePlan(resume, student, weeks, hours)}
              onReschedule={handleReschedulePlan}
              updating={updatingPlan}
            />
          )}

          {student && resume && activeTab === 'mentor' && (
            <MentorTab
              key={resume.id}
              student={student}
              resume={resume}
              roadmap={roadmap}
              messages={mentorMessages}
              onAppend={handleAppendMentor}
              onClear={handleClearMentor}
            />
          )}

          {student && resume && activeTab === 'interview' && (
            <InterviewTab
              key={resume.id}
              studentId={student.id}
              resume={resume}
              sessions={interviewSessions}
              onSaveSession={handleSaveInterviewSession}
              onDeleteSession={handleDeleteInterviewSession}
              onClearSessions={handleClearInterviewSessions}
              turns={interviewTurns}
              onSaveTurns={handleSaveInterviewTurns}
            />
          )}
        </main>
      )}
    </div>
  );
}
