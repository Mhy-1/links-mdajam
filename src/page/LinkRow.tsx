import type { LinkItem } from '../data/content.ts';
import { parseInstant } from '../engine/schedule.ts';
import { formatInstant } from '../lib/format.ts';
import { destination, opensInNewTab } from '../lib/safe-href.ts';
import { Face } from '../ui/Face.tsx';

export function LinkRow({ link, now }: { link: LinkItem; now: number }) {
  const end = parseInstant(link.endsAt);
  const newTab = opensInNewTab(link.href);
  return (
    <li>
      <a className="link" href={link.href} {...(newTab && { target: '_blank', rel: 'noopener noreferrer' })}>
        <Face src={link.iconUrl} name={link.name} size={44} />
        <span className="link-name">
          <bdi>{link.name}</bdi>
        </span>
        <span className="link-note">
          {typeof end === 'number' ? `Until ${formatInstant(end, now)}` : destination(link.href)}
        </span>
        {newTab && <span className="unseen">, opens in a new tab</span>}
      </a>
    </li>
  );
}
