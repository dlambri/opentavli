import { useId, useState } from 'react';
import { useMessages } from '../i18n.ts';

/** A link to a page of this app, to copy or to select by hand. */
export function CopyLink({ path }: { path: string }) {
  const t = useMessages();
  const linkId = useId();
  const [copied, setCopied] = useState('');
  const link = new URL(path, location.href).href;
  return (
    <div className="copy">
      <label htmlFor={linkId}>{t.shareLink}</label>
      <input
        id={linkId}
        readOnly
        value={link}
        onFocus={({ target }) => {
          target.select();
        }}
      />
      <button
        type="button"
        onClick={() => {
          navigator.clipboard.writeText(link).then(
            () => {
              setCopied(link);
            },
            () => {
              // Not allowed. The link can still be selected and copied by hand.
              document.getElementById(linkId)?.focus();
            },
          );
        }}
      >
        {t.copy}
      </button>
      <span role="status">{copied === link && t.copied}</span>
    </div>
  );
}
