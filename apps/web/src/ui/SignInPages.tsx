import { MIN_AGE, MIN_PASSWORD_LENGTH } from '@opentavli/protocol';
import { useMutation } from '@tanstack/react-query';
import { useId, useState, type ReactNode } from 'react';
import { useMessages } from '../i18n.ts';
import {
  confirmEmail,
  errorCode,
  forgotPassword,
  resetPassword,
  signIn,
  signUp,
} from '../online/api.ts';
import { navigate, previousPath } from '../router.ts';
import { useSettings } from '../settings.ts';
import { useAccountChanged, useSite } from './account.ts';
import { Link } from './Link.tsx';
import { Message } from './Message.tsx';
import { describeError } from './texts.ts';

interface FieldProps {
  label: string;
  type?: 'text' | 'email' | 'password';
  autoComplete: string;
  value: string;
  onChange: (value: string) => void;
  hint?: string;
  minLength?: number;
  maxLength?: number;
  pattern?: string;
  /** The id of a list with suggestions. */
  list?: string;
  optional?: boolean;
}

export function Field({ label, hint, onChange, type = 'text', optional, ...input }: FieldProps) {
  const hintId = useId();
  return (
    <label>
      <span>{label}</span>
      <input
        {...input}
        type={type}
        required={!optional}
        autoCapitalize="none"
        spellCheck={false}
        aria-describedby={hint === undefined ? undefined : hintId}
        onChange={({ target }) => {
          onChange(target.value);
        }}
      />
      {hint !== undefined && <small id={hintId}>{hint}</small>}
    </label>
  );
}

interface FormPageProps {
  title: string;
  text?: string;
  button: string;
  /** Sends the form. */
  submit: () => Promise<unknown>;
  onDone: () => void | Promise<void>;
  children: ReactNode;
  links?: ReactNode;
}

function FormPage({ title, text, button, submit, onDone, children, links }: FormPageProps) {
  const t = useMessages();
  const send = useMutation({ mutationFn: submit, onSuccess: onDone });
  return (
    <div className="page">
      <h2>{title}</h2>
      {text !== undefined && <p>{text}</p>}
      <form
        className="form"
        onSubmit={(event) => {
          event.preventDefault();
          if (!send.isPending) send.mutate();
        }}
      >
        {children}
        {send.error && <p role="alert">{describeError(t, errorCode(send.error))}</p>}
        <button type="submit" className="primary" aria-disabled={send.isPending}>
          {button}
        </button>
      </form>
      {links}
    </div>
  );
}

function useNewPassword() {
  const t = useMessages();
  const [password, setPassword] = useState('');
  const field = (label: string) => (
    <Field
      label={label}
      type="password"
      autoComplete="new-password"
      minLength={MIN_PASSWORD_LENGTH}
      maxLength={200}
      hint={t.passwordHint(MIN_PASSWORD_LENGTH)}
      value={password}
      onChange={setPassword}
    />
  );
  return [password, field] as const;
}

/** The secret of a link from an email. It never leaves the browser before the form is sent. */
const linkToken = (): string => location.hash.slice(1);

export function SignInPage() {
  const t = useMessages();
  const { locale } = useSettings();
  const changed = useAccountChanged();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  // Someone who was invited, or came from an email about it, goes back there.
  const [origin] = useState(() => {
    const path = previousPath();
    return path?.startsWith('/match/') || path === '/account' ? path : null;
  });
  return (
    <FormPage
      title={t.signIn}
      button={t.signIn}
      submit={() => signIn({ email, password, locale })}
      onDone={async () => {
        await changed();
        navigate(origin ?? '/lobby');
      }}
      links={
        <p className="links">
          <Link to="/forgot">{t.forgotPassword}</Link>
          <span>
            {t.noAccount} <Link to="/sign-up">{t.signUp}</Link>
          </span>
        </p>
      }
    >
      <Field
        label={t.email}
        type="email"
        autoComplete="username"
        value={email}
        onChange={setEmail}
      />
      <Field
        label={t.password}
        type="password"
        autoComplete="current-password"
        value={password}
        onChange={setPassword}
      />
    </FormPage>
  );
}

function CheckMail({ text }: { text: string }) {
  const t = useMessages();
  return (
    <div className="page">
      <h2>{t.checkMail}</h2>
      <p role="status">{text}</p>
    </div>
  );
}

export function SignUpPage() {
  const t = useMessages();
  const { locale } = useSettings();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, passwordField] = useNewPassword();
  const [sent, setSent] = useState(false);
  const { data: site } = useSite();
  if (sent) return <CheckMail text={t.confirmSent(email)} />;
  if (site?.signUps === false) return <Message text={t.signUpsClosed} />;
  return (
    <FormPage
      title={t.signUp}
      button={t.signUp}
      submit={() => signUp({ name, email, password, locale })}
      onDone={() => {
        setSent(true);
      }}
      links={
        <p className="links">
          <span>
            {t.haveAccount} <Link to="/sign-in">{t.signIn}</Link>
          </span>
        </p>
      }
    >
      <Field
        label={t.name}
        autoComplete="nickname"
        pattern="[0-9A-Za-z][0-9A-Za-z_\-]{2,19}"
        hint={t.nameHint}
        value={name}
        onChange={setName}
      />
      <Field
        label={t.email}
        type="email"
        autoComplete="username"
        value={email}
        onChange={setEmail}
      />
      {passwordField(t.password)}
      <label className="check">
        <input type="checkbox" required />
        {t.oldEnough(MIN_AGE)}
      </label>
      <p>
        <Link to="/privacy">{t.privacy}</Link>
      </p>
    </FormPage>
  );
}

export function ConfirmPage() {
  const t = useMessages();
  const changed = useAccountChanged();
  const [password, setPassword] = useState('');
  return (
    <FormPage
      title={t.confirmTitle}
      text={t.confirmText}
      button={t.confirm}
      submit={() => confirmEmail({ token: linkToken(), password })}
      onDone={async () => {
        await changed();
        navigate('/lobby');
      }}
    >
      <Field
        label={t.password}
        type="password"
        autoComplete="current-password"
        value={password}
        onChange={setPassword}
      />
    </FormPage>
  );
}

export function ForgotPage() {
  const t = useMessages();
  const { locale } = useSettings();
  const [email, setEmail] = useState('');
  const [sent, setSent] = useState(false);
  if (sent) return <CheckMail text={t.resetSent(email)} />;
  return (
    <FormPage
      title={t.forgotPassword}
      text={t.forgotText}
      button={t.sendLink}
      submit={() => forgotPassword({ email, locale })}
      onDone={() => {
        setSent(true);
      }}
    >
      <Field
        label={t.email}
        type="email"
        autoComplete="username"
        value={email}
        onChange={setEmail}
      />
    </FormPage>
  );
}

export function ResetPage() {
  const t = useMessages();
  const changed = useAccountChanged();
  const [password, passwordField] = useNewPassword();
  return (
    <FormPage
      title={t.resetTitle}
      text={t.resetText}
      button={t.save}
      submit={() => resetPassword({ token: linkToken(), password })}
      onDone={async () => {
        await changed();
        navigate('/lobby');
      }}
    >
      {passwordField(t.newPassword)}
    </FormPage>
  );
}
