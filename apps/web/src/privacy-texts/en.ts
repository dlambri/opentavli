import type { PrivacyTexts } from '../privacy.ts';

export const en: PrivacyTexts = {
  who: 'OpenTavli is a free site for playing tavli, without advertising and without tracking. This person runs it and is responsible for your data. Write to them with any question about it.',
  storeTitle: 'What we store, why, and for how long',
  storeIntro:
    'You can learn, solve puzzles and play with someone at the same device without giving us any data about you. When you play online or against the computer, we store the following.',
  howLong: 'How long:',
  data: {
    account: {
      what: 'Name, email address, language, password (only as a hash)',
      why: 'Your account, links to confirm it or replace the password, and emails when someone invites you to a match. You can turn those off on your account page.',
      howLong:
        'Until you delete the account. An account that is not confirmed goes after 24 hours.',
    },
    matches: {
      what: 'Matches with every roll and move, results and times',
      why: 'Play, replays, the public dice check, tournaments.',
      howLong: 'Without a time limit. When you delete the account, your name is removed from them.',
    },
    computerGames: {
      what: 'Games against the computer with every roll and move, result and time, and your name if you are signed in',
      why: 'So that the administrators can see what is played on this site.',
      howLong: 'Without a time limit. When you delete the account, your name is removed from them.',
    },
    ratings: {
      what: 'Ratings, players you follow or block',
      why: 'Finding suitable opponents, leaderboards.',
      howLong: 'Until you delete the account.',
    },
    chat: {
      what: 'Chat messages',
      why: 'The conversation in a match.',
      howLong: 'Until you delete the account. Messages of guests stay with the match.',
    },
    reports: {
      what: 'Reports, with the chat of the match',
      why: 'So that a moderator can decide.',
      howLong: 'Until the reported account is deleted.',
    },
    decisions: {
      what: 'Decisions of moderators',
      why: 'To check them later.',
      howLong: 'Without a time limit, without the name of a deleted account.',
    },
    signals: {
      what: 'Comparison of your rated matches with the engine',
      why: 'A hint of unfair help. A person always decides.',
      howLong: 'Until you delete the account.',
    },
    push: {
      what: 'Address of your browser for notifications',
      why: 'Only if you turn notifications on.',
      howLong: 'Until you turn them off, sign out or delete the account.',
    },
    guest: {
      what: 'A random number for guests',
      why: 'So that you find your match again.',
      howLong: '30 days after the last visit, or as long as a match belongs to it.',
    },
    logs: {
      what: 'IP address, time and address of each request, in logs',
      why: 'Keeping the site running and stopping abuse.',
      howLong: '6 months.',
    },
    backups: {
      what: 'Backups of the database',
      why: 'To restore it after a failure.',
      howLong: '14 days.',
    },
  },
  store: [
    'A paused match, or one without a time limit, is deleted or ends without a result after 90 days without play.',
    'We need the account data to provide the service you ask for. Logs, reports and the comparison with the engine serve our interest in a site that is safe and fair. Notifications need your consent, and you can take it back at any time.',
    'Everyone can see your name, the day you joined, your ratings and your finished matches. Matches from the lobby and from tournaments can be watched while they are played. Of all users, only the administrators of this site can see your email address. The administrators can see all matches, also private ones and those against the computer, and watch them while they are played.',
  ],
  age: (years) => `You must be at least ${years} years old to create an account.`,
  othersTitle: 'Who else gets data',
  othersIntro:
    'We do not sell data and do not pass it on for advertising. The database is on our own server in Switzerland. Three kinds of companies are involved, and they may process data outside Switzerland and the EU:',
  others: {
    Cloudflare:
      'carries all traffic between you and our server. It sees your IP address and can technically read what is sent. It also stores encrypted copies of our backups in the EU, which it cannot read.',
    Resend:
      'delivers our emails. It gets your email address, your name and the text of the email. It stores all data, including details about emails, logs and API records, in the United States.',
  },
  browserMaker: 'The maker of your browser',
  browserMakerText:
    '(Google, Mozilla, Apple or Microsoft) passes on notifications, if you turn them on. Their text is encrypted, and only your browser can read it.',
  browserTitle: 'Cookies and storage in your browser',
  browser: [
    'We use only what the site needs to work, so there is no cookie banner. One cookie keeps you signed in, and one lets a guest find their match again. Both last 30 days after your last visit.',
    'Your settings, your progress in lessons and puzzles, matches saved on the device and a copy of the app for playing offline stay in your browser. Of these, only matches against the computer are also sent to us. You can delete them in the settings of the browser.',
  ],
  rightsTitle: 'Your rights',
  rights: [
    'On your account page you can download your data and delete your account at once. After that, copies stay in backups for up to 14 days. If your account is suspended when you delete it, a hash of your email address stays until the suspension ends.',
    'You can also ask us what we store about you, have it corrected or deleted, object to its use, or ask us to limit it. Write to the email address above.',
    'If you think that we handle your data wrongly, you can complain to the Federal Data Protection and Information Commissioner (FDPIC) in Switzerland, or to the data protection authority where you live in the EU.',
  ],
  changesTitle: 'Changes',
  changes:
    'When the site starts to store something new, we change this notice first. The date at the top says which version you are reading.',
};
