import type { CSSProperties } from 'react';
import type { LinkItem } from '../data/content.ts';
import { parseInstant } from '../engine/schedule.ts';
import { formatInstant } from '../lib/format.ts';
import { opensInNewTab } from '../lib/safe-href.ts';

/** On a wide page a longer name is set smaller, and beyond 17 letters it takes a second line. */
const fit = (name: string) => ({
  className: name.length > 17 ? 'name long' : 'name',
  style: { '--letters': name.length } as CSSProperties,
});

export function LinkRow({ link, now }: { link: LinkItem; now: number }) {
  const end = parseInstant(link.endsAt);
  const newTab = opensInNewTab(link.href);
  return (
    <li>
      <a className="row" href={link.href} {...(newTab && { target: '_blank', rel: 'noopener noreferrer' })}>
        <span className="label">
          <span {...fit(link.name)} dir="auto">
            {link.name}
          </span>
          {typeof end === 'number' && <span className="until">Until {formatInstant(end, now)}</span>}
        </span>
        {link.nameArabic && (
          <span {...fit(link.nameArabic)} lang="ar" dir="rtl">
            {link.nameArabic}
          </span>
        )}
        {newTab && <span className="unseen">, opens in a new tab</span>}
      </a>
    </li>
  );
}
