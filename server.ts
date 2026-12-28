import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import { createServer as createViteServer } from 'vite';
import {
  checkForceRefreshRateLimit,
  getCachedYouTubeFeed,
  loadLiveYouTubeFeed,
  loadLiveYouTubeShorts,
} from './youtube-scraper.ts';
import {
  checkSoundCloudRefreshLimit,
  loadLiveTahajjudTracks,
} from './soundcloud-scraper.ts';
import {
  SITE_URL,
  buildSeoLibrary,
  injectSeoIntoHtml,
  resolveRouteSeo,
} from './seo.ts';
import { buildSitemapXml } from './sitemap.ts';
import {
  MushafAlignmentBusyError,
  checkMushafAlignRateLimit,
  getAlignedSurahTimings,
} from './mushaf-align.ts';
import { QURAN_UNDER_REVISION } from './src/config/defaults.ts';
import {
  isValidRecitationVariant,
  type RecitationVariantId,
} from './src/data/quranSurahs.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  const port = Number(process.env.PORT) || 3000;
  const isProd = process.env.NODE_ENV === 'production';

  if (isProd) {
    app.use((_req, res, next) => {
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
      res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
      next();
    });
  }

  app.get('/robots.txt', (_req, res) => {
    res.type('text/plain; charset=utf-8');
    res.setHeader('Cache-Control', 'public, max-age=3600');
    res.send(
      `User-agent: *\nAllow: /\nDisallow: /admin\nDisallow: /admin/\nDisallow: /favorites\n\nSitemap: ${SITE_URL}/sitemap.xml\n`,
    );
  });

  app.get('/sitemap.xml', async (_req, res) => {
    const feed = await loadLiveYouTubeFeed(false);
    const lib = buildSeoLibrary(feed);
    res.type('application/xml; charset=utf-8');
    res.setHeader('Cache-Control', 'public, max-age=1800');
    res.send(buildSitemapXml(lib));
  });

  // Ensure service worker is never aggressively HTTP-cached by proxies/browsers
  app.get('/sw.js', (req, res, next) => {
    res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
    res.setHeader('Service-Worker-Allowed', '/');
    next();
  });

  // Canonical 301 redirects for retired archive URLs
  app.get('/lectures', (_req, res) => {
    res.redirect(301, '/lessons');
  });
  app.get('/sermons', (_req, res) => {
    res.redirect(301, '/lessons');
  });
  app.get('/saved', (_req, res) => {
    res.redirect(301, '/favorites');
  });

  app.get('/api/youtube/feed', async (req, res) => {
    const wantsForce = req.query.refresh === '1';
    let forceAllowed = false;

    if (wantsForce) {
      const clientIp = req.ip || req.socket.remoteAddress || 'unknown';
      const limitState = checkForceRefreshRateLimit(clientIp);
      forceAllowed = limitState.allowed;
      if (!limitState.allowed) {
        // Serve the cached feed safely instead of triggering outbound YouTube fetches
        res.setHeader('Retry-After', String(limitState.retryAfterSec));
        res.setHeader('X-Refresh-Limited', '1');
      }
    }

    const feed = await loadLiveYouTubeFeed(forceAllowed);
    if (!feed) {
      res.status(503).json({ error: 'YouTube feed temporarily unavailable' });
      return;
    }
    res.setHeader('Cache-Control', 'public, max-age=300');
    res.json(feed);
  });

  app.get('/api/youtube/shorts', async (req, res) => {
    const wantsForce = req.query.refresh === '1';
    let forceAllowed = false;

    if (wantsForce) {
      const clientIp = req.ip || req.socket.remoteAddress || 'unknown';
      const limitState = checkForceRefreshRateLimit(clientIp);
      forceAllowed = limitState.allowed;
      if (!limitState.allowed) {
        res.setHeader('Retry-After', String(limitState.retryAfterSec));
        res.setHeader('X-Refresh-Limited', '1');
      }
    }

    const shorts = await loadLiveYouTubeShorts(forceAllowed);
    if (!shorts) {
      res.status(503).json({ error: 'YouTube shorts temporarily unavailable' });
      return;
    }
    res.setHeader('Cache-Control', 'public, max-age=300');
    res.json(shorts);
  });

  app.get('/api/soundcloud/tahajjud', async (req, res) => {
    const wantsForce = req.query.refresh === '1';
    let forceAllowed = false;

    if (wantsForce) {
      const clientIp = req.ip || req.socket.remoteAddress || 'unknown';
      const limitState = checkSoundCloudRefreshLimit(clientIp);
      forceAllowed = limitState.allowed;
      if (!limitState.allowed) {
        res.setHeader('Retry-After', String(limitState.retryAfterSec));
        res.setHeader('X-Refresh-Limited', '1');
      }
    }

    const data = await loadLiveTahajjudTracks(forceAllowed);
    if (!data) {
      res.status(503).json({ error: 'SoundCloud tahajjud feed temporarily unavailable' });
      return;
    }
    res.setHeader('Cache-Control', 'public, max-age=300');
    res.json(data);
  });

  app.get('/api/mushaf/timings/:surah', async (req, res) => {
    if (QURAN_UNDER_REVISION) {
      res.status(404).json({ error: 'Not found' });
      return;
    }

    const rawSurah = String(req.params.surah || '').trim();
    if (!/^\d{1,3}$/.test(rawSurah)) {
      res.status(400).json({ error: 'Invalid surah number' });
      return;
    }
    const surahNumber = Number(rawSurah);
    if (!Number.isInteger(surahNumber) || surahNumber < 1 || surahNumber > 114) {
      res.status(400).json({ error: 'Surah number must be between 1 and 114' });
      return;
    }

    const rawVariant = typeof req.query.variant === 'string' ? req.query.variant : undefined;
    let variantId: RecitationVariantId | undefined;
    if (rawVariant !== undefined) {
      if (!isValidRecitationVariant(rawVariant)) {
        res.status(400).json({ error: 'Invalid recitation variant' });
        return;
      }
      variantId = rawVariant;
    }

    const clientIp = req.ip || req.socket.remoteAddress || 'unknown';
    const limitState = checkMushafAlignRateLimit(clientIp);
    if (!limitState.allowed) {
      res.setHeader('Retry-After', String(limitState.retryAfterSec));
      res.status(429).json({ error: 'Too many alignment requests' });
      return;
    }

    try {
      const result = await getAlignedSurahTimings(surahNumber, variantId);
      res.setHeader('Cache-Control', 'public, max-age=86400');
      res.json(result);
    } catch (err) {
      if (err instanceof MushafAlignmentBusyError) {
        res.setHeader('Retry-After', '15');
        res.status(503).json({ error: 'Alignment server busy, please try again shortly' });
        return;
      }
      const msg = err instanceof Error ? err.message : '';
      if (msg.includes('not available') || msg.includes('not found')) {
        res.status(404).json({ error: 'Surah audio unavailable' });
        return;
      }
      res.status(503).json({ error: 'Acoustic alignment temporarily unavailable' });
    }
  });

  if (!isProd) {
    // Cache static public assets in dev/preview while letting Vite manage .vite/deps hashes safely.
    app.use(
      express.static(path.resolve(__dirname, 'public'), {
        index: false,
        setHeaders: (res, filePath) => {
          const normalized = filePath.replace(/\\/g, '/');
          if (normalized.endsWith('/sw.js')) {
            res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
          } else if (/\.(?:png|jpg|jpeg|webp|svg|ico|woff2?)$/i.test(normalized)) {
            res.setHeader('Cache-Control', 'public, max-age=3600');
          } else if (normalized.endsWith('/manifest.json')) {
            res.setHeader('Cache-Control', 'public, max-age=300');
          }
        },
      }),
    );

    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'custom',
    });
    app.use(vite.middlewares);

    app.use('*', async (req, res, next) => {
      try {
        const pathname = req.originalUrl.split('?')[0] || '/';
        const templatePath = path.resolve(__dirname, 'index.html');
        let template = fs.readFileSync(templatePath, 'utf-8');
        template = await vite.transformIndexHtml(req.originalUrl, template);
        const lib = buildSeoLibrary(getCachedYouTubeFeed());
        const seo = resolveRouteSeo(pathname, lib);
        res
          .status(seo.status)
          .set({ 'Content-Type': 'text/html; charset=utf-8' })
          .end(injectSeoIntoHtml(template, seo));
      } catch (e) {
        vite.ssrFixStacktrace(e as Error);
        next(e);
      }
    });
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(
      express.static(distPath, {
        index: false,
        setHeaders: (res, filePath) => {
          const normalized = filePath.replace(/\\/g, '/');
          if (normalized.endsWith('/sw.js')) {
            res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
          } else if (normalized.endsWith('/index.html')) {
            res.setHeader('Cache-Control', 'no-cache');
          } else if (normalized.includes('/assets/quran/') && normalized.endsWith('.mp3')) {
            res.setHeader('Cache-Control', 'public, max-age=86400');
          } else if (
            normalized.includes('/assets/') &&
            !normalized.includes('/assets/aistudio/') &&
            /-[A-Za-z0-9_-]{6,}\.(?:js|mjs|css|woff2?)$/i.test(normalized)
          ) {
            // Vite emits content-hashed filenames, so browsers can safely keep them for 1 year
            res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
          } else if (/\.(?:png|jpg|jpeg|webp|svg|ico|woff2?)$/i.test(normalized)) {
            res.setHeader('Cache-Control', 'public, max-age=604800');
          } else if (normalized.endsWith('/manifest.json')) {
            res.setHeader('Cache-Control', 'public, max-age=3600');
          }
        },
      }),
    );
    app.get('*', async (req, res) => {
      const indexFile = path.join(distPath, 'index.html');
      if (!fs.existsSync(indexFile)) {
        res.status(404).send('Not found');
        return;
      }
      const pathname = req.path || '/';
      const feed = await loadLiveYouTubeFeed(false);
      const lib = buildSeoLibrary(feed);
      const seo = resolveRouteSeo(pathname, lib);
      const template = fs.readFileSync(indexFile, 'utf-8');
      res
        .status(seo.status)
        .set({
          'Content-Type': 'text/html; charset=utf-8',
          'Cache-Control': 'no-cache',
        })
        .end(injectSeoIntoHtml(template, seo));
    });
  }

  app.listen(port, '0.0.0.0', () => {
    console.log(`Server listening on http://localhost:${port}`);

    // Gentle non-blocking background auto-sync so visitors always receive fresh feeds
    const runBackgroundSync = () => {
      void Promise.allSettled([
        loadLiveYouTubeFeed(false),
        loadLiveTahajjudTracks(false),
        loadLiveYouTubeShorts(false),
      ]);
    };
    const warmTimer = setTimeout(runBackgroundSync, 5000);
    warmTimer.unref?.();
    const intervalTimer = setInterval(runBackgroundSync, 15 * 60 * 1000);
    intervalTimer.unref?.();
  });
}

void startServer();
