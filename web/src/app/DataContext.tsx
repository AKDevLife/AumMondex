import { createContext, useContext, type ReactNode } from 'react';
import type { CategoryRegistry, EntryRepository, FeedbackSender, VipService } from '@core';

export interface AppData {
  registry: CategoryRegistry;
  repository: EntryRepository;
  /** "ส่งความคิดเห็น" in the header; hidden when absent. */
  feedback?: FeedbackSender;
  vip?: VipService;
}
const Ctx = createContext<AppData | null>(null);

/** Dependency injection point: swap the repository (static / API / DB) here without touching UI. */
export function DataProvider({ value, children }: { value: AppData; children: ReactNode }) {
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
export function useAppData(): AppData {
  const v = useContext(Ctx);
  if (!v) throw new Error('useAppData must be used within DataProvider');
  return v;
}
