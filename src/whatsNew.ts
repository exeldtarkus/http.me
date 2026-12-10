import { esc, webviewPage } from './webviewPage';

export type ReleaseItem = { kind: 'new' | 'improved' | 'fixed'; title: string; detail?: string };
export type Release = { version: string; date: string; items: ReleaseItem[] };

/** catatan rilis halaman What's New, terbaru di atas; wajib ada entri baru tiap rilis MINOR */
export const RELEASES: Release[] = [
  {
    version: '1.2.9', date: '2026-12-10', items: [
      { kind: 'fixed', title: 'Double-clicking a word in the body', detail: 'Selecting text in the body editor (or the URL and header fields) no longer draws a second copy of the selected word on top of the colored text. The selection is now only highlighted in place.' },
      { kind: 'improved', title: 'Folder icons when saving a new request', detail: 'The folder list shown when you save an untitled request (Ctrl+S) now has a folder icon in front of each folder.' },
      { kind: 'improved', title: 'Request tabs also for a single request', detail: 'A .http file with only one request now shows its request tab too, with a + button right after the last tab to add another request (it replaces the + in the URL toolbar). Send All and Delete appear once the file has two or more requests.' },
      { kind: 'fixed', title: '+ adds a new request instead of copying the current one', detail: 'Clicking + right after editing a request could save the old request into the new tab. Edits and the new request are now written one after another, and the new GET request is selected.' },
    ],
  },
  {
    version: '1.2.8', date: '2026-12-08', items: [
      { kind: 'new', title: 'Duplicate a request from its tab', detail: 'Right-click a request tab in a .http file and choose Duplicate: an exact copy of the request is added right after it with a random name ("<name> copy xxxx") and opened. Use Rename… to give it a proper name.' },
      { kind: 'fixed', title: 'Pasting a cURL command in a .http file with several requests', detail: 'Pasting a curl command into the URL box now replaces only the selected request in the same file (its ### title and # @name stay). Before, it opened a new Untitled tab, or in an unsaved file replaced every request.' },
    ],
  },
  {
    version: '1.2.7', date: '2026-12-07', items: [
      { kind: 'improved', title: 'Scripts work in .http files with several requests', detail: 'The Scripts tab now edits the request tab that is selected: Add script, Remove, reorder, Don\'t use and Delete file change only that request, and shared @variables at the top of the file stay as they are. The <name>.pre-request.js / .post-response.js file next to the .http runs for every request in it and is labelled "This file".' },
    ],
  },
  {
    version: '1.2.6', date: '2026-12-07', items: [
      { kind: 'improved', title: 'Whitespace is visible in request and response bodies', detail: 'Like VS Code: indentation, runs of spaces and tabs show faint dots, and spaces at the end of a line are marked red. Works for every body format; copying the text is not affected.' },
      { kind: 'new', title: 'Ctrl+D in the body editor', detail: 'Like Add Selection to Next Find Match in VS Code: the first Ctrl+D selects the word at the cursor, each next Ctrl+D adds the next match. Typing, Backspace and Delete then change every selection at once. Escape, an arrow key or a click goes back to one cursor.' },
      { kind: 'improved', title: 'Find and replace in the body works like VS Code search', detail: 'Ctrl+F opens a floating search box in the top-right corner of the body editor without pushing the editor down. Inside the box: Aa (Match Case, Alt+C), ab (Match Whole Word, Alt+W) and .* (Use Regular Expression, Alt+R). The arrow on the left (or Ctrl+H) shows Replace with AB (Preserve Case, Alt+P), Replace (Enter) and Replace All (Ctrl+Alt+Enter, one undo step). Regular expressions can use $1 in the replacement.' },
      { kind: 'fixed', title: 'No more "Invalid request index" after deleting a request', detail: 'Also, Batch Edit and Beautify are hidden when the body type does not use them.' },
      { kind: 'new', title: 'Body types like Postman: none, form-data, urlencoded, binary, raw', detail: 'raw has a JSON / XML / JavaScript / Plain / HTML dropdown that sets the Content-Type. form-data is a Key / Value / Content Type table where a value can be text or a file (written as a multipart body in the .http file). binary sends a file you pick. form-data and urlencoded have Batch Edit (one key:value per line).' },
      { kind: 'new', title: 'Actual Request tab in the response', detail: 'Shows the request exactly as it was sent, after variables, Before request scripts and Authorization: the method and URL, then the headers, query params and body (with its type). A JSON or XML body is colored, and the copy button copies the body. Secrets and cookie values are masked.' },
      { kind: 'improved', title: 'Console shows send errors with the time', detail: 'Errors such as connect ECONNREFUSED now appear in the Console tab next to the script output, each line with the time of the Send.' },
      { kind: 'new', title: 'Right-click a script in Runs in order', detail: "Don't use for this request skips a folder script or the request's own script for this request only (written as # @skip-script in the .http file; Use for this request turns it back on). Remove from this request drops a < line, and Delete file… moves the script to the trash." },
      { kind: 'new', title: 'Rename or delete a request from its tab', detail: 'Right-click a request tab in a .http file with several requests and choose Rename… (sets the ### title) or Delete.' },
      { kind: 'new', title: 'Add another request to the same .http file', detail: 'The + button in the request panel toolbar adds a new request (### Request N) at the end of the file and opens it. With two or more requests the file shows request tabs and Send All.' },
      { kind: 'new', title: 'Rename the folder in Import preview', detail: 'The Folder name box sets the folder that an imported Postman collection or OpenAPI definition is created in, instead of the name from the file ("OpenAPI definition"). A name that already exists is flagged, so you can see what would be overwritten.' },
      { kind: 'new', title: 'Importing the same source twice asks what to do', detail: 'When a URL or file was already imported into a folder, http.me offers to update that folder or to import into a new one with a free name.' },
      { kind: 'fixed', title: '+ Add script no longer does nothing in a .http file with several requests', detail: 'Picking a script wrote the < line into the first request of the file while the Scripts tab showed no change. Scripts can be added only to a .http file with one request: in a file with several requests the Scripts tab now says so and hides + Add script.' },
    ],
  },
  {
    version: '1.2.5', date: '2026-11-19', items: [
      { kind: 'new', title: 'Variant values for a variable', detail: 'A variable can keep a list of alternative values, saved in the Environment file so your team shares them. In the Environment editor, the arrow button next to the initial value opens the list: pick one to use it as the current value, type one to add it, or remove one. The same values appear as buttons in the {{variable}} popup in the request panel, where the arrow button opens the list and + adds one, and as links when you hover a variable in a .http file. Right-click a variable in the URL or a header to keep the popup open while you use it.' },
      { kind: 'fixed', title: 'The {{variable}} popup closes after you pick a variant', detail: 'It used to stay open showing the previous value.' },
      { kind: 'fixed', title: 'Ctrl+S on a new request no longer fails with a permission error', detail: 'Saving an unsaved request from the http.me panel now asks for a folder and a file name instead of trying to write it to the root of the file system.' },
    ],
  },
  {
    version: '1.2.1', date: '2026-11-09', items: [
      { kind: 'fixed', title: 'A new empty request no longer logs an Authorization error', detail: 'The Authorization tab asked for the auth source of a request that did not exist yet.' },
      { kind: 'fixed', title: 'No more "Webview is disposed" errors when a request tab closes', detail: 'Cookies are no longer posted to a tab that was just closed.' },
      { kind: 'fixed', title: 'Collections no longer tries to reveal a request hidden by the Filter' },
    ],
  },
  {
    version: '1.2.0', date: '2026-11-09', items: [
      { kind: 'new', title: 'Reorder Collections', detail: 'Right-click a request or folder and choose Move Up / Move Down, or drag a request onto another one in the same folder. Works in the sidebar and in the Dashboard. The order is saved in .httpme/order.json, so your team shares it.' },
      { kind: 'new', title: 'Copy a cookie', detail: 'Copy Value and Copy as name=value copy the real value, not the masked one.' },
      { kind: 'new', title: 'Rename a cookie', detail: 'Change the key of a saved cookie. A name that already exists for the same domain and path is refused.' },
      { kind: 'improved', title: 'Edit Value shows the current value', detail: 'The input box is filled with the saved value so you can change it instead of retyping it.' },
    ],
  },
  {
    version: '1.1.0', date: '2026-11-09', items: [
      { kind: 'new', title: 'History in the Dashboard', detail: 'A History tab with filters by text and date. Click a request to open it with its saved response and the time it was executed; every entry opens in the same unsaved history.http tab.' },
      { kind: 'new', title: 'Backups of History and unsaved requests', detail: 'Saved automatically to exports/history-backup and exports/temp-backup (once a day, or when they grow by 2 MB). Use the Backups tab or "http.me: Back Up History and Temp Now" to back up, and "http.me: Import History or Temp Backup…" to restore.' },
      { kind: 'new', title: 'Set Active button in the Dashboard', detail: 'Every Environment that is not active now shows a visible Set Active button.' },
      { kind: 'improved', title: 'History keeps response headers', detail: 'Set-Cookie is never stored.' },
      { kind: 'improved', title: 'Response panel follows a slow request', detail: 'When an older request finishes after you sent another one, the Response panel switches to its result.' },
      { kind: 'fixed', title: 'A running request no longer loses its response when you switch tabs' },
      { kind: 'fixed', title: 'Close All in Open asks to save unsaved requests', detail: 'Applies to Close All, Close All Unpinned and the close button on a single tab.' },
    ],
  },
  {
    version: '1.0.4', date: '2026-11-09', items: [
      { kind: 'new', title: 'Request timeout setting', detail: 'Set how long a request may run with the httpme.request.timeout setting, or run "http.me: Set Request Timeout…" from the Command Palette. A "# @timeout" line in a request still overrides it.' },
      { kind: 'improved', title: 'Longer default timeout', detail: 'Requests now time out after 10 minutes instead of 30 seconds.' },
    ],
  },
  {
    version: '1.0.3', date: '2026-11-09', items: [
      { kind: 'new', title: 'First release on the VS Code Marketplace and Open VSX', detail: 'Versions 1.0.0 to 1.0.2 were built but not published. Everything listed under v1.0.0 is in this release.' },
    ],
  },
  {
    version: '1.0.0', date: '2026-11-09', items: [
      { kind: 'new', title: 'Dashboard', detail: 'Collections, Environments and Cookies on one page. Open it with Ctrl+Alt+D (Cmd+Alt+D on macOS).' },
      { kind: 'new', title: 'Environments and variables', detail: 'NULL for unfilled values, Globals, collection variables, secret values in SecretStorage, and import / export of http-client.env.json.' },
      { kind: 'new', title: 'Authorization', detail: '12 types, including OAuth 2.0, Digest and AWS Signature.' },
      { kind: 'new', title: 'Cookies and login sessions', detail: 'A cookie jar per Environment and automatic re-login when a session expires.' },
      { kind: 'new', title: 'Scripts', detail: 'pre-request.js and post-request.js per folder or request, with tests and console output.' },
      { kind: 'new', title: 'Import', detail: 'cURL, Postman Collection and Environment, OpenAPI / Swagger (JSON or YAML) from a file or URL, with a preview and re-import from the source.' },
      { kind: 'new', title: 'Export', detail: 'To Postman Collection v2.1 or OpenAPI 3.0.3 / 3.1.0 with a live preview and request selection. Secrets are never written unless you confirm.' },
      { kind: 'new', title: 'History with response bodies', detail: 'The last 200 requests, used to fill response examples when you export OpenAPI.' },
      { kind: 'improved', title: 'Keyboard and sidebar', detail: 'Delete works on the selected item, Close All Unpinned in Open, and a Back to Dashboard bar.' },
    ],
  },
  {
    version: '0.2.0', date: '2026-11-05', items: [
      { kind: 'new', title: 'Code snippet panel' },
      { kind: 'new', title: 'Open: choose Text Editor or http.me UI', detail: 'Hover icon and right-click menu.' },
      { kind: 'improved', title: 'Environments tree', detail: 'Globals on top, uniform icons, active Environment in green.' },
      { kind: 'improved', title: 'Faster sidebar', detail: 'Scan and file summaries are cached and warmed up on activation.' },
      { kind: 'fixed', title: 'Http.Me section no longer blank on first open' },
    ],
  },
  {
    version: '0.0.1', date: '2026-11-04', items: [
      { kind: 'new', title: "What's New", detail: 'This page: it opens once after every update to a newer version.' },
    ],
  },
];

/** halaman muncul tiap versi naik (major / minor / patch) atau install baru; downgrade & versi sama tidak */
export function isNewerVersion(current: string, previous: string | undefined): boolean {
  if (!previous) return true;
  const c = current.split('.').map(Number);
  const p = previous.split('.').map(Number);
  for (let i = 0; i < 3; i++) if ((c[i] ?? 0) !== (p[i] ?? 0)) return (c[i] ?? 0) > (p[i] ?? 0);
  return false;
}

const KIND = { new: 'New', improved: 'Improved', fixed: 'Fixed' };

function releaseHtml(r: Release, latest: boolean, active: boolean): string {
  const count = (['new', 'improved', 'fixed'] as const)
    .map((k) => [k, r.items.filter((i) => i.kind === k).length] as const)
    .filter(([, n]) => n > 0)
    .map(([k, n]) => `<span class="count ${k}">${n} ${KIND[k].toLowerCase()}</span>`).join('');
  const items = r.items.map((i) => `<li><span class="kind ${i.kind}">${KIND[i.kind]}</span><div><strong>${esc(i.title)}</strong>${i.detail ? `<p>${esc(i.detail)}</p>` : ''}</div></li>`).join('');
  return `<details${latest || active ? ' open' : ''} class="release">
<summary><span class="ver">v${esc(r.version)}</span>${latest ? '<span class="latest">Latest</span>' : ''}${active ? '<span class="active">Active</span>' : ''}<time>${esc(r.date)}</time><span class="counts">${count}</span></summary>
<ul>${items}</ul>
</details>`;
}

/** halaman What's New (statis, tanpa script) */
export function whatsNewHtml(cspSource: string, installed: string, releases: Release[] = RELEASES): string {
  return webviewPage('whatsNew', {
    cspSource,
    installed: esc(installed),
    releases: (releases.some((r) => r.version === installed) ? '' : `<p class="note">No release notes for v${esc(installed)}.</p>\n`)
      + releases.map((r, i) => releaseHtml(r, i === 0, r.version === installed)).join('\n'),
  });
}
