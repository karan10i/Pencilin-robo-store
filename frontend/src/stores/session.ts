// Who is signed in, for the whole app. activity.ts decides when a session has been idle for too long.
import { useEffect } from "react";
import { create } from "zustand";
import { api } from "../api/client";
import type { Me } from "../api/types";
import { message } from "../lib/message";
import { useDocuments } from "./documents";
import { markActive, markSignedOut, secondsIdle } from "./lastActive";

/** left: pressed Sign out. idle: no activity for too long. lost: the server ended the session. */
type Ended = "left" | "idle" | "lost";

interface Session {
  me: Me | null; // null: not loaded yet. me.role is null when nobody is signed in.
  error: string; // why `me` could not be loaded
  ended: Ended | null; // how the last session in this tab ended
  secondsLeft: number | null; // only in the last minute before the session ends

  load: () => Promise<void>;
  /** Call after the server has accepted a password. */
  signedIn: () => Promise<void>;
  signOut: () => Promise<void>;
  /** Forgets the person and everything they opened. The pages then show the login page by themselves. */
  end: (how: Ended) => void;
}

export const useSession = create<Session>((set, get) => ({
  me: null,
  error: "",
  ended: null,
  secondsLeft: null,

  load: async () => {
    set({ error: "" });
    try {
      const me = await api.me();
      set({ me });
      // Reloading an old tab doesn't bring back a session that was idle for too long.
      if (me.role && secondsIdle() >= me.idle_seconds) endIdle();
      else if (me.role) markActive();
    } catch (e) {
      set({ error: message(e) });
    }
  },

  signedIn: async () => {
    get().end("left"); // whoever was signed in before
    markSignedOut(); // in the other tabs too
    markActive();
    set({ me: await api.me(), error: "", ended: null });
  },

  signOut: async () => {
    await api.logout();
    markSignedOut();
    get().end("left");
  },

  end: (how) => {
    useDocuments.getState().clear();
    const { me } = get();
    if (!me?.role) return;
    set({ me: { ...me, role: null, person: null, email: null }, ended: how, secondsLeft: null });
  },
}));

/** Ends a session nobody used for too long. Every tab finds this out by itself, from the same time. */
export function endIdle() {
  useSession.getState().end("idle");
  api.logout().catch(() => {}); // without a connection: the server ends it by itself
}

/** Ends a session the server doesn't know any more. */
export function endLost() {
  const { me, end } = useSession.getState();
  if (!me?.role) return; // a wrong password on the login page
  markSignedOut();
  end("lost");
  api.logout().catch(() => {}); // removes the cookie
}

/** Who is signed in. Null until that is known. */
export function useMe(): Me | null {
  const me = useSession((s) => s.me);
  useEffect(() => {
    if (!useSession.getState().me) useSession.getState().load();
  }, []);
  return me;
}
