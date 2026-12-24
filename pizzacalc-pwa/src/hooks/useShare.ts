import { useState } from 'react';

export type ShareStatus = 'idle' | 'copied' | 'failed';

/** Shares text through the system share sheet, or copies it to the clipboard. */
export function useShare() {
  const [status, setStatus] = useState<ShareStatus>('idle');

  const flash = (s: ShareStatus) => {
    setStatus(s);
    setTimeout(() => setStatus('idle'), 2000);
  };

  const copy = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      flash('copied');
    } catch {
      flash('failed');
    }
  };

  const share = async (title: string, text: string) => {
    if (!navigator.share) return copy(text);
    try {
      await navigator.share({ title, text });
    } catch (e) {
      // Closing the share sheet is not an error
      if ((e as Error).name !== 'AbortError') await copy(text);
    }
  };

  return { status, share, copy };
}

export function shareLabel(status: ShareStatus, idle: string): string {
  return status === 'copied' ? 'Copied to clipboard' : status === 'failed' ? 'Could not copy' : idle;
}
