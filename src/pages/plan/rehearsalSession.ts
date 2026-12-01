import { create } from 'zustand';

interface IRehearsalSession {
  completedRevision: number | null;
  finish: (revision: number) => void;
}

/** A completed rehearsal belongs to the running app and the inspected revision. */
export const useRehearsalSession = create<IRehearsalSession>(set => ({
  completedRevision: null,
  finish: completedRevision => set({ completedRevision })
}));
