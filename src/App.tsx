import { Suspense, lazy, useEffect } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { SettingsProvider } from './context/SettingsContext';
import { PlayerProvider, usePlayer } from './context/PlayerContext';
import { ThemeProvider } from './context/ThemeContext';
import { FavoritesProvider } from './context/FavoritesContext';
import { QuranAudioProvider, useQuranAudio } from './context/QuranAudioContext';
import { QURAN_PLAYLIST_SERIES_ID, QURAN_UNDER_REVISION } from './config/defaults';
import { ErrorBoundary } from './components/ErrorBoundary';
import { PublicLayout } from './components/PublicLayout';
import { OfflineIndicator } from './components/OfflineIndicator';

// Lazy-load pages, players, and admin dashboard so initial mobile/desktop load stays lean
const HomePage = lazy(() => import('./pages/HomePage').then((m) => ({ default: m.HomePage })));
const PersistentPlayer = lazy(() =>
  import('./components/PersistentPlayer').then((m) => ({ default: m.PersistentPlayer })),
);
const QuranMiniPlayer = lazy(() =>
  import('./components/QuranMiniPlayer').then((m) => ({ default: m.QuranMiniPlayer })),
);
const QuranPage = lazy(() => import('./pages/QuranPage').then((m) => ({ default: m.QuranPage })));
const CategoryArchivePage = lazy(() =>
  import('./pages/CategoryArchivePage').then((m) => ({ default: m.CategoryArchivePage })),
);
const SeriesListPage = lazy(() =>
  import('./pages/SeriesListPage').then((m) => ({ default: m.SeriesListPage })),
);
const SeriesDetailPage = lazy(() =>
  import('./pages/SeriesDetailPage').then((m) => ({ default: m.SeriesDetailPage })),
);
const VideoDetailPage = lazy(() =>
  import('./pages/VideoDetailPage').then((m) => ({ default: m.VideoDetailPage })),
);
const SearchPage = lazy(() => import('./pages/SearchPage').then((m) => ({ default: m.SearchPage })));
const AskPage = lazy(() => import('./pages/AskPage').then((m) => ({ default: m.AskPage })));
const FavoritesPage = lazy(() =>
  import('./pages/FavoritesPage').then((m) => ({ default: m.FavoritesPage })),
);
const AdhkarPage = lazy(() => import('./pages/AdhkarPage').then((m) => ({ default: m.AdhkarPage })));
const ShortsPage = lazy(() => import('./pages/ShortsPage').then((m) => ({ default: m.ShortsPage })));
const TahajjudPage = lazy(() =>
  import('./pages/TahajjudPage').then((m) => ({ default: m.TahajjudPage })),
);
const PrivacyPage = lazy(() =>
  import('./pages/PrivacyPage').then((m) => ({ default: m.PrivacyPage })),
);

const AdminLayout = lazy(() =>
  import('./pages/admin/AdminLayout').then((m) => ({ default: m.AdminLayout })),
);
const AdminOverview = lazy(() =>
  import('./pages/admin/AdminOverview').then((m) => ({ default: m.AdminOverview })),
);
const AdminAnalytics = lazy(() =>
  import('./pages/admin/AdminAnalytics').then((m) => ({ default: m.AdminAnalytics })),
);
const AdminVideos = lazy(() =>
  import('./pages/admin/AdminVideos').then((m) => ({ default: m.AdminVideos })),
);
const AdminSeries = lazy(() =>
  import('./pages/admin/AdminSeries').then((m) => ({ default: m.AdminSeries })),
);
const AdminQuestions = lazy(() =>
  import('./pages/admin/AdminQuestions').then((m) => ({ default: m.AdminQuestions })),
);
const AdminSettings = lazy(() =>
  import('./pages/admin/AdminSettings').then((m) => ({ default: m.AdminSettings })),
);

function RouteLoadingFallback() {
  return (
    <div
      role="status"
      aria-live="polite"
      className="flex min-h-[55dvh] items-center justify-center px-4 py-16"
    >
      <div className="flex items-center gap-3 rounded-2xl border border-[#E5E0D6] bg-white px-5 py-3.5 text-sm font-semibold text-[#355442] shadow-sm">
        <span
          aria-hidden="true"
          className="h-4 w-4 animate-spin rounded-full border-2 border-[#355442]/25 border-t-[#355442]"
        />
        <span>جارٍ تحميل الصفحة...</span>
      </div>
    </div>
  );
}

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);
  return null;
}

function ActivePlayers() {
  const { track } = usePlayer();
  const { currentSurah } = useQuranAudio();

  return (
    <Suspense fallback={null}>
      {track && <PersistentPlayer />}
      {!QURAN_UNDER_REVISION && currentSurah && <QuranMiniPlayer />}
    </Suspense>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <ThemeProvider>
        <SettingsProvider>
          <FavoritesProvider>
            <PlayerProvider>
              <QuranAudioProvider>
              <BrowserRouter>
              <ScrollToTop />
              <OfflineIndicator />
              <ActivePlayers />
              <Suspense fallback={<RouteLoadingFallback />}>
              <Routes>
              {/* Public Website Routes */}
              <Route
                path="/"
                element={
                  <PublicLayout>
                    <HomePage />
                  </PublicLayout>
                }
              />
              <Route
                path="/quran"
                element={
                  <PublicLayout>
                    <QuranPage />
                  </PublicLayout>
                }
              />
              <Route
                path="/lessons"
                element={
                  <PublicLayout>
                    <CategoryArchivePage
                      category={['lesson', 'lecture', 'sermon']}
                      excludeSeriesId={QURAN_PLAYLIST_SERIES_ID}
                      title="دروس وخطب"
                      subtitle="جميع الدروس العلمية والمحاضرات وخطب الجمعة للشيخ محمد حامد جازية في مكان واحد."
                      emptyTitle="لا توجد دروس أو خطب منشورة بعد"
                      emptyDescription="ستظهر الدروس والخطب هنا فور إضافتها ونشرها."
                    />
                  </PublicLayout>
                }
              />
              <Route path="/lectures" element={<Navigate to="/lessons" replace />} />
              <Route path="/sermons" element={<Navigate to="/lessons" replace />} />
              <Route
                path="/series"
                element={
                  <PublicLayout>
                    <SeriesListPage />
                  </PublicLayout>
                }
              />
              <Route
                path="/series/:id"
                element={
                  <PublicLayout>
                    <SeriesDetailPage />
                  </PublicLayout>
                }
              />
              <Route
                path="/video/:id"
                element={
                  <PublicLayout>
                    <VideoDetailPage />
                  </PublicLayout>
                }
              />
              <Route
                path="/search"
                element={
                  <PublicLayout>
                    <SearchPage />
                  </PublicLayout>
                }
              />
              <Route
                path="/ask"
                element={
                  <PublicLayout>
                    <AskPage />
                  </PublicLayout>
                }
              />
              <Route
                path="/favorites"
                element={
                  <PublicLayout>
                    <FavoritesPage />
                  </PublicLayout>
                }
              />
              <Route path="/saved" element={<Navigate to="/favorites" replace />} />
              <Route
                path="/adhkar"
                element={
                  <PublicLayout>
                    <AdhkarPage />
                  </PublicLayout>
                }
              />
              <Route
                path="/shorts"
                element={
                  <PublicLayout>
                    <ShortsPage />
                  </PublicLayout>
                }
              />
              <Route
                path="/tahajjud"
                element={
                  <PublicLayout>
                    <TahajjudPage />
                  </PublicLayout>
                }
              />
              <Route
                path="/privacy"
                element={
                  <PublicLayout>
                    <PrivacyPage />
                  </PublicLayout>
                }
              />

              {/* Protected Admin Dashboard Routes */}
              <Route
                path="/admin"
                element={
                  <AuthProvider>
                    <AdminLayout>
                      <AdminOverview />
                    </AdminLayout>
                  </AuthProvider>
                }
              />
              <Route
                path="/admin/analytics"
                element={
                  <AuthProvider>
                    <AdminLayout>
                      <AdminAnalytics />
                    </AdminLayout>
                  </AuthProvider>
                }
              />
              <Route
                path="/admin/videos"
                element={
                  <AuthProvider>
                    <AdminLayout>
                      <AdminVideos />
                    </AdminLayout>
                  </AuthProvider>
                }
              />
              <Route
                path="/admin/series"
                element={
                  <AuthProvider>
                    <AdminLayout>
                      <AdminSeries />
                    </AdminLayout>
                  </AuthProvider>
                }
              />
              <Route
                path="/admin/questions"
                element={
                  <AuthProvider>
                    <AdminLayout>
                      <AdminQuestions />
                    </AdminLayout>
                  </AuthProvider>
                }
              />
              <Route
                path="/admin/settings"
                element={
                  <AuthProvider>
                    <AdminLayout>
                      <AdminSettings />
                    </AdminLayout>
                  </AuthProvider>
                }
              />

              {/* Fallback */}
              <Route path="*" element={<Navigate to="/" replace />} />
              </Routes>
              </Suspense>
              </BrowserRouter>
              </QuranAudioProvider>
            </PlayerProvider>
          </FavoritesProvider>
        </SettingsProvider>
      </ThemeProvider>
    </ErrorBoundary>
  );
}
