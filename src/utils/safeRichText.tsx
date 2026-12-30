import React from 'react';
import { optimizeStorageUrl } from '../lib/media';

function isSafeImageSrc(raw: string): boolean {
  const s = raw.trim();
  if (!s) return false;
  if (s.startsWith('https://') || s.startsWith('http://')) return true;
  if (s.startsWith('/') && !s.startsWith('//')) return true;
  return false;
}

/**
 * Safely converts simple rich-text HTML (<b>, <strong>, <i>, <em>, <ul>, <ol>, <li>, <p>, <br>, <div dir="ltr|rtl">, <img>)
 * into React nodes without dangerouslySetInnerHTML or script injection risk.
 */
export function SafeRichText({ html, className = '' }: { html: string; className?: string }) {
  if (!html) return null;

  // Plain text without HTML tags
  if (!/<[a-z][\s\S]*>/i.test(html)) {
    return <p className={`${className} whitespace-pre-line`}>{html}</p>;
  }

  if (typeof DOMParser === 'undefined') {
    return <p className={`${className} whitespace-pre-line`}>{html.replace(/<[^>]*>/g, '')}</p>;
  }

  const doc = new DOMParser().parseFromString(html, 'text/html');

  const renderNode = (node: ChildNode, key: number): React.ReactNode => {
    if (node.nodeType === Node.TEXT_NODE) {
      return node.textContent;
    }
    if (node.nodeType !== Node.ELEMENT_NODE) return null;
    const el = node as HTMLElement;
    const tag = el.tagName.toLowerCase();
    const children = Array.from(el.childNodes).map((c, idx) => renderNode(c, idx));

    switch (tag) {
      case 'b':
      case 'strong':
        return <strong key={key} className="font-bold">{children}</strong>;
      case 'i':
      case 'em':
        return <em key={key} className="italic">{children}</em>;
      case 'br':
        return <br key={key} />;
      case 'ul':
        return <ul key={key} className="list-disc pr-5 pl-5 my-1 space-y-0.5">{children}</ul>;
      case 'ol':
        return <ol key={key} className="list-decimal pr-5 pl-5 my-1 space-y-0.5">{children}</ol>;
      case 'li':
        return <li key={key}>{children}</li>;
      case 'img': {
        const rawSrc = (el.getAttribute('src') || '').trim();
        if (!isSafeImageSrc(rawSrc)) return null;
        const alt = (el.getAttribute('alt') || 'صورة الوصف').slice(0, 120);
        const src = optimizeStorageUrl(rawSrc, { width: 480, quality: 78 });
        return (
          <img
            key={key}
            src={src}
            alt={alt}
            loading="lazy"
            decoding="async"
            referrerPolicy="no-referrer"
            className="block max-w-[200px] sm:max-w-[240px] max-h-[180px] w-auto h-auto rounded-xl object-contain my-2 border border-slate-100 shadow-xs"
          />
        );
      }
      case 'p':
      case 'div': {
        const rawDir = el.getAttribute('dir');
        const dir = rawDir === 'ltr' || rawDir === 'rtl' ? rawDir : undefined;
        return (
          <div key={key} dir={dir} className="mb-1 last:mb-0">
            {children}
          </div>
        );
      }
      default:
        return <React.Fragment key={key}>{children}</React.Fragment>;
    }
  };

  return (
    <div className={className}>
      {Array.from(doc.body.childNodes).map((n, idx) => renderNode(n, idx))}
    </div>
  );
}
