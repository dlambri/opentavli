import { APP_NAME, type Locale } from '@opentavli/protocol';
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

const de: Record<MailKind, Text> = {
  confirm: (name, link) => ({
    subject: `Bestätige dein Konto bei ${APP_NAME}`,
    text: `Hallo ${name},

öffne diesen Link, um deine E-Mail-Adresse zu bestätigen und loszuspielen:
${link}

Der Link gilt 24 Stunden. Wenn du dieses Konto nicht erstellt hast, ignoriere diese E-Mail.`,
  }),
  reset: (name, link) => ({
    subject: `Wähle ein neues Passwort für ${APP_NAME}`,
    text: `Hallo ${name},

öffne diesen Link, um ein neues Passwort zu wählen:
${link}

Der Link gilt eine Stunde. Wenn du ihn nicht angefordert hast, ignoriere diese E-Mail. Dein Passwort bleibt gleich.`,
  }),
  exists: (name, link) => ({
    subject: `Du hast schon ein Konto bei ${APP_NAME}`,
    text: `Hallo ${name},

jemand wollte mit dieser E-Mail-Adresse ein Konto erstellen, aber du hast schon eines. Wenn du das warst, melde dich an oder fordere hier ein neues Passwort an:
${link}

Wenn du es nicht warst, ignoriere diese E-Mail.`,
  }),
};

const es: Record<MailKind, Text> = {
  confirm: (name, link) => ({
    subject: `Confirma tu cuenta de ${APP_NAME}`,
    text: `Hola ${name},

abre este enlace para confirmar tu correo electrónico y empezar a jugar:
${link}

El enlace vale durante 24 horas. Si no has creado esta cuenta, ignora este correo.`,
  }),
  reset: (name, link) => ({
    subject: `Elige una nueva contraseña para ${APP_NAME}`,
    text: `Hola ${name},

abre este enlace para elegir una nueva contraseña:
${link}

El enlace vale durante una hora. Si no lo has pedido, ignora este correo. Tu contraseña sigue siendo la misma.`,
  }),
  exists: (name, link) => ({
    subject: `Ya tienes una cuenta de ${APP_NAME}`,
    text: `Hola ${name},

alguien ha intentado crear una cuenta con este correo electrónico, pero ya tienes una. Si has sido tú, inicia sesión o pide una nueva contraseña aquí:
${link}

Si no has sido tú, ignora este correo.`,
  }),
};

const it: Record<MailKind, Text> = {
  confirm: (name, link) => ({
    subject: `Conferma il tuo account ${APP_NAME}`,
    text: `Ciao ${name},

apri questo link per confermare il tuo indirizzo email e iniziare a giocare:
${link}

Il link vale 24 ore. Se non hai creato tu questo account, ignora questa email.`,
  }),
  reset: (name, link) => ({
    subject: `Scegli una nuova password per ${APP_NAME}`,
    text: `Ciao ${name},

apri questo link per scegliere una nuova password:
${link}

Il link vale un’ora. Se non l’hai chiesto tu, ignora questa email. La tua password resta la stessa.`,
  }),
  exists: (name, link) => ({
    subject: `Hai già un account ${APP_NAME}`,
    text: `Ciao ${name},

qualcuno ha provato a creare un account con questo indirizzo email, ma ne hai già uno. Se eri tu, accedi o chiedi qui una nuova password:
${link}

Se non eri tu, ignora questa email.`,
  }),
};

const ro: Record<MailKind, Text> = {
  confirm: (name, link) => ({
    subject: `Confirmă-ți contul ${APP_NAME}`,
    text: `Salut ${name},

deschide acest link ca să îți confirmi adresa de email și să începi să joci:
${link}

Linkul este valabil 24 de ore. Dacă nu ai creat tu acest cont, ignoră acest email.`,
  }),
  reset: (name, link) => ({
    subject: `Alege o parolă nouă pentru ${APP_NAME}`,
    text: `Salut ${name},

deschide acest link ca să alegi o parolă nouă:
${link}

Linkul este valabil o oră. Dacă nu l-ai cerut tu, ignoră acest email. Parola ta rămâne aceeași.`,
  }),
  exists: (name, link) => ({
    subject: `Ai deja un cont ${APP_NAME}`,
    text: `Salut ${name},

cineva a încercat să creeze un cont cu această adresă de email, dar ai deja unul. Dacă ai fost tu, conectează-te sau cere o parolă nouă aici:
${link}

Dacă nu ai fost tu, ignoră acest email.`,
  }),
};

const fr: Record<MailKind, Text> = {
  confirm: (name, link) => ({
    subject: `Confirmez votre compte ${APP_NAME}`,
    text: `Bonjour ${name},

ouvrez ce lien pour confirmer votre adresse e-mail et commencer à jouer :
${link}

Le lien est valable 24 heures. Si vous n’avez pas créé ce compte, ignorez cet e-mail.`,
  }),
  reset: (name, link) => ({
    subject: `Choisissez un nouveau mot de passe pour ${APP_NAME}`,
    text: `Bonjour ${name},

ouvrez ce lien pour choisir un nouveau mot de passe :
${link}

Le lien est valable une heure. Si vous ne l’avez pas demandé, ignorez cet e-mail. Votre mot de passe ne change pas.`,
  }),
  exists: (name, link) => ({
    subject: `Vous avez déjà un compte ${APP_NAME}`,
    text: `Bonjour ${name},

quelqu’un a essayé de créer un compte avec cette adresse e-mail, mais vous en avez déjà un. Si c’était vous, connectez-vous ou demandez un nouveau mot de passe ici :
${link}

Si ce n’était pas vous, ignorez cet e-mail.`,
  }),
};

const texts: Record<Locale, Record<MailKind, Text>> = { en, el, de, es, it, ro, fr };

export const writeMail = (
  kind: MailKind,
  locale: Locale,
  user: { name: string; email: string },
  link: string,
): Mail => ({ to: user.email, ...texts[locale][kind](user.name, link) });
