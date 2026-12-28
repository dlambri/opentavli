import { MAX_REPORT_LENGTH, REPORT_REASONS, type CreateReport } from '@opentavli/protocol';
import { useMutation } from '@tanstack/react-query';
import { useState } from 'react';
import { useMessages } from '../i18n.ts';
import { errorCode, sendReport } from '../online/api.ts';
import { Dialog } from './Dialog.tsx';
import { describeError, describeReason } from './texts.ts';

/** The button that opens the form to report someone. */
export function ReportButton({ name, matchId }: { name: string; matchId?: string }) {
  const t = useMessages();
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        onClick={() => {
          setOpen(true);
        }}
      >
        {t.report}
      </button>
      {open && (
        <ReportDialog
          name={name}
          matchId={matchId}
          onClose={() => {
            setOpen(false);
          }}
        />
      )}
    </>
  );
}

function ReportDialog(props: { name: string; matchId: string | undefined; onClose: () => void }) {
  const { name, matchId, onClose } = props;
  const t = useMessages();
  const [reason, setReason] = useState<CreateReport['reason']>(
    matchId === undefined ? 'name' : 'chat',
  );
  const [text, setText] = useState('');
  const send = useMutation({
    mutationFn: () => sendReport({ name, reason, text, ...(matchId !== undefined && { matchId }) }),
  });
  return (
    <Dialog title={t.reportTitle(name)} onClose={onClose}>
      {send.isSuccess ? (
        <>
          <p role="status">{t.reportSent}</p>
          <div className="buttons">
            <button type="button" className="primary" autoFocus onClick={onClose}>
              {t.close}
            </button>
          </div>
        </>
      ) : (
        <form
          className="form"
          onSubmit={(event) => {
            event.preventDefault();
            if (!send.isPending) send.mutate();
          }}
        >
          <p>
            {t.reportText} {matchId !== undefined && t.reportChat}
          </p>
          <div>
            {REPORT_REASONS.map((option) => (
              <label className="check" key={option}>
                <input
                  type="radio"
                  name="reason"
                  checked={reason === option}
                  onChange={() => {
                    setReason(option);
                  }}
                />
                <span>{describeReason(t, option)}</span>
              </label>
            ))}
          </div>
          <label>
            <span>{t.reportDetails}</span>
            <textarea
              rows={3}
              maxLength={MAX_REPORT_LENGTH}
              value={text}
              onChange={({ target }) => {
                setText(target.value);
              }}
            />
          </label>
          {send.error && <p role="alert">{describeError(t, errorCode(send.error))}</p>}
          <div className="buttons">
            <button type="button" onClick={onClose}>
              {t.cancel}
            </button>
            <button type="submit" className="primary" aria-disabled={send.isPending}>
              {t.send}
            </button>
          </div>
        </form>
      )}
    </Dialog>
  );
}
