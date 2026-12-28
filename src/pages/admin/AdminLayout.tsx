import { useEffect, useState, type ReactNode } from 'react';
import { Link, NavLink } from 'react-router-dom';
import {
  BarChart3,
  ExternalLink,
  Film,
  LayoutDashboard,
  Layers,
  LogOut,
  Menu,
  MessageSquare,
  Moon,
  Settings,
  ShieldAlert,
  Sun,
  X,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useSettings } from '../../context/SettingsContext';
import { useTheme } from '../../context/ThemeContext';
import { useSeoMeta } from '../../hooks/useSeoMeta';
import { BrandLogo } from '../../components/BrandLogo';

const ADMIN_NAV = [
  { to: '/admin', label: 'نظرة عامة', icon: LayoutDashboard, end: true },
  { to: '/admin/analytics', label: 'الإحصائيات', icon: BarChart3 },
  { to: '/admin/videos', label: 'إدارة الفيديوهات', icon: Film },
  { to: '/admin/series', label: 'السلاسل العلمية', icon: Layers },
  { to: '/admin/questions', label: 'الأسئلة الواردة', icon: MessageSquare },
  { to: '/admin/settings', label: 'إعدادات المنصة', icon: Settings },
];

export function AdminLayout({ children }: { children: ReactNode }) {
  const { user, authReady, isAdmin, checkingAdmin, authError, signInWithGoogle, logout } = useAuth();
  const { settings } = useSettings();
  const { isDark, toggleTheme } = useTheme();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  useSeoMeta({
    title: `لوحة الإدارة — ${settings.siteName}`,
    description: 'لوحة إدارة المحتوى لمنصة الشيخ محمد حامد جازية.',
    noIndex: true,
  });

  useEffect(() => {
    if (!sidebarOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setSidebarOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [sidebarOpen]);

  if (!authReady || checkingAdmin) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-[#FAF8F4] px-6 text-center">
        <BrandLogo className="w-16 animate-pulse" />
        <p className="mt-4 text-sm font-medium text-[#526058]">جارٍ التحقق من صلاحيات الدخول...</p>
      </div>
    );
  }

  // Unauthenticated state — sleek Google Sign-In screen
  if (!user) {
    return (
      <div className="hero-sanctuary flex min-h-screen flex-col items-center justify-center px-4 py-12 text-[#FCF1E5]">
        <div className="w-full max-w-md rounded-2xl border border-[#FCF1E5]/15 bg-[#0C1A13]/80 p-8 text-center backdrop-blur-sm sm:p-10">
          <div className="flex justify-center">
            <BrandLogo onDark className="w-20" alt={settings.siteName} />
          </div>

          <h1 className="mt-6 font-display text-3xl font-bold text-[#FCF1E5]">
            لوحة إدارة المنصة
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-[#FCF1E5]/75">
            هذه المساحة مخصصة لمدير {settings.siteName} لإدارة الدروس والمحاضرات وخطب الجمعة والسلاسل العلمية.
          </p>

          {authError && (
            <div className="mt-5 rounded-lg border border-red-400/30 bg-red-500/10 px-4 py-3 text-xs leading-relaxed text-red-200">
              {authError}
            </div>
          )}

          <button
            type="button"
            onClick={() => void signInWithGoogle()}
            className="mt-7 flex h-12 w-full items-center justify-center gap-3 rounded-md bg-[#FCF1E5] px-5 text-sm font-bold text-[#11241B] transition-colors hover:bg-[#F2E3D1]"
          >
            <svg viewBox="0 0 24 24" className="h-5 w-5" aria-hidden="true">
              <path
                fill="#4285F4"
                d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47a5.54 5.54 0 0 1-2.4 3.63v3h3.88c2.27-2.09 3.54-5.17 3.54-8.87Z"
              />
              <path
                fill="#34A853"
                d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3c-1.07.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.09A11.99 11.99 0 0 0 12 24Z"
              />
              <path
                fill="#FBBC05"
                d="M5.28 14.29a7.17 7.17 0 0 1 0-4.58V6.62H1.29a12 12 0 0 0 0 10.76l3.99-3.09Z"
              />
              <path
                fill="#EA4335"
                d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0A11.99 11.99 0 0 0 1.29 6.62l3.99 3.09c.95-2.85 3.6-4.96 6.72-4.96Z"
              />
            </svg>
            <span>تسجيل الدخول باستخدام Google</span>
          </button>

          <Link
            to="/"
            className="mt-6 inline-block text-xs text-[#FCF1E5]/70 transition-colors hover:text-[#FCF1E5]"
          >
            العودة إلى الموقع العام
          </Link>
        </div>
      </div>
    );
  }

  // Signed-in but NOT authorized administrator
  if (!isAdmin) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-[#FAF8F4] px-4 py-12 text-center">
        <div className="w-full max-w-md rounded-2xl border border-[#E5E0D6] bg-white p-8">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[#935649]/10 text-[#935649]">
            <ShieldAlert className="h-6 w-6" />
          </div>
          <h1 className="mt-4 font-display text-2xl font-bold text-[#11241B]">
            هذا الحساب غير مخوّل للإدارة
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-[#526058]">
            تم تسجيل الدخول بالحساب (<span dir="ltr" className="font-medium text-[#171C19]">{user.email}</span>)، إلا أنه لا يملك صلاحية الوصول إلى لوحة الإدارة.
          </p>
          <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:justify-center">
            <button
              type="button"
              onClick={() => void logout()}
              className="rounded-md bg-[#11241B] px-5 py-2.5 text-sm font-semibold text-[#FCF1E5] transition-colors hover:bg-[#173024]"
            >
              تسجيل الخروج وتبديل الحساب
            </button>
            <Link
              to="/"
              className="rounded-md border border-[#D4CCC0] px-5 py-2.5 text-sm font-medium text-[#171C19] transition-colors hover:bg-[#F2EFE9]"
            >
              الموقع العام
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const sidebarContent = (
    <div className="flex h-full flex-col bg-[#11241B] text-[#FCF1E5]">
      <div className="flex items-center justify-between border-b border-[#FCF1E5]/10 px-5 py-5">
        <Link to="/admin" className="flex items-center gap-3">
          <BrandLogo onDark className="w-8" alt={settings.siteName} />
          <div className="min-w-0">
            <p className="truncate text-sm font-bold text-[#FCF1E5]">لوحة الإدارة</p>
            <p className="truncate text-xs text-[#C8AA76]">{settings.brandTagline}</p>
          </div>
        </Link>
        <button
          type="button"
          onClick={() => setSidebarOpen(false)}
          className="rounded-md p-1 text-[#FCF1E5]/70 lg:hidden"
          aria-label="إغلاق القائمة"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <nav aria-label="قائمة لوحة الإدارة" className="flex-1 space-y-1 px-3 py-5">
        {ADMIN_NAV.map(({ to, label, icon: Icon, end }) => (
          <NavLink
            key={to}
            to={to}
            end={end}
            onClick={() => setSidebarOpen(false)}
            className={({ isActive }) =>
              `flex h-11 items-center gap-3 rounded-md px-3.5 text-sm font-medium transition-colors ${
                isActive
                  ? 'bg-[#173024] text-[#FCF1E5] ring-1 ring-[#C8AA76]/35'
                  : 'text-[#FCF1E5]/75 hover:bg-[#173024]/70 hover:text-[#FCF1E5]'
              }`
            }
          >
            <Icon className="h-4 w-4 shrink-0" />
            <span>{label}</span>
          </NavLink>
        ))}
      </nav>

      <div className="border-t border-[#FCF1E5]/10 p-4">
        <div className="mb-3 px-2">
          <p className="truncate text-xs font-semibold text-[#FCF1E5]">
            {user.displayName || 'مدير المنصة'}
          </p>
          <p className="truncate text-xs text-[#FCF1E5]/60" dir="ltr">
            {user.email}
          </p>
        </div>

        <div className="space-y-1.5">
          <button
            type="button"
            onClick={toggleTheme}
            className="flex h-9 w-full items-center justify-center gap-2 rounded-md border border-[#FCF1E5]/15 px-3 text-xs font-medium text-[#FCF1E5]/85 transition-colors hover:bg-[#173024]"
          >
            {isDark ? <Sun className="h-3.5 w-3.5 text-[#C8AA76]" /> : <Moon className="h-3.5 w-3.5" />}
            <span>{isDark ? 'الوضع النهاري' : 'الوضع الليلي'}</span>
          </button>
          <Link
            to="/"
            className="flex h-9 w-full items-center justify-center gap-2 rounded-md border border-[#FCF1E5]/15 px-3 text-xs font-medium text-[#FCF1E5]/85 transition-colors hover:bg-[#173024]"
          >
            <ExternalLink className="h-3.5 w-3.5" />
            <span>عرض الموقع العام</span>
          </Link>
          <button
            type="button"
            onClick={() => void logout()}
            className="flex h-9 w-full items-center justify-center gap-2 rounded-md text-xs font-medium text-[#FCF1E5]/70 transition-colors hover:bg-[#935649]/25 hover:text-[#FCF1E5]"
          >
            <LogOut className="h-3.5 w-3.5" />
            <span>تسجيل الخروج</span>
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#FAF8F4] text-[#171C19] lg:flex">
      {/* Desktop Sidebar */}
      <aside className="hidden w-64 shrink-0 lg:sticky lg:top-0 lg:block lg:h-screen">
        {sidebarContent}
      </aside>

      {/* Mobile Sidebar Overlay */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div className="w-72 max-w-[82vw] shrink-0 shadow-xl">{sidebarContent}</div>
          <button
            type="button"
            aria-label="إغلاق القائمة"
            onClick={() => setSidebarOpen(false)}
            className="flex-1 bg-black/50"
          />
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-[#E5E0D6] bg-white px-4 lg:hidden">
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              aria-label="فتح قائمة الإدارة"
              className="flex h-9 w-9 items-center justify-center rounded-md border border-[#D4CCC0] text-[#11241B]"
            >
              <Menu className="h-5 w-5" />
            </button>
            <span className="text-sm font-bold text-[#11241B]">لوحة الإدارة</span>
          </div>
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={isDark ? 'تفعيل الوضع النهاري' : 'تفعيل الوضع الليلي'}
              className="flex h-9 w-9 items-center justify-center rounded-md border border-[#D4CCC0] text-[#11241B]"
            >
              {isDark ? <Sun className="h-4 w-4 text-[#C8AA76]" /> : <Moon className="h-4 w-4" />}
            </button>
            <Link to="/" className="text-xs font-medium text-[#355442]">
              الموقع العام
            </Link>
          </div>
        </header>

        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6 lg:px-10 lg:py-10">
          {children}
        </main>
      </div>
    </div>
  );
}
