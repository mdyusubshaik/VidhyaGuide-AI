import type {
  InterviewSessionRecord,
  InterviewTurn,
  MentorMessageRow,
  ResumeRow,
  RoadmapRow,
  StudentRow,
} from '../shared/vgTypes.ts';

// Exact table keys requested for browser storage
const KEYS = {
  students: 'students',
  resumes: 'resumes',
  roadmaps: 'roadmaps',
  mentor: 'vidyaguide_mentor_messages',
  interviews: 'vidyaguide_interview_turns',
  interviewSessions: 'vidyaguide_interview_sessions',
  activeStudentId: 'vidyaguide_active_student_id',
} as const;

function readTable<T>(key: string): T[] {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as T[]) : [];
  } catch {
    return [];
  }
}

function writeTable<T>(key: string, rows: T[]): void {
  try {
    window.localStorage.setItem(key, JSON.stringify(rows));
  } catch (err) {
    console.error('Browser storage write failed:', err);
  }
}

export const vgStorage = {
  getActiveStudent(): StudentRow | null {
    const activeId = window.localStorage.getItem(KEYS.activeStudentId);
    const list = readTable<StudentRow>(KEYS.students);
    if (!list.length) return null;
    if (activeId) {
      const found = list.find((s) => s.id === activeId);
      if (found) return found;
    }
    return list[list.length - 1];
  },

  saveStudent(input: Omit<StudentRow, 'id'> & { id?: string }): StudentRow {
    const list = readTable<StudentRow>(KEYS.students);
    const id = input.id || `stu_${Date.now()}`;
    const row: StudentRow = {
      id,
      name: input.name,
      branch: input.branch,
      year: input.year,
      target_role: input.target_role,
    };
    const idx = list.findIndex((s) => s.id === id);
    if (idx >= 0) list[idx] = row;
    else list.push(row);
    writeTable(KEYS.students, list);
    window.localStorage.setItem(KEYS.activeStudentId, id);
    return row;
  },

  getResumeHistory(studentId: string): ResumeRow[] {
    return readTable<ResumeRow>(KEYS.resumes)
      .filter((r) => r.student_id === studentId)
      .sort((a, b) => {
        const ta = Date.parse(a.analyzed_at || '') || 0;
        const tb = Date.parse(b.analyzed_at || '') || 0;
        return ta - tb;
      });
  },

  getLatestResume(studentId: string): ResumeRow | null {
    const list = this.getResumeHistory(studentId);
    return list.length ? list[list.length - 1] : null;
  },

  saveResume(row: ResumeRow): ResumeRow {
    const list = readTable<ResumeRow>(KEYS.resumes);
    const idx = list.findIndex((r) => r.id === row.id);
    if (idx >= 0) list[idx] = row;
    else list.push(row);
    writeTable(KEYS.resumes, list);
    return row;
  },

  deleteResume(studentId: string, resumeId: string): ResumeRow[] {
    const remaining = readTable<ResumeRow>(KEYS.resumes).filter((r) => r.id !== resumeId);
    writeTable(KEYS.resumes, remaining);
    return remaining
      .filter((r) => r.student_id === studentId)
      .sort((a, b) => {
        const ta = Date.parse(a.analyzed_at || '') || 0;
        const tb = Date.parse(b.analyzed_at || '') || 0;
        return ta - tb;
      });
  },

  clearResumeHistory(studentId: string): void {
    const others = readTable<ResumeRow>(KEYS.resumes).filter((r) => r.student_id !== studentId);
    writeTable(KEYS.resumes, others);
  },

  getRoadmaps(studentId: string): RoadmapRow[] {
    return readTable<RoadmapRow>(KEYS.roadmaps)
      .filter((r) => r.student_id === studentId)
      .sort((a, b) => a.week - b.week);
  },

  replaceRoadmaps(studentId: string, rows: RoadmapRow[]): RoadmapRow[] {
    const others = readTable<RoadmapRow>(KEYS.roadmaps).filter((r) => r.student_id !== studentId);
    const merged = [...others, ...rows];
    writeTable(KEYS.roadmaps, merged);
    return rows;
  },

  toggleRoadmapStatus(roadmapId: string): RoadmapRow[] {
    const list = readTable<RoadmapRow>(KEYS.roadmaps);
    const target = list.find((r) => r.id === roadmapId);
    if (!target) return [];
    target.status = target.status === 'done' ? 'pending' : 'done';
    writeTable(KEYS.roadmaps, list);
    return list
      .filter((r) => r.student_id === target.student_id)
      .sort((a, b) => a.week - b.week);
  },

  getMentorMessages(studentId: string): MentorMessageRow[] {
    return readTable<MentorMessageRow>(KEYS.mentor).filter((m) => m.student_id === studentId);
  },

  appendMentorMessage(msg: MentorMessageRow): MentorMessageRow[] {
    const list = readTable<MentorMessageRow>(KEYS.mentor);
    list.push(msg);
    writeTable(KEYS.mentor, list);
    return list.filter((m) => m.student_id === msg.student_id);
  },

  clearMentorMessages(studentId: string): void {
    const others = readTable<MentorMessageRow>(KEYS.mentor).filter((m) => m.student_id !== studentId);
    writeTable(KEYS.mentor, others);
  },

  getInterviewTurns(studentId: string): Array<InterviewTurn & { student_id: string }> {
    return readTable<InterviewTurn & { student_id: string }>(KEYS.interviews).filter(
      (t) => t.student_id === studentId,
    );
  },

  saveInterviewTurns(studentId: string, turns: InterviewTurn[]): void {
    const others = readTable<InterviewTurn & { student_id: string }>(KEYS.interviews).filter(
      (t) => t.student_id !== studentId,
    );
    writeTable(KEYS.interviews, [...others, ...turns.map((t) => ({ ...t, student_id: studentId }))]);
  },

  getInterviewSessions(studentId: string): InterviewSessionRecord[] {
    return readTable<InterviewSessionRecord>(KEYS.interviewSessions)
      .filter((s) => s.student_id === studentId)
      .sort((a, b) => (Date.parse(b.created_at || '') || 0) - (Date.parse(a.created_at || '') || 0));
  },

  saveInterviewSession(session: InterviewSessionRecord): InterviewSessionRecord[] {
    const list = readTable<InterviewSessionRecord>(KEYS.interviewSessions);
    const idx = list.findIndex((s) => s.id === session.id);
    if (idx >= 0) list[idx] = session;
    else list.unshift(session);
    writeTable(KEYS.interviewSessions, list);
    return list
      .filter((s) => s.student_id === session.student_id)
      .sort((a, b) => (Date.parse(b.created_at || '') || 0) - (Date.parse(a.created_at || '') || 0));
  },

  deleteInterviewSession(studentId: string, sessionId: string): InterviewSessionRecord[] {
    const remaining = readTable<InterviewSessionRecord>(KEYS.interviewSessions).filter(
      (s) => s.id !== sessionId,
    );
    writeTable(KEYS.interviewSessions, remaining);
    return remaining
      .filter((s) => s.student_id === studentId)
      .sort((a, b) => (Date.parse(b.created_at || '') || 0) - (Date.parse(a.created_at || '') || 0));
  },

  clearInterviewSessions(studentId: string): void {
    const others = readTable<InterviewSessionRecord>(KEYS.interviewSessions).filter(
      (s) => s.student_id !== studentId,
    );
    writeTable(KEYS.interviewSessions, others);
  },

  clearAll(): void {
    Object.values(KEYS).forEach((k) => window.localStorage.removeItem(k));
  },
};
