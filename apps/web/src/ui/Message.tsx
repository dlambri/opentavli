import type { ErrorCode } from '@opentavli/protocol';
import { useMessages } from '../i18n.ts';
import { Link } from './Link.tsx';
import { describeError } from './texts.ts';

/** A page that only says what is wrong and leads back to the start. */
export function Message({ error, text }: { error?: ErrorCode; text?: string }) {
  const t = useMessages();
  return (
    <div className="page">
      <p role="alert">{error ? describeError(t, error) : text}</p>
      <p>
        <Link to="/">{t.startPage}</Link>
      </p>
    </div>
  );
}
