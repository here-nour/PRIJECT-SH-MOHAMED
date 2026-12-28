import { useEffect, useRef, useState, type ReactNode, type TouchEvent } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  Bookmark,
  BookOpen,
  ChevronDown,
  Home,
  Lock,
  MessageSquarePlus,
  Mic,
  Moon,
  Search,
  Sun,
} from 'lucide-react';
import { useSettings } from '../context/SettingsContext';
import { usePlayer } from '../context/PlayerContext';
import { useQuranAudio } from '../context/QuranAudioContext';
import { useTheme } from '../context/ThemeContext';
import { useFavorites } from '../context/FavoritesContext';
import { QURAN_UNDER_REVISION, QURAN_UNDER_REVISION_LABEL } from '../config/defaults';
import { BrandLogo } from './BrandLogo';
import { SOCIAL_BRAND_CLASSES, SocialIcon, getSocialItems } from './SocialIcons';
import { PrayerTimesWidget } from './PrayerTimesWidget';
import { DailyRemindersBar } from './DailyRemindersBar';
import { ReminderModalProvider } from './ReminderModalContext';
import { PWAInstallButton } from './PWAInstallButton';

const PRIMARY_NAV_LINKS = [
  { to: '/', label: 'الرئيسية', end: true },
  { to: '/quran', label: 'القرآن الكريم' },
  { to: '/lessons', label: 'دروس وخطب' },
  { to: '/series', label: 'السلاسل العلمية' },
  { to: '/adhkar', label: 'الأذكار' },
  { to: '/ask', label: 'اسأل الشيخ' },
];

const MORE_NAV_LINKS = [
  { to: '/tahajjud', label: 'تلاوات التهجد', desc: 'تلاوات خاشعة من صلاة التهجد' },
  { to: '/shorts', label: 'مقاطع قصيرة', desc: 'مقتطفات وفوائد سريعة' },
];

const NAV_LINKS = [
  { to: '/', label: 'الرئيسية', end: true },
  { to: '/quran', label: 'القرآن الكريم' },
  { to: '/tahajjud', label: 'التهجد' },
  { to: '/shorts', label: 'مقاطع قصيرة' },
  { to: '/lessons', label: 'دروس وخطب' },
  { to: '/series', label: 'السلاسل العلمية' },
  { to: '/adhkar', label: 'الأذكار' },
  { to: '/ask', label: 'اسأل الشيخ' },
];

const MOBILE_TABS = [
  { to: '/', label: 'الرئيسية', icon: Home, end: true },
  { to: '/quran', label: 'القرآن', icon: Mic },
  { to: '/search', label: 'بحث', icon: Search, isCenter: true },
  { to: '/lessons', label: 'دروس وخطب', icon: BookOpen },
  { to: '/ask', label: 'اسأل الشيخ', icon: MessageSquarePlus },
];

function shouldIgnoreSwipeTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  if (target.closest('input, textarea, select, iframe, [data-no-swipe]')) {
    return true;
  }
  // Ignore gestures starting inside a genuinely horizontally scrollable strip
  let el: HTMLElement | null = target;
  while (el && el !== document.body) {
    const style = window.getComputedStyle(el);
    const overflowX = style.overflowX;
    if ((overflowX === 'auto' || overflowX === 'scroll') && el.scrollWidth > el.clientWidth + 4) {
      return true;
    }
    el = el.parentElement;
  }
  return false;
}

export function PublicLayout({ children }: { children: ReactNode }) {
  const { settings } = useSettings();
  const { track } = usePlayer();
  const { currentSurah } = useQuranAudio();
  const { isDark, toggleTheme } = useTheme();
  const { totalCount: favoritesCount } = useFavorites();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [moreMenuOpen, setMoreMenuOpen] = useState(false);
  const [headerScrolled, setHeaderScrolled] = useState(false);
  const [dragX, setDragX] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const [swipeAnim, setSwipeAnim] = useState<'none' | 'from-left' | 'from-right'>('none');

  const location = useLocation();
  const navigate = useNavigate();
  const socialItems = getSocialItems(settings);
  const currentYear = new Date().getFullYear();

  const moreMenuRef = useRef<HTMLDivElement>(null);
  const touchStartRef = useRef<{
    x: number;
    y: number;
    time: number;
    locked: 'none' | 'horizontal' | 'vertical';
  } | null>(null);
  const drawerStartXRef = useRef<number | null>(null);

  const currentNavIndex = NAV_LINKS.findIndex((item) => item.to === location.pathname);
  const canSwipe = currentNavIndex !== -1 && !mobileMenuOpen;
  const isMoreActive = MORE_NAV_LINKS.some((item) => item.to === location.pathname);

  // Close drawer & dropdown on route change
  useEffect(() => {
    setMobileMenuOpen(false);
    setMoreMenuOpen(false);
  }, [location.pathname]);

  // Close "المزيد" dropdown on outside click or Escape
  useEffect(() => {
    if (!moreMenuOpen) return;
    const onPointerDown = (e: MouseEvent) => {
      if (moreMenuRef.current && !moreMenuRef.current.contains(e.target as Node)) {
        setMoreMenuOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMoreMenuOpen(false);
    };
    window.addEventListener('mousedown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('mousedown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [moreMenuOpen]);

  // Subtle header shadow on scroll (mobile bottom bar stays permanently fixed)
  useEffect(() => {
    let ticking = false;
    const updateOnScroll = () => {
      setHeaderScrolled(window.scrollY > 16);
      ticking = false;
    };

    const onScroll = () => {
      if (!ticking) {
        ticking = true;
        window.requestAnimationFrame(updateOnScroll);
      }
    };

    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  // Lock page scroll while drawer is open & close on Escape key
  useEffect(() => {
    if (!mobileMenuOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMobileMenuOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [mobileMenuOpen]);

  // Clear directional swipe animation flag after it completes
  useEffect(() => {
    if (swipeAnim === 'none') return;
    const t = window.setTimeout(() => setSwipeAnim('none'), 400);
    return () => window.clearTimeout(t);
  }, [swipeAnim, location.pathname]);

  const handleMainTouchStart = (e: TouchEvent<HTMLElement>) => {
    if (!canSwipe || e.touches.length !== 1) return;
    if (shouldIgnoreSwipeTarget(e.target)) return;
    const t = e.touches[0];
    touchStartRef.current = { x: t.clientX, y: t.clientY, time: Date.now(), locked: 'none' };
  };

  const handleMainTouchMove = (e: TouchEvent<HTMLElement>) => {
    const start = touchStartRef.current;
    if (!start || e.touches.length !== 1) return;
    const t = e.touches[0];
    const dx = t.clientX - start.x;
    const dy = t.clientY - start.y;

    if (start.locked === 'none') {
      if (Math.abs(dy) > 10 && Math.abs(dy) >= Math.abs(dx)) {
        start.locked = 'vertical';
        return;
      }
      if (Math.abs(dx) > 16 && Math.abs(dx) > Math.abs(dy) * 1.35) {
        start.locked = 'horizontal';
        setIsDragging(true);
      } else {
        return;
      }
    }

    if (start.locked !== 'horizontal') return;

    // In RTL navigation:
    // Swiping finger right (dx > 0) pulls next tab from left edge -> index + 1
    // Swiping finger left  (dx < 0) pulls previous tab from right edge -> index - 1
    const hasNext = currentNavIndex < NAV_LINKS.length - 1;
    const hasPrev = currentNavIndex > 0;
    const resisted =
      (dx > 0 && !hasNext) || (dx < 0 && !hasPrev) ? dx * 0.18 : dx * 0.65;
    setDragX(Math.max(-130, Math.min(130, resisted)));
  };

  const handleMainTouchEnd = (e: TouchEvent<HTMLElement>) => {
    const start = touchStartRef.current;
    touchStartRef.current = null;
    if (!start || start.locked !== 'horizontal') {
      setIsDragging(false);
      setDragX(0);
      return;
    }

    const endX = e.changedTouches[0]?.clientX ?? start.x;
    const rawDx = endX - start.x;
    const elapsed = Date.now() - start.time;
    const isQuickFlick = Math.abs(rawDx) >= 48 && elapsed < 240;
    const isLongSwipe = Math.abs(rawDx) >= 72;

    setIsDragging(false);
    setDragX(0);

    if (!isQuickFlick && !isLongSwipe) return;

    if (rawDx > 0 && currentNavIndex < NAV_LINKS.length - 1) {
      setSwipeAnim('from-left');
      navigate(NAV_LINKS[currentNavIndex + 1].to);
    } else if (rawDx < 0 && currentNavIndex > 0) {
      setSwipeAnim('from-right');
      navigate(NAV_LINKS[currentNavIndex - 1].to);
    }
  };

  const handleMainTouchCancel = () => {
    touchStartRef.current = null;
    setIsDragging(false);
    setDragX(0);
  };

  // Swipe right inside open RTL drawer to close it naturally
  const handleDrawerTouchStart = (e: TouchEvent<HTMLElement>) => {
    if (e.touches.length !== 1) return;
    drawerStartXRef.current = e.touches[0].clientX;
  };
  const handleDrawerTouchEnd = (e: TouchEvent<HTMLElement>) => {
    const startX = drawerStartXRef.current;
    drawerStartXRef.current = null;
    if (startX === null) return;
    const dx = (e.changedTouches[0]?.clientX ?? startX) - startX;
    if (dx > 64) setMobileMenuOpen(false);
  };

  // Preview label for swipe indicator pill
  const swipePreview =
    isDragging && Math.abs(dragX) > 18
      ? dragX > 0 && currentNavIndex < NAV_LINKS.length - 1
        ? { side: 'left' as const, label: NAV_LINKS[currentNavIndex + 1].label }
        : dragX < 0 && currentNavIndex > 0
          ? { side: 'right' as const, label: NAV_LINKS[currentNavIndex - 1].label }
          : null
      : null;

  const mainAnimClass =
    swipeAnim === 'from-left'
      ? 'swipe-in-left'
      : swipeAnim === 'from-right'
        ? 'swipe-in-right'
        : 'page-transition';

  return (
    <ReminderModalProvider>
      <div className="flex min-h-[100dvh] flex-col bg-[#FAF8F4] text-[#171C19]">
      {/* Strict 3-zone Top Bar Contract */}
      <header
        className={`sticky top-0 z-40 border-b border-[#E5E0D6]/90 bg-[#FAF8F4] transition-shadow duration-300 md:bg-[#FAF8F4]/95 md:backdrop-blur-md ${
          headerScrolled ? 'shadow-[0_8px_28px_-20px_rgba(17,36,27,0.28)]' : ''
        }`}
      >
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-2 px-3 sm:gap-4 sm:px-6 lg:gap-4 lg:px-5 xl:gap-6 xl:px-8">
          {/* Zone 1: Brand mark (compact official green logo + single-line name) */}
          <Link
            to="/"
            onClick={() => setMobileMenuOpen(false)}
            className="flex min-w-0 shrink items-center gap-2 whitespace-nowrap transition-transform active:scale-[0.98] sm:gap-2.5"
          >
            <BrandLogo variant="sage" className="w-8 shrink-0 sm:w-9 xl:w-10" alt={settings.siteName} />
            <span className="truncate text-[13px] font-bold text-[#11241B] sm:text-[15px] xl:text-base">
              {settings.sheikhName}
            </span>
          </Link>

          {/* Zone 2: Calm decluttered desktop nav links + "المزيد" menu */}
          <nav
            aria-label="التنقل الرئيسي"
            className="hidden items-center gap-3.5 text-[13px] font-medium text-[#526058] lg:flex xl:gap-5 xl:text-sm 2xl:gap-6"
          >
            {PRIMARY_NAV_LINKS.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                title={
                  item.to === '/quran' && QURAN_UNDER_REVISION
                    ? `${item.label} (${QURAN_UNDER_REVISION_LABEL})`
                    : undefined
                }
                className={({ isActive }) =>
                  `nav-link inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap transition-colors ${
                    isActive
                      ? 'nav-link-active font-semibold text-[#11241B]'
                      : 'hover:text-[#11241B]'
                  }`
                }
              >
                <span>{item.label}</span>
                {item.to === '/quran' && QURAN_UNDER_REVISION && (
                  <span className="hidden items-center gap-1 rounded-md border border-[#C8AA76]/50 bg-[#FDF6E7] px-1.5 py-0.5 text-[10px] font-bold leading-none text-[#6E4F16] xl:inline-flex">
                    <Lock className="h-2.5 w-2.5" aria-hidden="true" />
                    <span>{QURAN_UNDER_REVISION_LABEL}</span>
                  </span>
                )}
              </NavLink>
            ))}

            {/* Sleek "المزيد" dropdown for Tahajjud & Shorts */}
            <div ref={moreMenuRef} className="relative">
              <button
                type="button"
                onClick={() => setMoreMenuOpen((prev) => !prev)}
                aria-expanded={moreMenuOpen}
                aria-haspopup="menu"
                className={`nav-link inline-flex shrink-0 items-center gap-1 whitespace-nowrap transition-colors ${
                  isMoreActive || moreMenuOpen
                    ? 'nav-link-active font-semibold text-[#11241B]'
                    : 'hover:text-[#11241B]'
                }`}
              >
                <span>المزيد</span>
                <ChevronDown
                  className={`h-3.5 w-3.5 transition-transform duration-200 ${
                    moreMenuOpen ? 'rotate-180' : ''
                  }`}
                />
              </button>

              <div
                role="menu"
                className={`absolute left-0 top-full z-50 mt-3 w-56 origin-top-left overflow-hidden rounded-xl border border-[#E5E0D6] bg-white p-1.5 shadow-[0_18px_40px_-16px_rgba(17,36,27,0.22)] transition-all duration-200 ease-[cubic-bezier(0.16,1,0.3,1)] ${
                  moreMenuOpen
                    ? 'pointer-events-auto translate-y-0 scale-100 opacity-100'
                    : 'pointer-events-none -translate-y-1.5 scale-95 opacity-0'
                }`}
              >
                {MORE_NAV_LINKS.map((item) => {
                  const active = location.pathname === item.to;
                  return (
                    <Link
                      key={item.to}
                      to={item.to}
                      role="menuitem"
                      onClick={() => setMoreMenuOpen(false)}
                      className={`block rounded-lg px-3.5 py-2.5 text-right transition-colors ${
                        active
                          ? 'bg-[#11241B] text-[#FCF1E5]'
                          : 'text-[#11241B] hover:bg-[#FAF8F4]'
                      }`}
                    >
                      <p className="text-[13.5px] font-bold">{item.label}</p>
                      <p
                        className={`mt-0.5 text-[11px] ${
                          active ? 'text-[#FCF1E5]/75' : 'text-[#526058]'
                        }`}
                      >
                        {item.desc}
                      </p>
                    </Link>
                  );
                })}
              </div>
            </div>
          </nav>

          {/* Zone 3: Prayer Widget + Favorites + Theme Toggle + Search + Animated Hamburger */}
          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
            <PrayerTimesWidget />

            <Link
              to="/favorites"
              onClick={() => setMobileMenuOpen(false)}
              aria-label={
                favoritesCount > 0 ? `المحفوظات (${favoritesCount})` : 'المحفوظات'
              }
              title="المحفوظات"
              className={`relative hidden h-10 w-10 items-center justify-center rounded-lg border transition-all duration-200 active:scale-95 sm:flex ${
                location.pathname === '/favorites'
                  ? 'border-[#11241B] bg-[#11241B] text-[#FCF1E5]'
                  : 'border-[#D4CCC0] bg-white text-[#11241B] hover:border-[#355442] hover:bg-[#F2EFE9]'
              }`}
            >
              <Bookmark className="h-4 w-4" />
              {favoritesCount > 0 && (
                <span className="absolute -left-1 -top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#C8AA76] px-1 text-[10px] font-bold leading-none text-[#11241B] tabular-nums">
                  {favoritesCount > 99 ? '99+' : favoritesCount}
                </span>
              )}
            </Link>

            <button
              type="button"
              onClick={toggleTheme}
              aria-label={isDark ? 'تفعيل الوضع النهاري' : 'تفعيل الوضع الليلي'}
              title={isDark ? 'الوضع النهاري' : 'الوضع الليلي'}
              className="relative flex h-9 w-9 items-center justify-center overflow-hidden rounded-lg border border-[#D4CCC0] bg-white text-[#11241B] transition-all duration-200 hover:border-[#355442] active:scale-95 sm:h-10 sm:w-10"
            >
              <Sun
                className={`absolute h-4 w-4 transition-all duration-300 ${
                  isDark
                    ? 'rotate-0 scale-100 opacity-100 text-[#C8AA76]'
                    : '-rotate-90 scale-50 opacity-0'
                }`}
              />
              <Moon
                className={`absolute h-4 w-4 transition-all duration-300 ${
                  isDark
                    ? 'rotate-90 scale-50 opacity-0'
                    : 'rotate-0 scale-100 opacity-100'
                }`}
              />
            </button>

            <Link
              to="/search"
              onClick={() => setMobileMenuOpen(false)}
              className={`hidden h-10 w-10 shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-lg text-sm font-semibold transition-all duration-200 active:scale-95 sm:inline-flex xl:w-auto xl:px-4 ${
                location.pathname === '/search'
                  ? 'bg-[#11241B] text-[#FCF1E5]'
                  : 'border border-[#D4CCC0] bg-white text-[#11241B] hover:border-[#355442] hover:bg-[#F2EFE9]'
              }`}
              aria-label="البحث في المنصة"
            >
              <Search className="h-4 w-4" />
              <span className="hidden xl:inline">البحث</span>
            </Link>

            <button
              type="button"
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              aria-expanded={mobileMenuOpen}
              aria-controls="mobile-side-drawer"
              aria-label={mobileMenuOpen ? 'إغلاق القائمة' : 'فتح القائمة'}
              className="relative flex h-9 w-9 items-center justify-center rounded-lg border border-[#D4CCC0] bg-white text-[#11241B] transition-all duration-200 hover:border-[#355442] active:scale-95 sm:h-10 sm:w-10 lg:hidden"
            >
              <span className="relative flex h-4 w-5 flex-col justify-between" aria-hidden="true">
                <span
                  className={`block h-[2px] w-full origin-center rounded-full bg-current transition-all duration-300 ease-out ${
                    mobileMenuOpen ? 'translate-y-[7px] rotate-45' : ''
                  }`}
                />
                <span
                  className={`block h-[2px] w-full rounded-full bg-current transition-all duration-200 ease-out ${
                    mobileMenuOpen ? 'scale-x-0 opacity-0' : 'opacity-100'
                  }`}
                />
                <span
                  className={`block h-[2px] w-full origin-center rounded-full bg-current transition-all duration-300 ease-out ${
                    mobileMenuOpen ? '-translate-y-[7px] -rotate-45' : ''
                  }`}
                />
              </span>
            </button>
          </div>
        </div>
      </header>

      <DailyRemindersBar />

      {/* Always-mounted Animated Mobile Slide-In Drawer (smooth open AND close) */}
      <div
        aria-hidden={!mobileMenuOpen}
        className={`fixed inset-0 z-50 lg:hidden ${
          mobileMenuOpen ? 'pointer-events-auto' : 'pointer-events-none'
        }`}
      >
        {/* Blurred Backdrop */}
        <button
          type="button"
          tabIndex={mobileMenuOpen ? 0 : -1}
          aria-label="إغلاق القائمة"
          onClick={() => setMobileMenuOpen(false)}
          className={`absolute inset-0 bg-[#0C1A13]/45 backdrop-blur-[3px] transition-opacity duration-300 ease-out ${
            mobileMenuOpen ? 'opacity-100' : 'opacity-0'
          }`}
        />

        {/* Slide-in Side Drawer from Right Edge (RTL start) */}
        <aside
          id="mobile-side-drawer"
          role="dialog"
          aria-modal={mobileMenuOpen}
          aria-label="قائمة الجوال"
          onTouchStart={handleDrawerTouchStart}
          onTouchEnd={handleDrawerTouchEnd}
          className={`absolute inset-y-0 right-0 flex w-[80vw] max-w-xs flex-col border-l border-[#E5E0D6] bg-[#FAF8F4] shadow-2xl transition-transform duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] ${
            mobileMenuOpen ? 'translate-x-0' : 'translate-x-full'
          }`}
        >
          {/* Drawer Header */}
          <div className="flex items-center justify-between border-b border-[#E5E0D6] bg-white px-5 py-4">
            <Link
              to="/"
              onClick={() => setMobileMenuOpen(false)}
              className="flex items-center gap-3"
            >
              <BrandLogo variant="sage" className="w-10" alt={settings.siteName} />
              <div className="min-w-0">
                <p className="truncate text-sm font-bold text-[#11241B]">{settings.sheikhName}</p>
                <p className="truncate text-[11px] font-medium text-[#587863]">
                  {settings.brandTagline}
                </p>
              </div>
            </Link>
            <button
              type="button"
              onClick={() => setMobileMenuOpen(false)}
              aria-label="إغلاق القائمة"
              className="flex h-9 w-9 items-center justify-center rounded-lg border border-[#D4CCC0] bg-[#FAF8F4] text-[#11241B] transition-transform duration-200 active:scale-90"
            >
              <span className="relative flex h-4 w-4 items-center justify-center" aria-hidden="true">
                <span className="absolute h-[2px] w-4 rotate-45 rounded-full bg-current" />
                <span className="absolute h-[2px] w-4 -rotate-45 rounded-full bg-current" />
              </span>
            </button>
          </div>

          {/* Staggered Nav Links */}
          <nav className="flex-1 overflow-y-auto px-3 py-4">
            <ul className="space-y-1">
              {NAV_LINKS.map((item, idx) => (
                <li
                  key={item.to}
                  style={{
                    transitionDelay: mobileMenuOpen ? `${60 + idx * 45}ms` : '0ms',
                  }}
                  className={`transition-all duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] ${
                    mobileMenuOpen ? 'translate-x-0 opacity-100' : 'translate-x-5 opacity-0'
                  }`}
                >
                  <NavLink
                    to={item.to}
                    end={item.end}
                    tabIndex={mobileMenuOpen ? 0 : -1}
                    onClick={() => setMobileMenuOpen(false)}
                    className={({ isActive }) =>
                      `flex min-h-[48px] items-center justify-between rounded-xl px-4 text-sm font-medium transition-colors active:scale-[0.98] ${
                        isActive
                          ? 'bg-[#11241B] font-bold text-[#FCF1E5] shadow-sm'
                          : 'text-[#37413C] hover:bg-[#EAE5DC]/70'
                      }`
                    }
                  >
                    {({ isActive }) => (
                      <>
                        <span className="flex items-center gap-2">
                          <span>{item.label}</span>
                          {item.to === '/quran' && QURAN_UNDER_REVISION && (
                            <span
                              className={`inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 text-[10px] font-bold leading-none ${
                                isActive
                                  ? 'border-[#C8AA76]/45 bg-[#C8AA76]/15 text-[#E4C993]'
                                  : 'border-[#C8AA76]/50 bg-[#FDF6E7] text-[#6E4F16]'
                              }`}
                            >
                              <Lock className="h-2.5 w-2.5" aria-hidden="true" />
                              <span>{QURAN_UNDER_REVISION_LABEL}</span>
                            </span>
                          )}
                        </span>
                        {isActive && (
                          <span className="h-2 w-2 rounded-full bg-[#C8AA76]" aria-hidden="true" />
                        )}
                      </>
                    )}
                  </NavLink>
                </li>
              ))}

              <li
                style={{
                  transitionDelay: mobileMenuOpen ? `${60 + NAV_LINKS.length * 45}ms` : '0ms',
                }}
                className={`pt-2 transition-all duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] ${
                  mobileMenuOpen ? 'translate-x-0 opacity-100' : 'translate-x-5 opacity-0'
                }`}
              >
                <Link
                  to="/favorites"
                  tabIndex={mobileMenuOpen ? 0 : -1}
                  onClick={() => setMobileMenuOpen(false)}
                  className="flex min-h-[48px] items-center justify-between rounded-xl border border-[#D4CCC0] bg-white px-4 text-sm font-semibold text-[#11241B] transition-colors active:scale-[0.98]"
                >
                  <span className="flex items-center gap-2.5">
                    <Bookmark className="h-4 w-4 text-[#C8AA76]" />
                    <span>المحفوظات والمشاهدة لاحقاً</span>
                  </span>
                  {favoritesCount > 0 && (
                    <span className="rounded-full bg-[#C8AA76]/25 px-2 py-0.5 text-xs font-bold text-[#7A5B21] tabular-nums">
                      {favoritesCount}
                    </span>
                  )}
                </Link>
              </li>
              <li
                style={{
                  transitionDelay: mobileMenuOpen ? `${60 + (NAV_LINKS.length + 1) * 45}ms` : '0ms',
                }}
                className={`pt-2 transition-all duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] ${
                  mobileMenuOpen ? 'translate-x-0 opacity-100' : 'translate-x-5 opacity-0'
                }`}
              >
                <Link
                  to="/search"
                  tabIndex={mobileMenuOpen ? 0 : -1}
                  onClick={() => setMobileMenuOpen(false)}
                  className="flex min-h-[48px] items-center gap-2.5 rounded-xl border border-[#D4CCC0] bg-white px-4 text-sm font-semibold text-[#11241B] transition-colors active:scale-[0.98]"
                >
                  <Search className="h-4 w-4 text-[#355442]" />
                  <span>البحث في المكتبة</span>
                </Link>
              </li>
              <li
                style={{
                  transitionDelay: mobileMenuOpen ? `${60 + (NAV_LINKS.length + 2) * 45}ms` : '0ms',
                }}
                className={`pt-2 transition-all duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] ${
                  mobileMenuOpen ? 'translate-x-0 opacity-100' : 'translate-x-5 opacity-0'
                }`}
              >
                <button
                  type="button"
                  tabIndex={mobileMenuOpen ? 0 : -1}
                  onClick={toggleTheme}
                  className="flex min-h-[48px] w-full items-center justify-between rounded-xl border border-[#D4CCC0] bg-white px-4 text-sm font-semibold text-[#11241B] transition-colors active:scale-[0.98]"
                >
                  <span className="flex items-center gap-2.5">
                    {isDark ? (
                      <Sun className="h-4 w-4 text-[#C8AA76]" />
                    ) : (
                      <Moon className="h-4 w-4 text-[#355442]" />
                    )}
                    <span>{isDark ? 'الوضع النهاري' : 'الوضع الليلي'}</span>
                  </span>
                  <span
                    aria-hidden="true"
                    className={`relative h-6 w-11 rounded-full transition-colors duration-300 ${
                      isDark ? 'bg-[#355442]' : 'bg-[#D4CCC0]'
                    }`}
                  >
                    <span
                      className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow-sm transition-transform duration-300 ${
                        isDark ? 'left-0.5 translate-x-0' : 'left-0.5 translate-x-5'
                      }`}
                    />
                  </span>
                </button>
              </li>
              <li
                style={{
                  transitionDelay: mobileMenuOpen ? `${60 + (NAV_LINKS.length + 3) * 45}ms` : '0ms',
                }}
                className={`pt-2 transition-all duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] ${
                  mobileMenuOpen ? 'translate-x-0 opacity-100' : 'translate-x-5 opacity-0'
                }`}
              >
                <PWAInstallButton variant="drawer" />
              </li>
            </ul>

            <p className="mt-5 px-4 text-center text-[11px] text-[#717D76]">
              اسحب يميناً أو يساراً على الشاشة للتنقل بين الأقسام
            </p>
          </nav>

          {/* Drawer Footer Social Icons */}
          {socialItems.length > 0 && (
            <div className="border-t border-[#E5E0D6] bg-white px-4 py-4">
              <div className="flex flex-wrap items-center justify-center gap-2">
                {socialItems.map((item) => (
                  <a
                    key={item.key}
                    href={item.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    tabIndex={mobileMenuOpen ? 0 : -1}
                    aria-label={item.label}
                    className={`social-orb flex h-9 w-9 items-center justify-center rounded-xl border border-[#E5E0D6] bg-[#FAF8F4] text-[#11241B] ${SOCIAL_BRAND_CLASSES[item.key]}`}
                  >
                    <SocialIcon name={item.key} className="h-4 w-4" />
                  </a>
                ))}
              </div>
            </div>
          )}
        </aside>
      </div>

      {/* Swipe Edge Indicator Pill */}
      {swipePreview && (
        <div
          aria-hidden="true"
          className={`pointer-events-none fixed top-1/2 z-40 flex -translate-y-1/2 items-center gap-2 rounded-full border border-[#C8AA76]/40 bg-[#11241B]/92 px-4 py-2 text-xs font-bold text-[#FCF1E5] shadow-xl backdrop-blur-md transition-opacity duration-150 ${
            swipePreview.side === 'left' ? 'left-3' : 'right-3'
          }`}
        >
          {swipePreview.side === 'left' && <ArrowLeft className="h-3.5 w-3.5 text-[#C8AA76]" />}
          <span>{swipePreview.label}</span>
          {swipePreview.side === 'right' && <ArrowRight className="h-3.5 w-3.5 text-[#C8AA76]" />}
        </div>
      )}

      {/* Route-keyed swipeable & animated main container with fluid rubber-band feedback */}
      <main
        key={location.pathname}
        onTouchStart={handleMainTouchStart}
        onTouchMove={handleMainTouchMove}
        onTouchEnd={handleMainTouchEnd}
        onTouchCancel={handleMainTouchCancel}
        style={
          isDragging || dragX !== 0
            ? {
                transform: `translate3d(${dragX * 0.42}px, 0, 0) scale(${Math.max(0.978, 1 - Math.abs(dragX) / 2800)})`,
                opacity: Math.max(0.84, 1 - Math.abs(dragX) / 420),
                transition: isDragging
                  ? 'none'
                  : 'transform 340ms cubic-bezier(0.22, 1, 0.36, 1), opacity 260ms ease',
                willChange: 'transform, opacity',
              }
            : undefined
        }
        className={`${mainAnimClass} flex-1`}
      >
        {children}
      </main>

      {/* Deep Forest Sanctuary Footer (extra bottom space on mobile for sticky bottom nav) */}
      <footer className="mt-14 border-t border-[#234334] bg-[#11241B] text-[#FCF1E5] sm:mt-20">
        <div
          className={`mx-auto max-w-7xl px-4 pt-12 sm:px-6 sm:pt-14 lg:px-8 ${
            track || currentSurah ? 'pb-56 md:pb-32' : 'pb-24 md:pb-14'
          }`}
        >
          <div className="grid grid-cols-1 gap-10 md:grid-cols-12 md:items-start">
            <div className="md:col-span-4">
              <Link to="/" className="inline-flex items-center gap-4">
                <BrandLogo onDark className="w-14" alt={settings.siteName} />
                <div>
                  <p className="font-display text-2xl font-bold text-[#FCF1E5]">
                    {settings.sheikhName}
                  </p>
                  <p className="mt-1 text-sm text-[#C8AA76]">{settings.brandTagline}</p>
                </div>
              </Link>
              <p className="mt-5 max-w-sm text-sm leading-relaxed text-[#FCF1E5]/75">
                {settings.footerNote}
              </p>
            </div>

            <div className="md:col-span-4">
              <h2 className="text-sm font-bold text-[#FCF1E5]">أقسام المنصة</h2>
              <ul className="mt-4 grid grid-cols-2 gap-x-6 gap-y-2.5 text-sm text-[#FCF1E5]/75">
                <li>
                  <Link to="/" className="transition-colors hover:text-[#FCF1E5]">
                    الرئيسية
                  </Link>
                </li>
                <li>
                  <Link to="/adhkar" className="transition-colors hover:text-[#FCF1E5]">
                    الأذكار والسبحة
                  </Link>
                </li>
                <li>
                  <Link to="/quran" className="inline-flex flex-wrap items-center gap-1.5 transition-colors hover:text-[#FCF1E5]">
                    <span>القرآن الكريم</span>
                    {QURAN_UNDER_REVISION && (
                      <span className="inline-flex items-center gap-1 rounded border border-[#C8AA76]/35 bg-[#C8AA76]/12 px-1.5 py-0.5 text-[10px] font-semibold leading-none text-[#E4C993]">
                        <Lock className="h-2.5 w-2.5" aria-hidden="true" />
                        <span>{QURAN_UNDER_REVISION_LABEL}</span>
                      </span>
                    )}
                  </Link>
                </li>
                <li>
                  <Link to="/tahajjud" className="transition-colors hover:text-[#FCF1E5]">
                    تلاوات التهجد
                  </Link>
                </li>
                <li>
                  <Link to="/shorts" className="transition-colors hover:text-[#FCF1E5]">
                    المقاطع القصيرة
                  </Link>
                </li>
                <li>
                  <Link to="/ask" className="transition-colors hover:text-[#FCF1E5]">
                    اسأل الشيخ
                  </Link>
                </li>
                <li>
                  <Link to="/lessons" className="transition-colors hover:text-[#FCF1E5]">
                    دروس وخطب
                  </Link>
                </li>
                <li>
                  <Link to="/favorites" className="transition-colors hover:text-[#FCF1E5]">
                    المحفوظات
                  </Link>
                </li>
                <li>
                  <Link to="/series" className="transition-colors hover:text-[#FCF1E5]">
                    السلاسل العلمية
                  </Link>
                </li>
                <li>
                  <Link to="/search" className="transition-colors hover:text-[#FCF1E5]">
                    البحث
                  </Link>
                </li>
              </ul>
            </div>

            <div className="md:col-span-4">
              <h2 className="text-sm font-bold text-[#FCF1E5]">الحسابات الرسمية</h2>
              <p className="mt-2 text-xs leading-relaxed text-[#FCF1E5]/65">
                تابع جديد التلاوات والدروس والمحاضرات وخطب الجمعة عبر المنصات الرسمية.
              </p>
              <div className="mt-5 flex flex-wrap items-center gap-2.5">
                {socialItems.map((item) => (
                  <a
                    key={item.key}
                    href={item.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={item.label}
                    title={item.label}
                    className={`social-orb flex h-10 w-10 items-center justify-center rounded-xl border border-[#FCF1E5]/15 bg-[#173024] text-[#FCF1E5]/85 ${SOCIAL_BRAND_CLASSES[item.key]}`}
                  >
                    <SocialIcon name={item.key} className="h-4 w-4" />
                  </a>
                ))}
              </div>
              <div className="mt-5">
                <PWAInstallButton variant="footer" />
              </div>
            </div>
          </div>

          <div className="mt-10 flex flex-col items-center gap-3 border-t border-[#FCF1E5]/10 pt-6 text-center text-xs text-[#FCF1E5]/60 sm:mt-12 sm:grid sm:grid-cols-3 sm:items-center sm:gap-4 sm:text-right">
            <p className="tabular-nums sm:justify-self-start">
              © {currentYear} {settings.siteName}. جميع الحقوق محفوظة.
            </p>
            <p className="inline-flex items-center justify-center gap-1.5 text-[11px] text-[#FCF1E5]/55 sm:justify-self-center">
              <span>إعداد وإشراف</span>
              <a
                href="https://wa.me/201068975667"
                target="_blank"
                rel="noopener noreferrer"
                aria-label="التواصل مع نور السيد عبر واتساب"
                className="group inline-flex items-center gap-1 font-semibold text-[#FCF1E5]/80 transition-colors duration-200 hover:text-[#4ADE80]"
              >
                <span>نور السيد</span>
                <SocialIcon
                  name="whatsapp"
                  className="h-3.5 w-3.5 text-[#FCF1E5]/50 transition-colors duration-200 group-hover:text-[#25D366]"
                />
              </a>
            </p>
            <div className="flex flex-wrap items-center justify-center gap-4 sm:justify-self-end">
              <Link
                to="/privacy"
                className="transition-colors hover:text-[#FCF1E5]"
              >
                سياسة الخصوصية
              </Link>
              <Link
                to="/admin"
                className="transition-colors hover:text-[#FCF1E5]"
              >
                إدارة المنصة
              </Link>
            </div>
          </div>
        </div>
      </footer>

      {/* Mobile Bottom Navigation Bar — always fixed and visible */}
      <nav
        aria-label="شريط التنقل السفلي للجوال"
        className="fixed inset-x-0 bottom-0 z-40 border-t border-[#E5E0D6] bg-[#FAF8F4] pb-[env(safe-area-inset-bottom)] md:hidden"
      >
        <div className="grid grid-cols-5">
          {MOBILE_TABS.map(({ to, label, icon: Icon, end, isCenter }) => {
            const isLockedQuran = to === '/quran' && QURAN_UNDER_REVISION;
            return (
            <NavLink
              key={to}
              to={to}
              end={end}
              title={isLockedQuran ? `${label} (${QURAN_UNDER_REVISION_LABEL})` : undefined}
              aria-label={isLockedQuran ? `القرآن الكريم — ${QURAN_UNDER_REVISION_LABEL}` : undefined}
              className={({ isActive }) =>
                `relative flex min-h-[60px] flex-col items-center justify-center gap-1 px-1 py-2 text-[11px] font-medium transition-colors active:scale-95 ${
                  isActive ? 'font-bold text-[#11241B]' : 'text-[#526058]'
                }`
              }
            >
              {({ isActive }) =>
                isCenter ? (
                  <>
                    <span
                      className={`-mt-5 flex h-11 w-11 items-center justify-center rounded-full border-2 border-[#FAF8F4] shadow-md transition-all duration-200 ${
                        isActive
                          ? 'scale-105 bg-[#234334] text-[#FCF1E5]'
                          : 'bg-[#11241B] text-[#FCF1E5]'
                      }`}
                    >
                      <Icon className="h-5 w-5" />
                    </span>
                    <span className={`truncate ${isActive ? 'font-bold text-[#11241B]' : 'text-[#526058]'}`}>
                      {label}
                    </span>
                  </>
                ) : (
                  <>
                    {isActive && (
                      <span
                        aria-hidden="true"
                        className="mobile-nav-indicator absolute inset-x-3 top-0 h-[2.5px] rounded-b-full bg-[#11241B]"
                      />
                    )}
                    <span className="relative">
                      <Icon
                        className={`h-5 w-5 transition-transform duration-200 ${
                          isActive ? 'scale-110 text-[#11241B]' : 'text-[#526058]'
                        }`}
                      />
                      {isLockedQuran && (
                        <span
                          aria-hidden="true"
                          className="absolute -left-1.5 -top-1 flex h-3.5 w-3.5 items-center justify-center rounded-full bg-[#9B6D1B] text-[#FCF1E5] ring-1 ring-[#FAF8F4]"
                        >
                          <Lock className="h-2 w-2" />
                        </span>
                      )}
                    </span>
                    <span className="truncate leading-tight">
                      {label}
                    </span>
                    {isLockedQuran && (
                      <span className="mt-0.5 inline-flex items-center justify-center rounded border border-[#C8AA76]/50 bg-[#FDF6E7] px-1.5 py-px text-[8.5px] font-bold leading-tight whitespace-nowrap text-[#6E4F16]">
                        {QURAN_UNDER_REVISION_LABEL}
                      </span>
                    )}
                  </>
                )
              }
            </NavLink>
            );
          })}
        </div>
      </nav>
    </div>
    </ReminderModalProvider>
  );
}
