import { Suspense, createContext, lazy, useCallback, useContext, useState, type ReactNode } from 'react';
import { REMINDER_DETAILS_BY_ID, type ReminderDetailContent } from '../data/reminderDetails';
import type { DailyReminderId } from '../lib/prayerTimes';

const ReminderInfoModal = lazy(() =>
  import('./ReminderInfoModal').then((m) => ({ default: m.ReminderInfoModal })),
);
const SurahKahfModal = lazy(() =>
  import('./SurahKahfModal').then((m) => ({ default: m.SurahKahfModal })),
);

interface ReminderModalContextValue {
  openReminder: (id: DailyReminderId) => boolean;
}

const ReminderModalContext = createContext<ReminderModalContextValue | null>(null);

export function ReminderModalProvider({ children }: { children: ReactNode }) {
  const [kahfOpen, setKahfOpen] = useState(false);
  const [activeDetail, setActiveDetail] = useState<ReminderDetailContent | null>(null);

  const openReminder = useCallback((id: DailyReminderId): boolean => {
    if (id === 'kahf') {
      setActiveDetail(null);
      setKahfOpen(true);
      return true;
    }
    const detail = REMINDER_DETAILS_BY_ID[id];
    if (detail) {
      setKahfOpen(false);
      setActiveDetail(detail);
      return true;
    }
    return false;
  }, []);

  return (
    <ReminderModalContext.Provider value={{ openReminder }}>
      {children}
      {kahfOpen && (
        <Suspense fallback={null}>
          <SurahKahfModal open={kahfOpen} onClose={() => setKahfOpen(false)} />
        </Suspense>
      )}
      {activeDetail && (
        <Suspense fallback={null}>
          <ReminderInfoModal
            detail={activeDetail}
            onClose={() => setActiveDetail(null)}
            onSelectReminder={openReminder}
          />
        </Suspense>
      )}
    </ReminderModalContext.Provider>
  );
}

export function useReminderModal(): ReminderModalContextValue {
  const ctx = useContext(ReminderModalContext);
  if (!ctx) {
    return { openReminder: () => false };
  }
  return ctx;
}
