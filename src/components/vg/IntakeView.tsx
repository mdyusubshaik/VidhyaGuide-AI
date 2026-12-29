import React, { useRef, useState } from 'react';
import { Upload, FileText, Sparkles, ArrowRight, ShieldCheck } from 'lucide-react';
import {
  SAMPLE_RESUME_TEXT,
  SAMPLE_STUDENT,
  VG_ROLES,
  VG_YEARS,
  type VgRole,
} from '../../shared/vgTypes.ts';
import { vgApi } from '../../services/vgApi.ts';
import { NoticeBanner, type NoticeState } from '../ui/NoticeBanner.tsx';
import { FallbackImage } from '../ui/FallbackImage.tsx';

interface IntakeViewProps {
  initialStudent?: { name: string; branch: string; year: string; target_role: VgRole } | null;
  analyzing: boolean;
  onAnalyze: (payload: {
    student: { name: string; branch: string; year: string; target_role: VgRole };
    fileName: string;
    resumeText: string;
  }) => void;
  onCancel?: () => void;
}

export function IntakeView({ initialStudent, analyzing, onAnalyze, onCancel }: IntakeViewProps) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [name, setName] = useState(initialStudent?.name || '');
  const [branch, setBranch] = useState(initialStudent?.branch || '');
  const [year, setYear] = useState(initialStudent?.year || '3rd Year');
  const [targetRole, setTargetRole] = useState<VgRole>(initialStudent?.target_role || 'Full Stack');
  const [fileName, setFileName] = useState('');
  const [resumeText, setResumeText] = useState('');
  const [extracting, setExtracting] = useState(false);
  const [notice, setNotice] = useState<NoticeState | null>(null);

  const handleFileSelect = async (file: File | undefined) => {
    if (!file) return;
    setNotice(null);
    const ext = file.name.split('.').pop()?.toLowerCase();
    if (!ext || !['pdf', 'docx', 'txt'].includes(ext)) {
      setNotice({ type: 'error', message: 'Please upload a PDF (.pdf), Word (.docx), or text (.txt) file.' });
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setNotice({ type: 'error', message: 'File size must be 5 MB or smaller.' });
      return;
    }

    setExtracting(true);
    try {
      const res = await vgApi.extractFile(file);
      setFileName(res.fileName);
      setResumeText(res.text);
      setNotice({ type: 'success', message: `Extracted text from ${res.fileName}. Click Analyze Resume to continue.` });
    } catch (err) {
      setNotice({
        type: 'error',
        message: err instanceof Error ? err.message : 'Unable to extract text from that file.',
      });
    } finally {
      setExtracting(false);
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  const handleSample = () => {
    setName(SAMPLE_STUDENT.name);
    setBranch(SAMPLE_STUDENT.branch);
    setYear(SAMPLE_STUDENT.year);
    setTargetRole(SAMPLE_STUDENT.target_role);
    setFileName('ananya_rao_sample_resume.txt');
    setResumeText(SAMPLE_RESUME_TEXT);
    setNotice({
      type: 'success',
      message: 'Sample resume loaded (includes intentional "Want to learn React" and "No experience in Docker" lines so you can verify strict quote checking).',
    });
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setNotice(null);
    if (!name.trim()) {
      setNotice({ type: 'error', message: 'Please enter your name.' });
      return;
    }
    if (!branch.trim()) {
      setNotice({ type: 'error', message: 'Please enter your branch or major.' });
      return;
    }
    if (resumeText.trim().length < 30) {
      setNotice({ type: 'error', message: 'Please upload a resume (PDF, DOCX, or TXT), paste text, or click Try sample resume.' });
      return;
    }
    onAnalyze({
      student: { name: name.trim(), branch: branch.trim(), year, target_role: targetRole },
      fileName: fileName || 'pasted_resume.txt',
      resumeText: resumeText.trim(),
    });
  };

  return (
    <div className="max-w-[1160px] mx-auto px-4 sm:px-6 py-8 sm:py-12 space-y-8">
      {/* Compact Hero Split */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
        <div className="lg:col-span-7 flex flex-col justify-center space-y-4">
          <p className="text-sm font-medium text-[#6D28D9]">
            {onCancel ? 'Upload an updated resume' : 'Welcome to VidyaGuide'}
          </p>
          <h1
            className="font-display font-bold tracking-tight text-[#0F1B3D] leading-[1.08]"
            style={{ fontSize: 'clamp(1.75rem, 3.8vw, 3.1rem)', textWrap: 'balance' }}
          >
            {onCancel
              ? 'Re-score your updated resume and track your progress.'
              : 'Honest resume scoring and a study plan built from your actual work.'}
          </h1>
          <p className="text-sm sm:text-[15.5px] text-slate-600 leading-relaxed max-w-[56ch]">
            {onCancel
              ? 'Your previous uploads stay saved for comparison. Every matched skill is re-checked verbatim against your new resume in code.'
              : 'No resume analyzed yet. Upload your PDF, DOCX, or TXT resume below — or click Try sample resume to fill everything in one click and explore the dashboard.'}
          </p>
          <div className="flex flex-wrap items-center gap-3 pt-1">
            <button
              type="button"
              onClick={handleSample}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#6D28D9] text-white text-sm font-semibold hover:bg-[#5B21B6] transition-colors whitespace-nowrap"
            >
              <Sparkles className="w-4 h-4" />
              <span>Try sample resume</span>
            </button>
            <div className="flex items-center gap-1.5 text-xs text-slate-500">
              <ShieldCheck className="w-4 h-4 text-slate-400 shrink-0" />
              <span>Resume text treated strictly as passive data · Saved in browser storage</span>
            </div>
          </div>
        </div>

        <div className="lg:col-span-5 hidden sm:block">
          <div className="h-full min-h-[240px] max-h-[300px] rounded-2xl overflow-hidden border border-slate-200 bg-slate-100">
            <FallbackImage
              src="/src/assets/images/hero_student_workspace_1798449563683.jpg"
              alt="College student planning their software career on a laptop"
              className="w-full h-full object-cover"
            />
          </div>
        </div>
      </section>

      <NoticeBanner notice={notice} onDismiss={() => setNotice(null)} />

      {/* Intake Form */}
      <form
        onSubmit={handleSubmit}
        className="bg-white rounded-2xl border border-slate-200 p-6 sm:p-8 space-y-6"
      >
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
          <div>
            <h2 className="font-display text-lg font-bold text-[#0F1B3D]">Student Details & Resume</h2>
            <p className="text-xs text-slate-500 mt-0.5">Step 1 of 5 · Generates Report, Skill Check, Plan, Mentor, and Interview tabs.</p>
          </div>
          {onCancel && (
            <button
              type="button"
              onClick={onCancel}
              className="text-xs font-medium text-slate-600 hover:text-[#0F1B3D] underline underline-offset-4"
            >
              Back to current report
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="space-y-1.5">
            <label htmlFor="vg-name" className="block text-xs font-semibold text-slate-600">
              Full Name
            </label>
            <input
              id="vg-name"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g., Ananya Rao"
              className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#6D28D9]/30 focus:border-[#6D28D9]"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="vg-branch" className="block text-xs font-semibold text-slate-600">
              Branch / Major
            </label>
            <input
              id="vg-branch"
              type="text"
              value={branch}
              onChange={(e) => setBranch(e.target.value)}
              placeholder="e.g., Computer Science"
              className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#6D28D9]/30 focus:border-[#6D28D9]"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="vg-year" className="block text-xs font-semibold text-slate-600">
              Year
            </label>
            <select
              id="vg-year"
              value={year}
              onChange={(e) => setYear(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#6D28D9]/30 focus:border-[#6D28D9]"
            >
              {VG_YEARS.map((y) => (
                <option key={y} value={y}>{y}</option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="vg-role" className="block text-xs font-semibold text-slate-600">
              Target Role
            </label>
            <select
              id="vg-role"
              value={targetRole}
              onChange={(e) => setTargetRole(e.target.value as VgRole)}
              className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#6D28D9]/30 focus:border-[#6D28D9]"
            >
              {VG_ROLES.map((r) => (
                <option key={r} value={r}>{r}</option>
              ))}
            </select>
          </div>
        </div>

        {/* Upload Dropzone */}
        <div
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault();
            handleFileSelect(e.dataTransfer.files?.[0]);
          }}
          className="rounded-xl border border-dashed border-slate-300 hover:border-[#6D28D9] bg-[#F8F9FC] p-6 flex flex-col sm:flex-row items-center justify-between gap-4 transition-colors"
        >
          <input
            ref={fileRef}
            type="file"
            accept=".pdf,.docx,.txt,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,text/plain"
            className="hidden"
            onChange={(e) => handleFileSelect(e.target.files?.[0])}
          />
          <div className="flex items-center gap-3.5">
            <div className="w-10 h-10 rounded-lg bg-white border border-slate-200 flex items-center justify-center text-[#0F1B3D] shrink-0">
              {fileName ? <FileText className="w-5 h-5 text-[#6D28D9]" /> : <Upload className="w-5 h-5" />}
            </div>
            <div>
              <p className="text-sm font-medium text-[#0F1B3D]">
                {fileName || 'Upload resume (PDF, DOCX, or TXT)'}
              </p>
              <p className="text-xs text-slate-500">
                Max 5 MB · Extracted text appears below so you can verify accuracy before analysis.
              </p>
            </div>
          </div>
          <button
            type="button"
            disabled={extracting}
            onClick={() => fileRef.current?.click()}
            className="px-4 py-2 rounded-lg bg-white border border-slate-300 text-sm font-medium text-[#0F1B3D] hover:bg-slate-50 disabled:opacity-60 whitespace-nowrap shrink-0"
          >
            {extracting ? 'Reading file...' : fileName ? 'Replace file' : 'Choose file'}
          </button>
        </div>

        <div className="space-y-1.5">
          <label htmlFor="vg-text" className="block text-xs font-semibold text-slate-600">
            Resume Text Preview (optional edit / paste)
          </label>
          <textarea
            id="vg-text"
            rows={7}
            value={resumeText}
            onChange={(e) => setResumeText(e.target.value)}
            placeholder="Upload a PDF, DOCX, or TXT resume above, click 'Try sample resume', or paste your plain-text resume here..."
            className="w-full rounded-xl border border-slate-300 p-3.5 font-mono text-xs text-slate-700 leading-relaxed focus:outline-none focus:ring-2 focus:ring-[#6D28D9]/30 focus:border-[#6D28D9]"
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-4 pt-2 border-t border-slate-100">
          <p className="text-xs text-slate-500">
            Scoring rubric calculated in code: Role skills (60) + Projects & Experience (20) + Education (10) + Email (5) + GitHub/LinkedIn (5).
          </p>
          <button
            type="submit"
            disabled={analyzing || extracting}
            className="inline-flex items-center gap-2 px-6 py-3 rounded-lg bg-[#0F1B3D] text-white text-sm font-semibold hover:bg-[#1E2E5C] disabled:opacity-60 transition-colors whitespace-nowrap"
          >
            <span>{analyzing ? 'Extracting & verifying quotes...' : 'Analyze Resume'}</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </form>
    </div>
  );
}
