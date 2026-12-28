import { useEffect } from 'react';
import {
  buildCanonicalUrl,
  toAbsoluteAssetUrl,
} from '../config/seo';

interface SeoMetaOptions {
  title: string;
  description: string;
  noIndex?: boolean;
  robots?: string;
  ogImage?: string;
  ogType?: 'website' | 'video.other' | 'article';
  canonicalPath?: string;
}

function setMetaTag(selector: string, attribute: string, value: string) {
  let el = document.head.querySelector<HTMLMetaElement>(selector);
  if (!el) {
    el = document.createElement('meta');
    if (selector.includes('property=')) {
      const match = selector.match(/property="([^"]+)"/);
      if (match) el.setAttribute('property', match[1]);
    } else if (selector.includes('name=')) {
      const match = selector.match(/name="([^"]+)"/);
      if (match) el.setAttribute('name', match[1]);
    }
    document.head.appendChild(el);
  }
  el.setAttribute(attribute, value);
}

export function useSeoMeta({
  title,
  description,
  noIndex = false,
  robots,
  ogImage,
  ogType = 'website',
  canonicalPath,
}: SeoMetaOptions) {
  useEffect(() => {
    const cleanDescription = description.replace(/\s+/g, ' ').trim();
    const resolvedImage = toAbsoluteAssetUrl(ogImage);
    const canonicalUrl = buildCanonicalUrl(canonicalPath ?? window.location.pathname);

    document.title = title;
    setMetaTag('meta[name="description"]', 'content', cleanDescription);
    setMetaTag('meta[property="og:type"]', 'content', ogType);
    setMetaTag('meta[property="og:title"]', 'content', title);
    setMetaTag('meta[property="og:description"]', 'content', cleanDescription);
    setMetaTag('meta[property="og:image"]', 'content', resolvedImage);
    setMetaTag('meta[property="og:url"]', 'content', canonicalUrl);
    setMetaTag('meta[name="twitter:title"]', 'content', title);
    setMetaTag('meta[name="twitter:description"]', 'content', cleanDescription);
    setMetaTag('meta[name="twitter:image"]', 'content', resolvedImage);
    setMetaTag(
      'meta[name="robots"]',
      'content',
      robots ?? (noIndex ? 'noindex, nofollow' : 'index, follow'),
    );

    let canonical = document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]');
    if (!canonical) {
      canonical = document.createElement('link');
      canonical.rel = 'canonical';
      document.head.appendChild(canonical);
    }
    canonical.href = canonicalUrl;
  }, [title, description, noIndex, robots, ogImage, ogType, canonicalPath]);
}
