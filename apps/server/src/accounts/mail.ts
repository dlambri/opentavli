import { APP_NAME, type MailLocale } from '@opentavli/protocol';
import { createTransport } from 'nodemailer';

export interface Mail {
  to: string;
  subject: string;
  text: string;
}

export interface Mailer {
  send: (mail: Mail) => Promise<void>;
}

export function smtpMailer(url: string, from: string): Mailer {
  const transport = createTransport(url, { from });
  return {
    send: async (mail) => {
      await transport.sendMail(mail);
    },
  };
}

type Text = (name: string, link: string) => Omit<Mail, 'to'>;
type MailKind = 'confirm' | 'reset' | 'exists';

const en: Record<MailKind, Text> = {
  confirm: (name, link) => ({
    subject: `Confirm your ${APP_NAME} account`,
    text: `Hello ${name},

open this link to confirm your email address and start playing:
${link}

The link works for 24 hours. If you did not create this account, ignore this email.`,
  }),
  reset: (name, link) => ({
    subject: `Choose a new ${APP_NAME} password`,
    text: `Hello ${name},

open this link to choose a new password:
${link}

The link works for one hour. If you did not ask for it, ignore this email. Your password stays the same.`,
  }),
  exists: (name, link) => ({
    subject: `You already have an ${APP_NAME} account`,
    text: `Hello ${name},

someone tried to create an account with this email address, but you already have one. If it was you, sign in or ask for a new password here:
${link}

If it was not you, ignore this email.`,
  }),
};

const el: Record<MailKind, Text> = {
  confirm: (name, link) => ({
    subject: `Επιβεβαίωσε τον λογαριασμό σου στο ${APP_NAME}`,
    text: `Γεια σου ${name},

άνοιξε αυτόν τον σύνδεσμο για να επιβεβαιώσεις το email σου και να αρχίσεις να παίζεις:
${link}

Ο σύνδεσμος ισχύει για 24 ώρες. Αν δεν έφτιαξες εσύ αυτόν τον λογαριασμό, αγνόησε αυτό το μήνυμα.`,
  }),
  reset: (name, link) => ({
    subject: `Διάλεξε νέο κωδικό για το ${APP_NAME}`,
    text: `Γεια σου ${name},

άνοιξε αυτόν τον σύνδεσμο για να διαλέξεις νέο κωδικό:
${link}

Ο σύνδεσμος ισχύει για μία ώρα. Αν δεν το ζήτησες εσύ, αγνόησε αυτό το μήνυμα. Ο κωδικός σου δεν αλλάζει.`,
  }),
  exists: (name, link) => ({
    subject: `Έχεις ήδη λογαριασμό στο ${APP_NAME}`,
    text: `Γεια σου ${name},

κάποιος προσπάθησε να φτιάξει λογαριασμό με αυτό το email, αλλά έχεις ήδη έναν. Αν ήσουν εσύ, συνδέσου ή ζήτησε νέο κωδικό εδώ:
${link}

Αν δεν ήσουν εσύ, αγνόησε αυτό το μήνυμα.`,
  }),
};

const texts: Record<MailLocale, Record<MailKind, Text>> = { en, el };

export const writeMail = (
  kind: MailKind,
  locale: MailLocale,
  user: { name: string; email: string },
  link: string,
): Mail => ({ to: user.email, ...texts[locale][kind](user.name, link) });
