import { useRef, useState } from 'react';
import { useText } from '../i18n';
import { Dialog } from './Dialog';
import { UiIcon } from './UiIcon';
import { copyFrom, linkTo } from './share';

/** A link that gives somebody else the same puzzle. */
export const ShareDialog = ({ code, onClose }: { code: string; onClose: () => void }) => {
  const t = useText();
  const field = useRef<HTMLInputElement>(null);
  const [copied, setCopied] = useState(false);
  const { url, reach } = linkTo(location.href, code);
  return (
    <Dialog open onClose={onClose} label={t.shareTitle}>
      <h2>{t.shareTitle}</h2>
      <p>{t.shareIntro}</p>
      <input ref={field} type="text" className="link" readOnly value={url} aria-label={t.link} onFocus={(e) => e.target.select()} />
      {reach !== 'everyone' && <p className="hint">{t.shareReach[reach]}</p>}
      <div className="dialog-actions">
        <button onClick={onClose}>{t.close}</button>
        <button className="primary" onClick={async () => setCopied(await copyFrom(field.current!))}>
          <UiIcon name={copied ? 'check' : 'link'} /><span role="status">{copied ? t.copied : t.copyLink}</span>
        </button>
      </div>
    </Dialog>
  );
};
