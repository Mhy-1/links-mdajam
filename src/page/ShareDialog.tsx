import { useRef, useState } from 'react';
import shareCode from 'virtual:share-code';
import { site } from '../site.ts';
import { CloseIcon, ShareIcon } from '../ui/icons.tsx';

const EDGE = 1024;

/** Draws the code on a canvas, so the download needs no server. */
async function drawCode(): Promise<Blob | null> {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = EDGE;
  const pen = canvas.getContext('2d');
  if (!pen) return null;
  pen.fillStyle = '#fff';
  pen.fillRect(0, 0, EDGE, EDGE);
  pen.scale(EDGE / shareCode.size, EDGE / shareCode.size);
  pen.fillStyle = '#000';
  pen.fill(new Path2D(shareCode.path));
  return new Promise((resolve) => canvas.toBlob(resolve, 'image/png'));
}

async function downloadCode() {
  const image = await drawCode();
  if (!image) return;
  const anchor = document.createElement('a');
  anchor.href = URL.createObjectURL(image);
  anchor.download = 'links-qr.png';
  anchor.click();
  setTimeout(() => URL.revokeObjectURL(anchor.href), 1000);
}

export function ShareDialog() {
  const dialog = useRef<HTMLDialogElement>(null);
  const [note, setNote] = useState('');

  const open = () => {
    setNote('');
    dialog.current?.showModal();
  };

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(site.publicUrl);
      setNote('Link copied.');
    } catch {
      setNote('Copying is blocked here. Select the address above instead.');
    }
  };

  // Rejects when the visitor closes the share sheet, which is not an error.
  const share = () => navigator.share({ title: document.title, url: site.publicUrl }).catch(() => {});

  return (
    <>
      <button type="button" className="text-button" onClick={open}>
        <ShareIcon /> Share
      </button>
      <dialog
        ref={dialog}
        className="share"
        aria-labelledby="share-title"
        onClick={(event) => event.target === dialog.current && dialog.current.close()}
      >
        <div className="share-body">
          <div className="share-top">
            <h2 id="share-title">Share this page</h2>
            <button type="button" className="icon-button" onClick={() => dialog.current?.close()} aria-label="Close">
              <CloseIcon />
            </button>
          </div>
          <svg className="share-code" viewBox={`0 0 ${shareCode.size} ${shareCode.size}`} role="img" aria-label={`QR code for ${site.publicUrl}`}>
            <path d={shareCode.path} />
          </svg>
          <p className="share-url">{site.publicUrl.replace(/^https?:\/\//, '')}</p>
          <div className="share-actions">
            <button type="button" className="button" onClick={copy}>
              Copy link
            </button>
            {'share' in navigator && (
              <button type="button" className="button quiet" onClick={share}>
                Send to…
              </button>
            )}
            <button type="button" className="button quiet" onClick={downloadCode}>
              Save QR code
            </button>
          </div>
          <p role="status">{note}</p>
        </div>
      </dialog>
    </>
  );
}
