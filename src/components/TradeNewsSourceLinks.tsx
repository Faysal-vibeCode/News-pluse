import type { TradeNewsSource } from '../types/newspulse';
import { normalizeHttpUrl } from '../utils/renderUrls';

export function TradeNewsSourceLinks({ sources }: { sources: TradeNewsSource[] }) {
  const links = sources.flatMap(({ url, title }) => {
    const href = normalizeHttpUrl(url);
    return href ? [{ href, title }] : [];
  });
  if (links.length === 0) return null;

  return (
    <div className="flex flex-wrap items-center gap-2 text-xs text-light-on-surface-variant">
      <span className="font-label text-label-sm">Live AI Sources:</span>
      {links.map(({ href, title }) => (
        <a
          key={href}
          href={href}
          target="_blank"
          rel="noopener noreferrer"
          className="px-2.5 py-0.5 rounded-full bg-light-surface-container-low border border-light-outline-variant/60 hover:border-light-primary text-light-primary truncate max-w-[200px]"
        >
          {title}
        </a>
      ))}
    </div>
  );
}
