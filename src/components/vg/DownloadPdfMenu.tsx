import { useEffect, useRef, useState } from 'react';
import { ChevronDown, Download, FileText, Map as MapIcon, Files, Loader2 } from 'lucide-react';
import type { ResumeRow, RoadmapRow, StudentRow } from '../../shared/vgTypes.ts';
import { downloadVidyaGuidePdf, type PdfExportMode } from '../../services/vgPdfExport.ts';
import type { NoticeState } from '../ui/NoticeBanner.tsx';

interface DownloadPdfMenuProps {
  student: StudentRow;
  resume: ResumeRow;
  roadmap: RoadmapRow[];
  onNotice: (notice: NoticeState) => void;
}

const OPTIONS: Array<{
  mode: PdfExportMode;
  label: string;
  desc: string;
  icon: typeof FileText;
}> = [
  {
    mode: 'report',
    label: 'Report',
    desc: 'Score breakdown, matched lines, gaps & suggestions',
    icon: FileText,
  },
  {
    mode: 'plan',
    label: 'Learning plan',
    desc: 'Every week, milestone, mini project & links',
    icon: MapIcon,
  },
  {
    mode: 'both',
    label: 'Both',
    desc: 'Complete report followed by learning plan',
    icon: Files,
  },
];

export function DownloadPdfMenu({
  student,
  resume,
  roadmap,
  onNotice,
}: DownloadPdfMenuProps) {
  const [open, setOpen] = useState(false);
  const [exporting, setExporting] = useState<PdfExportMode | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  const handleExport = async (mode: PdfExportMode) => {
    if (exporting) return;
    setOpen(false);
    setExporting(mode);
    try {
      const fileName = await downloadVidyaGuidePdf({
        student,
        resume,
        roadmap,
        mode,
      });
      onNotice({
        type: 'success',
        message: `Downloaded ${fileName} using only your saved data.`,
      });
    } catch (err) {
      onNotice({
        type: 'error',
        message: err instanceof Error ? err.message : 'Unable to generate PDF. Please try again.',
      });
    } finally {
      setExporting(null);
    }
  };

  return (
    <div className="relative" ref={containerRef}>
      <button
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label="Download PDF"
        disabled={Boolean(exporting)}
        onClick={() => setOpen((prev) => !prev)}
        className="inline-flex items-center gap-1.5 px-2.5 sm:px-3.5 py-2 rounded-lg bg-[#6D28D9] text-white text-xs font-semibold hover:bg-[#5B21B6] disabled:opacity-60 whitespace-nowrap shrink-0"
      >
        {exporting ? (
          <Loader2 className="w-3.5 h-3.5 animate-spin" />
        ) : (
          <Download className="w-3.5 h-3.5" />
        )}
        <span className="sm:hidden">{exporting ? 'PDF...' : 'PDF'}</span>
        <span className="hidden sm:inline">{exporting ? 'Creating PDF...' : 'Download PDF'}</span>
        <ChevronDown className={`w-3.5 h-3.5 transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>

      {open && (
        <div
          role="menu"
          aria-label="Download PDF options"
          className="absolute right-0 mt-2 w-72 rounded-xl bg-white border border-slate-200 shadow-lg p-1.5 z-50"
        >
          {OPTIONS.map(({ mode, label, desc, icon: Icon }) => (
            <button
              key={mode}
              type="button"
              role="menuitem"
              onClick={() => handleExport(mode)}
              className="w-full text-left flex items-start gap-2.5 px-3 py-2.5 rounded-lg hover:bg-[#F5F3FF] transition-colors"
            >
              <Icon className="w-4 h-4 text-[#6D28D9] shrink-0 mt-0.5" />
              <div className="min-w-0">
                <p className="text-xs font-semibold text-[#0F1B3D]">{label}</p>
                <p className="text-[11px] text-slate-500 leading-snug">{desc}</p>
              </div>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
