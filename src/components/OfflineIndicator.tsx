import { useEffect, useState } from 'react';
import { WifiOff } from 'lucide-react';

export function OfflineIndicator() {
  const [isOnline, setIsOnline] = useState(
    typeof navigator !== 'undefined' ? navigator.onLine : true,
  );

  useEffect(() => {
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  if (isOnline) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-[74px] left-3 z-50 flex items-center gap-2 rounded-full border border-[#C8AA76]/40 bg-[#11241B] px-3.5 py-2 text-xs font-semibold text-[#FCF1E5] shadow-lg md:bottom-4 md:left-4"
    >
      <WifiOff className="h-3.5 w-3.5 text-[#C8AA76]" />
      <span>لا يوجد اتصال بالإنترنت — وضع التصفح المؤقت</span>
    </div>
  );
}
