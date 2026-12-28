import { useMessages } from '../i18n.ts';
import { useAccount } from './account.ts';
import { Link } from './Link.tsx';

export function SignInNote() {
  const t = useMessages();
  return (
    <p>
      {t.ratedNeedsAccount} <Link to="/sign-in">{t.signIn}</Link>
    </p>
  );
}

/** The choice of a rated match, or how to get it. */
export function RatedChoice(props: { checked: boolean; onChange: (rated: boolean) => void }) {
  const { checked, onChange } = props;
  const t = useMessages();
  const { data: account } = useAccount();
  if (!account) return <SignInNote />;
  return (
    <label className="check">
      <input
        type="checkbox"
        checked={checked}
        onChange={({ target }) => {
          onChange(target.checked);
        }}
      />
      <span>{t.ratedMatch}</span>
    </label>
  );
}
