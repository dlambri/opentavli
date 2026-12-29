import { APP_NAME } from '@opentavli/protocol';

let page: string | null = null;
let yourTurn = false;

function show(): void {
  document.title = `${yourTurn ? '● ' : ''}${page === null ? APP_NAME : `${page} – ${APP_NAME}`}`;
}

/** Names the page in the tab of the browser. The start page has only the name of the app. */
export function setPageTitle(title: string | null): void {
  page = title;
  show();
}

/** Marks the tab, for players who look at another one while they wait. */
export function markYourTurn(on: boolean): void {
  yourTurn = on;
  show();
}
