import { useState } from 'react';
import { initial } from '../lib/format.ts';

/**
 * A round picture that is never broken. Images come from the server in unknown
 * colours and may be missing offline, so they sit on a mid-tone plate that both
 * black and white artwork stand out from, and fall back to an initial.
 */
export function Face({ src, name, size, className = '' }: { src: string; name: string; size: number; className?: string }) {
  const [failed, setFailed] = useState('');
  return (
    <span className={`face ${className}`} aria-hidden="true">
      {src && failed !== src ? (
        <img src={src} alt="" width={size} height={size} decoding="async" onError={() => setFailed(src)} />
      ) : (
        initial(name)
      )}
    </span>
  );
}
