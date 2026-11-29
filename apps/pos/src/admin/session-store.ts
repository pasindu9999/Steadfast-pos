/**
 * Who is signed in to the back office. Kept in memory only (ARCH §11): the token is never stored,
 * so a reload or a closed tab signs out.
 */
import type { AdminSessionResponse } from '@pos/core';
import { createStore } from 'zustand/vanilla';

export interface SignedIn {
  /** The server the token came from, and the only one it is sent to. */
  baseUrl: string;
  session: AdminSessionResponse;
}

export interface AdminSessionState {
  signedIn: SignedIn | null;
  /** Why the last session ended, if not by choice. */
  notice: string | null;
  signIn: (baseUrl: string, session: AdminSessionResponse) => void;
  signOut: (notice?: string) => void;
}

export function createAdminSessionStore() {
  return createStore<AdminSessionState>()((set) => ({
    signedIn: null,
    notice: null,
    signIn: (baseUrl, session) => set({ signedIn: { baseUrl, session }, notice: null }),
    signOut: (notice) => set({ signedIn: null, notice: notice ?? null }),
  }));
}
