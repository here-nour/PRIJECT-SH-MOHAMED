import { useEffect } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { SettingsProvider } from './context/SettingsContext';
import { PlayerProvider } from './context/PlayerContext';
import { ThemeProvider } from './context/ThemeContext';
import { QURAN_PLAYLIST_SERIES_ID } from './config/defaults';
import { ErrorBoundary } from './components/ErrorBoundary';
import { PublicLayout } from './components/PublicLayout';
import { PersistentPlayer } from './components/PersistentPlayer';
import { HomePage } from './pages/HomePage';
import { CategoryArchivePage } from './pages/CategoryArchivePage';
import { SeriesListPage } from './pages/SeriesListPage';
import { SeriesDetailPage } from './pages/SeriesDetailPage';
import { VideoDetailPage } from './pages/VideoDetailPage';
import { SearchPage } from './pages/SearchPage';
import { AskPage } from './pages/AskPage';
import { AdminLayout } from './pages/admin/AdminLayout';
import { AdminOverview } from './pages/admin/AdminOverview';
import { AdminVideos } from './pages/admin/AdminVideos';
import { AdminSeries } from './pages/admin/AdminSeries';
import { AdminQuestions } from './pages/admin/AdminQuestions';
import { AdminSettings } from './pages/admin/AdminSettings';

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);
  return null;
}

export default function App() {
  return (
    <ErrorBoundary>
      <ThemeProvider>
        <AuthProvider>
          <SettingsProvider>
            <PlayerProvider>
              <BrowserRouter>
              <ScrollToTop />
              <PersistentPlayer />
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
                    <SeriesDetailPage
                      seriesIdOverride={QURAN_PLAYLIST_SERIES_ID}
                      backTo="/"
                      backLabel="العودة إلى الرئيسية"
                      listHeading="قائمة التلاوات"
                      startLabel="بدء الاستماع من التلاوة الأولى"
                      seoTitle="القرآن الكريم (المصحف المرتل) — منصة الشيخ محمد حامد جازية"
                      seoDescription="استمع وشاهد تلاوات القرآن الكريم (المصحف المرتل) بصوت الشيخ محمد حامد جازية مباشرة داخل المنصة بدون إعلانات أو تحويل خارجي."
                      canonicalPathOverride="/quran"
                    />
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

              {/* Protected Admin Dashboard Routes */}
              <Route
                path="/admin"
                element={
                  <AdminLayout>
                    <AdminOverview />
                  </AdminLayout>
                }
              />
              <Route
                path="/admin/videos"
                element={
                  <AdminLayout>
                    <AdminVideos />
                  </AdminLayout>
                }
              />
              <Route
                path="/admin/series"
                element={
                  <AdminLayout>
                    <AdminSeries />
                  </AdminLayout>
                }
              />
              <Route
                path="/admin/questions"
                element={
                  <AdminLayout>
                    <AdminQuestions />
                  </AdminLayout>
                }
              />
              <Route
                path="/admin/settings"
                element={
                  <AdminLayout>
                    <AdminSettings />
                  </AdminLayout>
                }
              />

              {/* Fallback */}
              <Route path="*" element={<Navigate to="/" replace />} />
              </Routes>
            </BrowserRouter>
          </PlayerProvider>
        </SettingsProvider>
        </AuthProvider>
      </ThemeProvider>
    </ErrorBoundary>
  );
}
