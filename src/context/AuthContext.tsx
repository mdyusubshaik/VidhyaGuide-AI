import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { auth, authFetch, signInWithGoogle, logOut } from '../lib/firebase.ts';
import type { StudentProfile } from '../shared/constants.ts';

interface AuthContextValue {
  user: User | null;
  student: StudentProfile | null;
  aiConfigured: boolean;
  loading: boolean;
  authError: string | null;
  signIn: () => Promise<void>;
  signOut: () => Promise<void>;
  refreshProfile: () => Promise<void>;
  setStudent: React.Dispatch<React.SetStateAction<StudentProfile | null>>;
  clearError: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [student, setStudent] = useState<StudentProfile | null>(null);
  const [aiConfigured, setAiConfigured] = useState<boolean>(true);
  const [loading, setLoading] = useState<boolean>(true);
  const [authError, setAuthError] = useState<string | null>(null);

  const loadStudent = useCallback(async () => {
    try {
      const res = await authFetch('/api/auth/me');
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Could not load your student account.');
      }
      setStudent(data.student);
      setAiConfigured(Boolean(data.aiConfigured));
      setAuthError(null);
    } catch (err) {
      console.error('Failed to sync student profile:', err);
      setAuthError(err instanceof Error ? err.message : 'Unable to connect to your account.');
    }
  }, []);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      setUser(firebaseUser);
      if (firebaseUser) {
        await loadStudent();
      } else {
        setStudent(null);
      }
      setLoading(false);
    });
    return () => unsubscribe();
  }, [loadStudent]);

  const signIn = useCallback(async () => {
    setAuthError(null);
    try {
      await signInWithGoogle();
    } catch (err: unknown) {
      const code = (err as { code?: string })?.code;
      if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
        return;
      }
      console.error('Sign-in error:', err);
      setAuthError(
        err instanceof Error ? err.message : 'Sign-in failed. Please allow popups and try again.',
      );
      throw err;
    }
  }, []);

  const signOut = useCallback(async () => {
    await logOut();
    setStudent(null);
  }, []);

  const refreshProfile = useCallback(async () => {
    if (auth.currentUser) {
      await loadStudent();
    }
  }, [loadStudent]);

  return (
    <AuthContext.Provider
      value={{
        user,
        student,
        aiConfigured,
        loading,
        authError,
        signIn,
        signOut,
        refreshProfile,
        setStudent,
        clearError: () => setAuthError(null),
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
