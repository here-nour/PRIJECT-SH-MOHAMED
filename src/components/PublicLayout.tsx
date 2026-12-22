import { useEffect, useRef, useState, type ReactNode, type TouchEvent } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Home,
  MessageSquarePlus,
  Mic,
  Moon,
  Search,
  Sun,
} from 'lucide-react';
import { useSettings } from '../context/SettingsContext';
import { usePlayer } from '../context/PlayerContext';
import { useTheme } from '../context/ThemeContext';
import { BrandLogo } from './BrandLogo';
import { SocialIcon, getSocialItems } from './SocialIcons';

const NAV_LINKS = [
  { to: '/', label: 'الرئيسية', end: true },
  { to: '/quran', label: 'القرآن الكريم' },
  { to: '/lessons', label: 'دروس وخطب' },
  { to: '/series', label: 'السلاسل العلمية' },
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
  const { isDark, toggleTheme } = useTheme();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [dragX, setDragX] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const [swipeAnim, setSwipeAnim] = useState<'none' | 'from-left' | 'from-right'>('none');

  const location = useLocation();
  const navigate = useNavigate();
  const socialItems = getSocialItems(settings);
  const currentYear = new Date().getFullYear();

  const touchStartRef = useRef<{
    x: number;
    y: number;
    time: number;
    locked: 'none' | 'horizontal' | 'vertical';
  } | null>(null);
  const drawerStartXRef = useRef<number | null>(null);

  const currentNavIndex = NAV_LINKS.findIndex((item) => item.to === location.pathname);
  const canSwipe = currentNavIndex !== -1 && !mobileMenuOpen;

  // Close drawer on route change
  useEffect(() => {
    setMobileMenuOpen(false);
  }, [location.pathname]);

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
    const t = window.setTimeout(() => setSwipeAnim('none'), 380);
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
    <div className="flex min-h-screen flex-col bg-[#FAF8F4] text-[#171C19]">
      {/* Strict 3-zone Top Bar Contract */}
      <header className="sticky top-0 z-40 border-b border-[#E5E0D6]/90 bg-[#FAF8F4]/95 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-3 px-4 sm:gap-6 sm:px-6 lg:gap-8 lg:px-8">
          {/* Zone 1: Brand mark (compact official green logo + single-line name) */}
          <Link
            to="/"
            onClick={() => setMobileMenuOpen(false)}
            className="flex min-w-0 shrink items-center gap-2 whitespace-nowrap transition-transform active:scale-[0.98] sm:gap-2.5"
          >
            <BrandLogo variant="sage" className="w-9 shrink-0 sm:w-10" alt={settings.siteName} />
            <span className="truncate text-sm font-bold text-[#11241B] sm:text-base">
              {settings.sheikhName}
            </span>
          </Link>

          {/* Zone 2: Desktop single-line nav links */}
          <nav
            aria-label="التنقل الرئيسي"
            className="hidden items-center gap-6 text-sm font-medium text-[#526058] md:flex lg:gap-7"
          >
            {NAV_LINKS.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  `nav-link shrink-0 whitespace-nowrap transition-colors ${
                    isActive
                      ? 'nav-link-active font-semibold text-[#11241B]'
                      : 'hover:text-[#11241B]'
                  }`
                }
              >
                {item.label}
              </NavLink>
            ))}
          </nav>

          {/* Zone 3: Theme Toggle + Search + Animated 3-line Hamburger Button */}
          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={isDark ? 'تفعيل الوضع النهاري' : 'تفعيل الوضع الليلي'}
              title={isDark ? 'الوضع النهاري' : 'الوضع الليلي'}
              className="relative flex h-10 w-10 items-center justify-center overflow-hidden rounded-lg border border-[#D4CCC0] bg-white text-[#11241B] transition-all duration-200 hover:border-[#355442] active:scale-95"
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
              className={`inline-flex h-10 shrink-0 items-center gap-2 whitespace-nowrap rounded-lg px-3 text-xs font-semibold transition-all duration-200 active:scale-95 sm:px-4 sm:text-sm ${
                location.pathname === '/search'
                  ? 'bg-[#11241B] text-[#FCF1E5]'
                  : 'border border-[#D4CCC0] bg-white text-[#11241B] hover:border-[#355442] hover:bg-[#F2EFE9]'
              }`}
              aria-label="البحث في المنصة"
            >
              <Search className="h-4 w-4" />
              <span className="hidden sm:inline">البحث</span>
            </Link>

            <button
              type="button"
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              aria-expanded={mobileMenuOpen}
              aria-controls="mobile-side-drawer"
              aria-label={mobileMenuOpen ? 'إغلاق القائمة' : 'فتح القائمة'}
              className="relative flex h-10 w-10 items-center justify-center rounded-lg border border-[#D4CCC0] bg-white text-[#11241B] transition-all duration-200 hover:border-[#355442] active:scale-95 md:hidden"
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

      {/* Always-mounted Animated Mobile Slide-In Drawer (smooth open AND close) */}
      <div
        aria-hidden={!mobileMenuOpen}
        className={`fixed inset-0 z-50 md:hidden ${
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
          className={`absolute inset-y-0 right-0 flex w-[80vw] max-w-xs flex-col border-l border-[#E5E0D6] bg-[#FAF8F4] shadow-2xl transition-transform duration-350 ease-[cubic-bezier(0.16,1,0.3,1)] ${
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
                        <span>{item.label}</span>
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
                  transitionDelay: mobileMenuOpen ? `${60 + (NAV_LINKS.length + 1) * 45}ms` : '0ms',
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
                    className="flex h-9 w-9 items-center justify-center rounded-lg border border-[#E5E0D6] bg-[#FAF8F4] text-[#11241B] transition-colors hover:border-[#355442]"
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

      {/* Route-keyed swipeable & animated main container */}
      <main
        key={location.pathname}
        onTouchStart={handleMainTouchStart}
        onTouchMove={handleMainTouchMove}
        onTouchEnd={handleMainTouchEnd}
        onTouchCancel={handleMainTouchCancel}
        style={
          isDragging || dragX !== 0
            ? {
                transform: `translateX(${dragX * 0.32}px)`,
                opacity: Math.max(0.86, 1 - Math.abs(dragX) / 480),
                transition: isDragging ? 'none' : 'transform 260ms cubic-bezier(0.16, 1, 0.3, 1), opacity 220ms ease',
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
            track ? 'pb-40 md:pb-28' : 'pb-24 md:pb-14'
          }`}
        >
          <div className="grid grid-cols-1 gap-10 md:grid-cols-12 md:items-start">
            <div className="md:col-span-5">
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

            <div className="md:col-span-3">
              <h2 className="text-sm font-bold text-[#FCF1E5]">أقسام المنصة</h2>
              <ul className="mt-4 space-y-2.5 text-sm text-[#FCF1E5]/75">
                {NAV_LINKS.map((item) => (
                  <li key={item.to}>
                    <Link
                      to={item.to}
                      className="transition-colors hover:text-[#FCF1E5]"
                    >
                      {item.label}
                    </Link>
                  </li>
                ))}
                <li>
                  <Link
                    to="/search"
                    className="transition-colors hover:text-[#FCF1E5]"
                  >
                    البحث في المكتبة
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
                    className="flex h-10 w-10 items-center justify-center rounded-lg border border-[#FCF1E5]/15 bg-[#173024] text-[#FCF1E5]/85 transition-all duration-200 hover:border-[#C8AA76]/50 hover:text-[#FCF1E5] active:scale-95"
                  >
                    <SocialIcon name={item.key} className="h-4 w-4" />
                  </a>
                ))}
              </div>
            </div>
          </div>

          <div className="mt-10 flex flex-col items-start justify-between gap-4 border-t border-[#FCF1E5]/10 pt-6 text-xs text-[#FCF1E5]/60 sm:mt-12 sm:flex-row sm:items-center">
            <p className="tabular-nums">
              © {currentYear} {settings.siteName}. جميع الحقوق محفوظة.
            </p>
            <Link
              to="/admin"
              className="transition-colors hover:text-[#FCF1E5]"
            >
              إدارة المنصة
            </Link>
          </div>
        </div>
      </footer>

      {/* Mobile Bottom Navigation Bar — one-thumb access */}
      <nav
        aria-label="شريط التنقل السفلي للجوال"
        className="fixed inset-x-0 bottom-0 z-40 border-t border-[#E5E0D6] bg-[#FAF8F4]/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-md md:hidden"
      >
        <div className="grid grid-cols-5">
          {MOBILE_TABS.map(({ to, label, icon: Icon, end, isCenter }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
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
                    <Icon
                      className={`h-5 w-5 transition-transform duration-200 ${
                        isActive ? 'scale-110 text-[#11241B]' : 'text-[#526058]'
                      }`}
                    />
                    <span className="truncate">{label}</span>
                  </>
                )
              }
            </NavLink>
          ))}
        </div>
      </nav>
    </div>
  );
}
