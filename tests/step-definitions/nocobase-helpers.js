'use strict';

// Shared helpers for the step files of this pack.
//
// Not a step file: it registers no step definitions, only two hooks. Before a scenario it sets up what the steps note;
// after it, it removes what the scenario made on the site: the records, the collections and the menu items named
// "Webship test ...". It holds what the steps share, and what a project can require for steps of its own: the settings
// (worldParameters), the users registry, logging in with a session kept per account, the waits on the site's own
// signals, its API (for the clean-up and for reading only), and the masking of every secret.
//
// The site is a single-page application. It talks to its API (/api/<resource>:<action>) with requests that carry the
// session as a bearer token, which it keeps in the browser's local storage (NOCOBASE_TOKEN, with the authenticator and
// the current role beside it); there is no session cookie. Its pages open records in drawers (popups with an address of
// their own), and it tells what an action did in a message (a toast) that shows for a few seconds. A step waits for the
// page's load, for the requests it sends to come back, and for those signals, never on the clock. The site keeps a live
// connection (a websocket) open, so "no more requests" never comes: no step waits for it.

const { Before, After } = require('@cucumber/cucumber');
const webship = require('webship-js/tests/step-definitions/webship');

// The scenario that runs now: a failure's whole text is masked.
let current = null;

// The budgets of the waits (milliseconds): each is a ceiling, not a pause.
// The step timeout is webship-js's (45 s): a step's waits stay well within it.
const WAIT = { element: 10000, request: 20000, page: 30000 };

// What a scenario names the things it makes: they are removed at its end.
const PREFIX = 'Webship test';

// The local-storage keys of a session.
const SESSION_KEYS = ['NOCOBASE_TOKEN', 'NOCOBASE_AUTH', 'NOCOBASE_ROLE'];

// The sessions of the accounts, by handle, for the run: an account goes through the sign-in form once, and its session
// is put back after that (while the site still accepts it).
const sessions = new Map();

// The site's API, signed in as the manager, through a request client of its own.
let apiClient = null;
let apiToken = '';

/** webship-js's failure, its whole message masked. */
function failure(page, message, options) {
  const e = webship.failure(page, message, options);
  if (current && e && e.message) e.message = hide(current, e.message);
  if (current && e && e.stack) e.stack = hide(current, e.stack);
  return e;
}

/** webship-js's friendly error (a mistake in the feature or the configuration), its whole message masked. */
function friendly(options) {
  const e = webship.friendly(options);
  if (current && e && e.message) e.message = hide(current, e.message);
  if (current && e && e.stack) e.stack = hide(current, e.stack);
  return e;
}

/** Every secret taken out of a text: the passwords of the registry and of the steps. */
function hide(world, text) {
  let out = String(text === undefined || text === null ? '' : text);
  for (const s of (world && world.amSecrets) || []) if (s && s.length >= 6) out = out.split(s).join('…');
  return out;
}

/** The site's address, the launch URL of cucumber.js, without a trailing slash. */
function base(world) {
  const address = (world.parameters && world.parameters.launchUrl) || '';
  if (!address) throw friendly({ message: 'No launch URL is set, so the site has no address.', hint: 'Set worldParameters.launchUrl in cucumber.js, or LAUNCH_URL in the environment.' });
  return String(address).replace(/\/+$/, '');
}

/** An address of the site: a path (with a leading slash) on the launch URL. */
function url(world, path) {
  return `${base(world)}${path && path.startsWith('/') ? path : `/${path || ''}`}`;
}

/**
 * The settings of the pack in worldParameters: `manager`, the handle of the users registry whose account removes what
 * a scenario made ("administrator" by default; an account with the Root or the Admin role).
 */
function settings(world) {
  const p = world.parameters || {};
  return { manager: p.manager || 'administrator' };
}

/**
 * An account of the users registry (worldParameters.users) by its handle; its password is noted as a secret. An
 * account has `username` (it signs in with it, or with `email`) and `password`.
 */
function resolveUser(world, handle) {
  const users = (world.parameters && world.parameters.users) || {};
  const user = users[handle];
  if (!user) {
    throw friendly({ message: `The users registry has no account "${handle}".`, hint: `Add it to worldParameters.users in cucumber.js; it has ${Object.keys(users).map((u) => `"${u}"`).join(', ') || 'none'}.` });
  }
  if (!(user.username || user.email) || !user.password) throw friendly({ message: `The account "${handle}" of the users registry has no username or password.`, hint: 'Give it both in worldParameters.users.' });
  if (!world.amSecrets.includes(user.password)) world.amSecrets.push(user.password);
  return { username: user.username || handle, email: user.email || '', password: user.password };
}

/** Wait until fn() gives a truthy value (polled every 100 ms within the budget); returns the last value. */
async function until(fn, budget = WAIT.element) {
  const end = Date.now() + budget;
  let value;
  for (;;) {
    try { value = await fn(); } catch (e) { value = undefined; }
    if (value || Date.now() > end) return value;
    await new Promise((r) => setTimeout(r, 100));
  }
}

/** A text with its white space folded. */
function fold(s) {
  return String(s === undefined || s === null ? '' : s).replace(/\s+/g, ' ').trim();
}

/** Whether a text holds another, letter case and white space ignored. */
function holds(haystack, needle) {
  return fold(haystack).toLowerCase().includes(fold(needle).toLowerCase());
}

/** Whether two texts are the same, letter case and white space ignored. */
function same(a, b) {
  return fold(a).toLowerCase() === fold(b).toLowerCase();
}

/** A regular expression that matches a text exactly, white space folded (for Playwright's hasText and names). */
function exactly(text) {
  return new RegExp(`^\\s*${fold(text).replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/ /g, '\\s+')}\\s*$`, 'i');
}

/** A list of quoted texts, for a message: "a", "b" or none. */
function quoted(list) {
  return list.length ? list.map((t) => `"${fold(t)}"`).join(', ') : 'none';
}

/** Whether the site still draws its first screen (the app's own loader, before its layout or the sign-in form). */
async function loading(page) {
  return page.evaluate(() => {
    const ready = document.querySelector('header, .ant-layout-header, form, [aria-label="action-Action-Sign in"], [aria-label="action-Action-Sign up"]');
    return !ready;
  }).catch(() => true);
}

/** Wait until the page has loaded, its requests have come back (webship-js's settle), and the app has drawn. */
async function settle(page, budget = WAIT.page) {
  await page.waitForLoadState('load', { timeout: budget }).catch(() => {});
  await webship.smartSettle(page, Math.min(budget, 3000)).catch(() => {});
  const drawn = await until(async () => !(await loading(page)), budget);
  if (!drawn) throw failure(page, 'The site kept drawing its first screen.', { hint: 'Open the page in a browser; the site may still be starting, or its scripts failed to load.' });
}

/** Open an address of the site and wait until its page has settled; returns the response. */
async function go(page, address) {
  let response = null;
  for (let i = 0; ; i += 1) {
    try {
      response = await page.goto(address, { waitUntil: 'domcontentloaded', timeout: WAIT.page });
      break;
    } catch (e) {
      // A redirect of the site's own (after a sign-in or a sign-out) cuts the first navigation short.
      if (i >= 2 || !/ERR_ABORTED|interrupted|ERR_NETWORK_CHANGED/i.test(e.message)) throw e;
    }
  }
  await settle(page);
  return response;
}

/** Whether a request is one of the site's API (/api/<resource>:<action>) with this action. */
function isAction(r, action) {
  return r.url().includes('/api/') && new RegExp(`[:/]${action.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(\\?|$)`).test(r.url().split('#')[0]);
}

/**
 * Click something and wait for the response of the site's API to the request it sends (one whose address ends in the
 * action, such as "orders:create"), then for the page to settle. Returns the response, or null when no such request
 * went out within the budget.
 */
async function clickAndAwait(page, locator, action, budget = WAIT.request, options = {}) {
  const [response] = await Promise.all([
    page.waitForResponse((r) => isAction(r, action), { timeout: budget }).catch(() => null),
    locator.click(options),
  ]);
  await settle(page);
  return response;
}

/** The session the browser holds for the site (the local-storage keys of a session), or null. */
async function storedSession(page) {
  return page.evaluate((keys) => {
    const out = {};
    for (const k of keys) { const v = window.localStorage.getItem(k); if (v) out[k] = v; }
    return out.NOCOBASE_TOKEN ? out : null;
  }, SESSION_KEYS).catch(() => null);
}

/** Make sure the page is on the site (its local storage is the site's), without leaving a page of the site. */
async function onSite(world) {
  if (!world.page.url().startsWith(base(world))) await go(world.page, url(world, '/signin'));
}

/** Forget the browser's session on the site: a visitor. */
async function dropSession(world) {
  await onSite(world);
  await world.page.evaluate((keys) => { for (const k of keys) window.localStorage.removeItem(k); }, SESSION_KEYS).catch(() => {});
  world.amSignedIn = '';
}

/** Put a session back in the browser's local storage. */
async function putSession(world, session) {
  await onSite(world);
  await world.page.evaluate((s) => { for (const [k, v] of Object.entries(s)) window.localStorage.setItem(k, v); }, session);
}

/**
 * The account the site knows this browser's session as, asked from its API with the browser's token
 * ({ username, email, nickname, role }), or null.
 */
async function currentUser(world) {
  const session = await storedSession(world.page);
  if (!session) return null;
  const headers = { Authorization: `Bearer ${session.NOCOBASE_TOKEN}`, 'X-Authenticator': session.NOCOBASE_AUTH || 'basic' };
  if (session.NOCOBASE_ROLE) headers['X-Role'] = session.NOCOBASE_ROLE;
  const r = await world.page.context().request.get(url(world, '/api/auth:check'), { failOnStatusCode: false, headers }).catch(() => null);
  if (!r || r.status() !== 200) return null;
  const me = ((await r.json().catch(() => ({}))) || {}).data || {};
  if (!me.id) return null;
  return { username: me.username || '', email: me.email || '', nickname: me.nickname || '', role: session.NOCOBASE_ROLE || '' };
}

/** The sign-in form on the page: its fields and its button. */
function loginForm(page) {
  return {
    account: page.getByRole('textbox', { name: 'Username/Email' }),
    password: page.getByRole('textbox', { name: 'Password', exact: true }),
    button: page.getByRole('button', { name: 'action-Action-Sign in' }),
  };
}

/** The errors the open form shows under its fields (the field's own messages). */
async function fieldErrors(page, scope) {
  const where = scope || page.locator('body');
  return (await where.locator('.ant-formily-item-error-help, .ant-form-item-explain-error').allInnerTexts().catch(() => [])).map(fold).filter(Boolean);
}

/**
 * The messages (toasts) the site has shown since the page loaded, oldest first: [{ text, kind }] where kind is
 * success, error, warning, info or ''. A message shows for a few seconds only; the page notes each one as it shows.
 */
async function notes(page) {
  const seen = await page.evaluate(() => (window.amNotes || []).slice()).catch(() => []);
  // A message that shows now is read too, in case the page was opened before the notes began.
  const now = await page.locator('.ant-message-notice, .ant-notification-notice').evaluateAll((ns) => ns.map((n) => ({
    text: (n.textContent || '').replace(/\s+/g, ' ').trim(),
    kind: ((n.innerHTML.match(/ant-(?:message|notification)-(?:notice-)?(success|error|warning|info)/) || [])[1]) || '',
  }))).catch(() => []);
  const out = seen.slice();
  for (const n of now) if (n.text && !out.some((o) => o.text === n.text)) out.push(n);
  return out;
}

/** The refusal the sign-in, the sign-up or another form shows (its message or its field errors), or ''. */
async function refusal(page, since = 0) {
  const said = (await notes(page)).slice(since).filter((n) => n.kind === 'error' || n.kind === 'warning' || !n.kind).map((n) => n.text);
  const errors = await fieldErrors(page);
  return [...said, ...errors].filter(Boolean).join(' / ');
}

/**
 * Fill in the sign-in form with an account (a username or an email address) and a password, and send it. It asserts
 * nothing. Right after the page loads, the form may not answer its button yet: the step presses it again until the
 * site has the request, or until the form refuses by itself (an empty field).
 */
async function submitLogin(page, world, account, password) {
  await go(page, url(world, '/signin'));
  const form = loginForm(page);
  if (!(await until(() => form.account.isVisible(), WAIT.page))) {
    if (await currentUser(world)) throw failure(page, 'The site shows no sign-in form: the browser is signed in already.', { hint: 'Sign out first ("Given I am not logged in").' });
    throw failure(page, 'The site shows no sign-in form.', { hint: 'Open /signin in a browser; its scripts may have failed to load.' });
  }
  world.amNotesAt = (await notes(page)).length;
  await form.account.fill(account);
  await form.password.fill(password);
  for (let i = 0; i < 4; i += 1) {
    const response = await clickAndAwait(page, form.button, 'auth:signIn', 4000);
    if (response) break;
    if ((await fieldErrors(page)).length) break;
  }
  await until(async () => !/\/signin/.test(page.url()) || Boolean(await refusal(page, world.amNotesAt)), WAIT.page);
  await settle(page);
}

/**
 * Log in with an account of the users registry: the first time in a run through the sign-in form, after that by
 * putting its session back. Either way the site must then know the session as that account's.
 */
async function signInAs(world, handle) {
  const page = world.page;
  const user = resolveUser(world, handle);
  const check = async () => { const me = await currentUser(world); return Boolean(me && same(me.username, user.username)); };
  if (world.amSignedIn === handle && (await check())) return;
  await dropSession(world);
  const kept = sessions.get(handle);
  if (kept) {
    await putSession(world, kept);
    if (await check()) {
      world.amSignedIn = handle;
      await redraw(world);
      return;
    }
    sessions.delete(handle);
    await dropSession(world);
  }
  await submitLogin(page, world, user.username, user.password);
  if (!(await until(check, WAIT.element))) {
    const said = await refusal(page, world.amNotesAt);
    throw failure(page, `The "${handle}" user could not log in${said ? `: ${said}` : '.'}`, { hint: `Check its username and password in worldParameters.users; the build of the site makes the account "${user.username}".` });
  }
  sessions.set(handle, await storedSession(page));
  world.amSignedIn = handle;
}

/**
 * The page draws the account it loaded with: after the session changed under an open page of the site, open it again,
 * so what it shows is the new account's (its menu, its settings, its buttons).
 */
async function redraw(world) {
  const page = world.page;
  if (/\/admin/.test(page.url())) {
    await go(page, page.url());
    await layoutReady(page);
  }
}

/** Wait until the signed-in layout has drawn (its top bar with the account's menu). */
async function layoutReady(page) {
  const ready = await until(async () => {
    if (/\/signin/.test(page.url())) return 'signin';
    if (await page.getByRole('img', { name: 'user', exact: true }).first().isVisible().catch(() => false)) return 'layout';
    return '';
  }, WAIT.page);
  if (ready === 'signin') throw failure(page, 'The site asks to sign in instead of showing its pages.', { hint: 'Log in first ("Given I am a logged in user with the "manager" user").' });
  if (!ready) throw failure(page, 'The site did not draw its top bar.', { hint: 'Open /admin in a browser; its scripts may have failed to load.' });
  await settle(page);
}

/** Open the site's pages (/admin), signed in. */
async function goAdmin(world) {
  await go(world.page, url(world, '/admin'));
  await layoutReady(world.page);
}

/** The titles of the menu's items in the top bar. */
async function menuTitles(page) {
  return (await page.getByRole('banner').getByRole('menuitem').allInnerTexts().catch(() => []))
    .map(fold).filter((t) => t && !/^Add menu item$/i.test(t));
}

/** The top bar's menu item of a page, by its title. */
function menuItem(page, title) {
  return page.getByRole('banner').getByRole('menuitem', { name: exactly(title) }).first();
}

/** The open drawer (a popup of the page: a record's details, its form, a new record's form), or null. */
async function openDrawer(page) {
  const d = page.locator('.ant-drawer-open .ant-drawer-content, .ant-drawer.ant-drawer-open').last();
  return (await d.isVisible().catch(() => false)) ? page.locator('.ant-drawer-open').last() : null;
}

/** Where a form or a table is: the open drawer when there is one, else the page's main area. */
async function scope(page) {
  return (await openDrawer(page)) || page.locator('main').first();
}

/** The first table block of the page's main area (not one in a drawer). */
function table(page) {
  return page.locator('main').first().locator('.ant-table').first();
}

/** Wait until the table block has drawn its rows (or its "No data"). */
async function tableReady(page) {
  const t = table(page);
  const ready = await until(async () => {
    if (!(await t.isVisible().catch(() => false))) return false;
    if (await t.locator('.ant-table-placeholder, .ant-empty').first().isVisible().catch(() => false)) return true;
    return (await t.locator('tbody tr.ant-table-row').count()) > 0;
  }, WAIT.page);
  if (!ready) throw failure(page, 'The page shows no table, or its table did not draw its rows.', { hint: 'Open the page in a browser: the test page "Orders" has a table of the collection "Orders".' });
  // A spinner over the table while it loads again.
  await until(async () => !(await t.locator('.ant-spin-spinning').first().isVisible().catch(() => false)), WAIT.page);
}

/** The rows of the table block: their cells' texts, the first cell (the row's number and checkbox) left out. */
async function tableRows(page) {
  await tableReady(page);
  return table(page).locator('tbody tr.ant-table-row').evaluateAll((rows) => rows.map((r) => [...r.querySelectorAll('td')].map((c) => (c.innerText || '').replace(/\s+/g, ' ').trim())));
}

/** The headers of the table block's columns. */
async function tableHeaders(page) {
  await tableReady(page);
  return table(page).locator('thead th').evaluateAll((ths) => ths.map((t) => (t.innerText || '').replace(/\s+/g, ' ').trim()));
}

/** A row of the table block that has a cell with this text. */
function rowWith(page, text) {
  return table(page).locator('tbody tr.ant-table-row').filter({ has: page.locator('td', { hasText: exactly(text) }) }).first();
}

/**
 * A field of the open form (in a drawer, or on the page), by its label as shown ("Customer", without the "*" of a
 * required field or the colon): the form item that holds it.
 */
async function formItem(page, label) {
  const where = await scope(page);
  const items = where.locator('.ant-formily-item, .ant-form-item');
  const n = await items.count();
  for (let i = 0; i < n; i += 1) {
    const item = items.nth(i);
    const text = fold(await item.locator('label, .ant-formily-item-label, .ant-form-item-label').first().innerText().catch(() => ''));
    if (same(text.replace(/^\*\s*/, '').replace(/\s*:\s*$/, ''), label)) return item;
  }
  return null;
}

/** The labels of the open form's fields. */
async function formLabels(page) {
  const where = await scope(page);
  return (await where.locator('.ant-formily-item label, .ant-form-item label, .ant-formily-item-label, .ant-form-item-label').allInnerTexts().catch(() => []))
    .map((t) => fold(t).replace(/^\*\s*/, '').replace(/\s*:\s*$/, '')).filter(Boolean).filter((t, i, a) => a.indexOf(t) === i);
}

/** A field of the open form by its label, or a readable failure that lists the form's fields. */
async function needField(page, label) {
  const item = await until(() => formItem(page, label), WAIT.element);
  if (!item) throw failure(page, `The form has no field "${label}"; it has ${quoted(await formLabels(page))}.`, { hint: 'A field is named by the label the form shows, without its "*" or colon.' });
  return item;
}

/** A button of the open drawer or of the page's main area, by its text ("Add new", "Submit", "Filter"). */
async function button(page, text) {
  const where = await scope(page);
  return where.locator('button, a[role="button"], [role="button"]').filter({ hasText: exactly(text) }).first();
}

/** The open confirmation dialog (a modal), or null. */
async function openModal(page) {
  const m = page.locator('.ant-modal-wrap:visible .ant-modal, .ant-modal-confirm:visible').last();
  return (await m.isVisible().catch(() => false)) ? m : null;
}

/**
 * A button of the open confirmation dialog by its text ("Confirm", "Ok", "Cancel"): some carry a technical name for
 * screen readers instead of their text.
 */
function modalButton(modal, text) {
  return modal.locator('button').filter({ hasText: text instanceof RegExp ? text : exactly(text) }).last();
}

/** The site's API, as the manager (worldParameters.manager), through a request client of its own. */
async function api(world, method, path, body, retried = false) {
  if (!apiClient) {
    const { request } = require('playwright');
    const manager = resolveUser(world, settings(world).manager);
    const client = await request.newContext({ baseURL: base(world), ignoreHTTPSErrors: true });
    const r = await client.post('/api/auth:signIn', { data: { account: manager.username, password: manager.password }, headers: { 'X-Authenticator': 'basic' }, failOnStatusCode: false });
    const out = await r.json().catch(() => ({}));
    if (r.status() !== 200 || !out.data || !out.data.token) {
      await client.dispose();
      throw failure(world.page, 'The manager could not sign in to the site\'s API.', { hint: 'Check the username and password of the manager in worldParameters.users.' });
    }
    apiClient = client;
    apiToken = out.data.token;
  }
  const r = await apiClient.fetch(`/api/${path}`, {
    method, data: body, failOnStatusCode: false,
    headers: { Authorization: `Bearer ${apiToken}`, 'X-Authenticator': 'basic', 'X-Locale': 'en-US', Accept: 'application/json' },
  });
  // The session of the client ends when the site restarts or signs it out: sign in again, once.
  if (r.status() === 401 && !retried) {
    await apiClient.dispose().catch(() => {});
    apiClient = null;
    return api(world, method, path, body, true);
  }
  const out = await r.json().catch(() => ({}));
  if (r.status() >= 400) throw failure(world.page, `The site's API refused ${method} /api/${path} (${r.status()}): ${((out.errors || [])[0] || {}).message || ''}`, { hint: 'Read the site\'s log.' });
  return out.data;
}

/** Every row of a resource of the site's API (paginate off). */
async function all(world, path) {
  return (await api(world, 'GET', `${path}${path.includes('?') ? '&' : '?'}paginate=false`)) || [];
}

Before(async function () {
  current = this;
  this.amSecrets = [];
  this.amSignedIn = '';
  this.amNotesAt = 0;
  // What the scenario made, removed after it: records of the collection "Orders", collections and menu items.
  this.amMade = false;
  // The messages (toasts) the site shows stay a few seconds only: each page notes every one.
  if (this.page && !this.page.amNotesNoted) {
    this.page.amNotesNoted = true;
    await this.page.addInitScript(() => {
      window.amNotes = [];
      const seen = new WeakSet();
      const scan = () => {
        for (const n of document.querySelectorAll('.ant-message-notice, .ant-notification-notice')) {
          if (seen.has(n)) continue;
          const t = (n.textContent || '').replace(/\s+/g, ' ').trim();
          if (!t) continue;
          seen.add(n);
          const kind = ((n.innerHTML.match(/ant-(?:message|notification)-(?:notice-)?(success|error|warning|info)/) || [])[1]) || '';
          window.amNotes.push({ text: t, kind });
        }
      };
      new MutationObserver(scan).observe(document, { childList: true, subtree: true, characterData: true });
    }).catch(() => {});
  }
});

After(async function () {
  if (!this.page || !this.amMade) return;
  const named = (t) => String(t || '').startsWith(PREFIX);
  for (const o of await all(this, 'orders:list').catch(() => [])) {
    if (named(o.customer)) await api(this, 'POST', `orders:destroy?filterByTk=${o.id}`).catch(() => {});
  }
  for (const c of await all(this, 'collections:list').catch(() => [])) {
    if (named(c.title) || /^webship_test/.test(c.name || '')) await api(this, 'POST', `collections:destroy?filterByTk=${c.name}`).catch(() => {});
  }
  for (const r of await all(this, 'desktopRoutes:list').catch(() => [])) {
    if (named(r.title)) await api(this, 'POST', `desktopRoutes:destroy?filterByTk=${r.id}`).catch(() => {});
  }
});

module.exports = {
  WAIT, PREFIX, failure, friendly, hide, base, url, settings, resolveUser, until, fold, holds, same, exactly, quoted,
  loading, settle, go, isAction, clickAndAwait, storedSession, dropSession, putSession, currentUser, loginForm,
  fieldErrors, notes, refusal, submitLogin, signInAs, layoutReady, goAdmin, menuTitles, menuItem, openDrawer, scope,
  table, tableReady, tableRows, tableHeaders, rowWith, formItem, formLabels, needField, button, openModal, modalButton,
  api, all,
};
