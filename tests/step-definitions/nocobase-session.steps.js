'use strict';

// Session step definitions: logging in with the users registry, the sign-in form and its refusals, the sign-up form's
// refusals (a suite never completes a sign-up), signing out, who the session is, the roles an account may switch to,
// the change of password's refusals (a suite never changes a password), and the settings an account may open.
//
// The other step files: nocobase-pages.steps.js (the menu, a page's table, its records and their forms) and
// nocobase-admin.steps.js (the settings: collections, users and roles, plugins, the UI editor).

const { Given, When, Then } = require('@cucumber/cucumber');
const h = require('./nocobase-helpers');

/**
 * Log in with an account of the users registry in cucumber.js (`worldParameters.users`), by its handle, and make sure
 * the session is that account's. The first time in a run the account goes through the sign-in form; after that its
 * session is put back.
 *
 * Example #1: Given I am a logged in user with the "administrator" user
 * Example #2: Given I am a logged in user with the "manager" user
 * Example #3: Given we are a logged in user with the "member" user
 * Example #4: And I am a logged in user with the "manager" user
 * Example #5: When I am a logged in user with the "administrator" user
 *
 * Fails with: The "manager" user could not log in: The username/email or password is incorrect, please re-enter
 * Hint: Check its username and password in worldParameters.users; the build of the site makes the account "manager".
 */
Given(/^(I am|we are) a logged in user with the "([^"]*)" user$/, async function (pronounCase, handle) {
  await h.signInAs(this, handle);
});

/**
 * Log in through the sign-in form with the username and the password of an account of the users registry, and assert
 * nothing: the step to use when the scenario is about the sign-in itself.
 *
 * Example #1: When I log in with the "manager" user
 * Example #2: When I log in with the "member" user
 * Example #3: When we log in with the "administrator" user
 * Example #4: And I log in with the "manager" user
 * Example #5: When log in with the "member" user
 *
 */
When(/^(I |we )*log in with the "([^"]*)" user$/, async function (pronounCase, handle) {
  const user = h.resolveUser(this, handle);
  await h.dropSession(this);
  await h.submitLogin(this.page, this, user.username, user.password);
});

/**
 * Log in through the sign-in form with the email address (not the username) and the password of an account of the
 * users registry, and assert nothing.
 *
 * Example #1: When I log in with the "member" user by its email address
 * Example #2: When I log in with the "manager" user by its email address
 * Example #3: When we log in with the "administrator" user by its email address
 * Example #4: And I log in with the "member" user by its email address
 * Example #5: When log in with the "manager" user by its email address
 *
 * Fails with: The account "member" of the users registry has no email address.
 * Hint: Give it one in worldParameters.users (email), as the build of the site made it.
 */
When(/^(I |we )*log in with the "([^"]*)" user by its email address$/, async function (pronounCase, handle) {
  const user = h.resolveUser(this, handle);
  if (!user.email) throw h.friendly({ message: `The account "${handle}" of the users registry has no email address.`, hint: 'Give it one in worldParameters.users (email), as the build of the site made it.' });
  await h.dropSession(this);
  await h.submitLogin(this.page, this, user.email, user.password);
});

/**
 * Fill in the sign-in form with a username (or an email address) and a password as typed in the step, and send it. It
 * asserts nothing. An empty value leaves the field empty.
 *
 * Example #1: When I log in as "nobody" with the password "not-the-right-one"
 * Example #2: When I log in as "member@example.com" with the password "whatever1"
 * Example #3: When we log in as "manager" with the password "wrong-password"
 * Example #4: And I log in as "" with the password ""
 * Example #5: When log in as "nobody@example.com" with the password "nope12345"
 *
 */
When(/^(I |we )*log in as "([^"]*)" with the password "([^"]*)"$/, async function (pronounCase, account, password) {
  if (password && !this.amSecrets.includes(password)) this.amSecrets.push(password);
  await h.dropSession(this);
  await h.submitLogin(this.page, this, account, password);
});

/**
 * Forget the browser's session on the site: a visitor.
 *
 * Example #1: Given I am not logged in
 * Example #2: Given we are not logged in
 * Example #3: And I am not logged in
 * Example #4: When I am not logged in
 * Example #5: Given I am not logged in
 *
 */
Given(/^(I am|we are) not logged in$/, async function (pronounCase) {
  await h.dropSession(this);
});

/**
 * The sign-in form or the sign-up form refused what it was sent, and says so: in its message, or under a field.
 *
 * Example #1: Then the login should be refused with "The username/email or password is incorrect, please re-enter"
 * Example #2: Then the login should be refused with "Please enter your username or email"
 * Example #3: And the login should be refused with "password is incorrect"
 * Example #4: Then the sign-up should be refused with "Username already exists"
 * Example #5: And the sign-up should be refused with "Password mismatch"
 *
 * Fails with: The login was not refused with "Your account is locked"; the form says "The username/email or password is incorrect, please re-enter".
 * Hint: The message is the form's own; open /signin and send a wrong password to read it.
 */
Then(/^the (login|sign-up) should be refused with "([^"]*)"$/, async function (form, expected) {
  const said = await h.until(async () => {
    const s = await h.refusal(this.page, this.amNotesAt);
    return h.holds(s, expected) ? s : '';
  }, h.WAIT.element) || await h.refusal(this.page, this.amNotesAt);
  if (!h.holds(said, expected)) {
    throw h.failure(this.page, `The ${form} was not refused with "${expected}"; ${said ? `the form says "${said}"` : 'the form shows no refusal'}.`, { hint: `The message is the form's own; open ${form === 'login' ? '/signin and send a wrong password' : '/signup?name=basic and use a taken username'} to read it.` });
  }
});

/**
 * The page shows the sign-in form (or does not).
 *
 * Example #1: Then I should see the sign-in form
 * Example #2: Then I should not see the sign-in form
 * Example #3: And I should see the sign-in form
 * Example #4: Then we should see the sign-in form
 * Example #5: And we should not see the sign-in form
 *
 * Fails with: The page shows no sign-in form
 * Hint: The sign-in form is at /signin; a signed-in account is sent on to the site's pages.
 */
Then(/^(I |we )*should( not)* see the sign-in form$/, async function (pronounCase, not) {
  const form = h.loginForm(this.page);
  const shown = await h.until(async () => {
    const v = await form.account.isVisible().catch(() => false);
    return not ? !v : v;
  }, h.WAIT.page);
  if (!shown) {
    throw h.failure(this.page, not ? `The page shows the sign-in form (${this.page.url()}).` : `The page shows no sign-in form (${this.page.url()}).`, { hint: 'The sign-in form is at /signin; a signed-in account is sent on to the site\'s pages.' });
  }
});

/**
 * The site's own API knows the browser's session as this account of the users registry (by its username).
 *
 * Example #1: Then I should be logged in as "manager"
 * Example #2: Then I should be logged in as "member"
 * Example #3: And we should be logged in as "administrator"
 * Example #4: Then I should be logged in as "administrator"
 * Example #5: And I should be logged in as "manager"
 *
 * Fails with: The session is not the "member" user's: the site knows it as "manager".
 * Hint: Log in with that account first ("When I log in with the "member" user").
 */
Then(/^(I |we )*should be logged in as "([^"]*)"$/, async function (pronounCase, handle) {
  const user = h.resolveUser(this, handle);
  const me = await h.until(async () => {
    const m = await h.currentUser(this);
    return m && h.same(m.username, user.username) ? m : null;
  }, h.WAIT.element) || await h.currentUser(this);
  if (!me || !h.same(me.username, user.username)) {
    throw h.failure(this.page, `The session is not the "${handle}" user's: ${me ? `the site knows it as "${me.username}"` : 'the browser has no session on the site'}.`, { hint: `Log in with that account first ("When I log in with the "${handle}" user").` });
  }
  this.amSignedIn = handle;
});

/**
 * The browser has no session the site accepts: a visitor.
 *
 * Example #1: Then I should not be logged in
 * Example #2: And I should not be logged in
 * Example #3: Then we should not be logged in
 * Example #4: And we should not be logged in
 * Example #5: Then I should not be logged in
 *
 * Fails with: The browser is still signed in, as "member".
 * Hint: Sign out with the account's menu ("When I sign out").
 */
Then(/^(I |we )*should not be logged in$/, async function (pronounCase) {
  const out = await h.until(async () => !(await h.currentUser(this)), h.WAIT.element);
  if (!out) {
    const me = await h.currentUser(this);
    throw h.failure(this.page, `The browser is still signed in, as "${me ? me.username : '?'}".`, { hint: 'Sign out with the account\'s menu ("When I sign out").' });
  }
  this.amSignedIn = '';
});

/** Open the account's menu (the picture at the right of the top bar), and return it. */
async function accountMenu(world) {
  const page = world.page;
  if (!page.url().includes('/admin')) await h.goAdmin(world);
  await h.layoutReady(page);
  const menu = page.locator('.ant-dropdown:visible').filter({ has: page.getByRole('menuitem', { name: 'Sign out' }) }).last();
  // A menu that is closing still shows for a moment: wait until it has gone, then open it again.
  await h.until(async () => !(await page.locator('.ant-dropdown[class*="-leave"]').count()), 2000);
  if (!(await menu.isVisible().catch(() => false))) {
    await page.getByRole('img', { name: 'user', exact: true }).first().click();
  }
  if (!(await h.until(() => menu.isVisible(), h.WAIT.element))) throw h.failure(page, 'The account\'s menu did not open.', { hint: 'Its button is the picture at the right of the top bar.' });
  return menu;
}

/**
 * Sign out with the account's menu ("Sign out"), and wait until the site has ended the session.
 *
 * Example #1: When I sign out
 * Example #2: And I sign out
 * Example #3: When we sign out
 * Example #4: Then I sign out
 * Example #5: When sign out
 *
 */
When(/^(I |we )*sign out$/, async function (pronounCase) {
  const menu = await accountMenu(this);
  await h.clickAndAwait(this.page, menu.getByRole('menuitem', { name: 'Sign out' }), 'auth:signOut');
  await h.until(() => /\/signin/.test(this.page.url()), h.WAIT.page);
  this.amSignedIn = '';
});

/**
 * Open the sign-up form ("Create an account" of the sign-in page), as a visitor.
 *
 * Example #1: When I go to the sign-up form
 * Example #2: Given I go to the sign-up form
 * Example #3: When we go to the sign-up form
 * Example #4: And I go to the sign-up form
 * Example #5: When go to the sign-up form
 *
 * Fails with: The site shows no sign-up form
 * Hint: The sign-up of the basic authenticator may be off (Settings, Authentication, "Allow to sign up").
 */
When(/^(I |we )*go to the sign-up form$/, async function (pronounCase) {
  await h.dropSession(this);
  await h.go(this.page, h.url(this, '/signin'));
  const link = this.page.getByRole('link', { name: 'Create an account' });
  if (await h.until(() => link.isVisible(), h.WAIT.page)) await link.click();
  else await h.go(this.page, h.url(this, '/signup?name=basic'));
  const shown = await h.until(() => this.page.getByRole('button', { name: 'action-Action-Sign up' }).isVisible(), h.WAIT.page);
  if (!shown) throw h.failure(this.page, `The site shows no sign-up form (${this.page.url()}).`, { hint: 'The sign-up of the basic authenticator may be off (Settings, Authentication, "Allow to sign up").' });
  await h.settle(this.page);
});

/**
 * Fill in the sign-up form with a username, a password and its confirmation, and send it: for the form's refusals only.
 * A suite never completes a sign-up (accounts are configuration), so the step sends the form only when the site must
 * refuse it: a username an account has already, a confirmation that differs, or an empty field. It refuses to send any
 * other form, before sending it.
 *
 * Example #1: When I sign up as "member" with the password "Abc.12345678" confirmed as "Abc.12345678"
 * Example #2: When I sign up as "newcomer" with the password "Abc.12345678" confirmed as "Abc.87654321"
 * Example #3: When I sign up as "" with the password "" confirmed as ""
 * Example #4: And we sign up as "manager" with the password "Abc.12345678" confirmed as "Abc.12345678"
 * Example #5: When sign up as "someone" with the password "" confirmed as ""
 *
 */
When(/^(I |we )*sign up as "([^"]*)" with the password "([^"]*)" confirmed as "([^"]*)"$/, async function (pronounCase, username, password, confirm) {
  const page = this.page;
  if (password && !this.amSecrets.includes(password)) this.amSecrets.push(password);
  if (confirm && !this.amSecrets.includes(confirm)) this.amSecrets.push(confirm);
  const taken = username ? (await h.all(this, 'users:list')).some((u) => h.same(u.username, username)) : false;
  if (username && password && password === confirm && !taken) {
    throw h.friendly({ message: `Sending this sign-up would make the account "${username}": a suite never creates an account.`, hint: 'Use a username an account has already, a confirmation that differs, or an empty field, to test the form\'s refusals.' });
  }
  if (!(await page.getByRole('button', { name: 'action-Action-Sign up' }).isVisible().catch(() => false))) {
    await h.go(page, h.url(this, '/signup?name=basic'));
  }
  const field = (name) => page.getByRole('button', { name }).getByRole('textbox');
  await field('block-item-Input-Username').fill(username);
  await field('block-item-Password-Password').fill(password);
  await field('block-item-Password-Confirm password').fill(confirm);
  this.amNotesAt = (await h.notes(page)).length;
  await h.clickAndAwait(page, page.getByRole('button', { name: 'action-Action-Sign up' }), 'auth:signUp', 4000);
  await h.until(async () => Boolean(await h.refusal(page, this.amNotesAt)), h.WAIT.element);
});

/**
 * Switch the session's role with the account's menu ("Switch role"), by the role's title as the menu shows it.
 *
 * Example #1: When I switch to the role "Admin"
 * Example #2: When I switch to the role "Member"
 * Example #3: And I switch to the role "Root"
 * Example #4: When we switch to the role "Member"
 * Example #5: When switch to the role "Admin"
 *
 * Fails with: The account cannot switch to the role "Editor"; it may switch to "Admin", "Member", "Root".
 * Hint: The roles of an account are set in Users & Permissions; an account with one role has no "Switch role".
 */
When(/^(I |we )*switch to the role "([^"]*)"$/, async function (pronounCase, role) {
  const page = this.page;
  const options = await roleOptions(this);
  const option = options.find((o) => h.same(o, role));
  if (!option) {
    await page.keyboard.press('Escape');
    throw h.failure(page, `The account cannot switch to the role "${role}"; it may switch to ${h.quoted(options)}.`, { hint: 'The roles of an account are set in Users & Permissions; an account with one role has no "Switch role".' });
  }
  const before = ((await h.storedSession(page)) || {}).NOCOBASE_ROLE || '';
  // The list of roles opens under the account's menu, whose lower entries ("Clear cache", "Restart application") cover
  // it: a pointer there would press them. The role is chosen on its item itself.
  await page.locator('.ant-select-dropdown:visible').last().locator(`.ant-select-item-option[title="${option.replace(/"/g, '\\"')}"]`).dispatchEvent('click');
  // The site reloads its pages with the new role.
  await h.until(async () => (((await h.storedSession(page)) || {}).NOCOBASE_ROLE || '') !== before, h.WAIT.page);
  await h.settle(page);
  await h.layoutReady(page);
});

/** Close the open menus and lists, and wait until they have gone. */
async function closeMenus(page) {
  await page.keyboard.press('Escape');
  await page.keyboard.press('Escape');
  await page.mouse.move(5, 600);
  await h.until(async () => !(await page.locator('.ant-dropdown:visible, .ant-select-dropdown:visible').count()), 3000);
}

/** Open the account's menu and its "Switch role" list; returns the roles it offers (their titles). */
async function roleOptions(world) {
  const page = world.page;
  const menu = await accountMenu(world);
  const item = menu.getByRole('menuitem', { name: /Switch role/ });
  if (!(await h.until(() => item.isVisible(), 3000))) return [];
  await item.locator('.ant-select-selector').click();
  const list = page.locator('.ant-select-dropdown:visible').last();
  await h.until(() => list.isVisible(), h.WAIT.element);
  return (await list.locator(".ant-select-item-option").evaluateAll((os) => os.map((o) => o.getAttribute("title") || o.textContent || ""))).map(h.fold).filter(Boolean);
}

/**
 * The roles the account may switch to, as the account's menu lists them, in any order.
 *
 * Example #1: Then I should be able to switch to the roles "Admin, Member, Root"
 * Example #2: Then I should be able to switch to the roles "Root, Admin"
 * Example #3: And we should be able to switch to the roles "Member"
 * Example #4: Then I should be able to switch to the roles "Admin, Member"
 * Example #5: And I should be able to switch to the roles "Root"
 *
 * Fails with: The account may not switch to the roles "Editor"; its menu offers "Admin", "Member", "Root".
 * Hint: An account with one role has no "Switch role" in its menu; its roles are set in Users & Permissions.
 */
Then(/^(I |we )*should be able to switch to the roles "([^"]*)"$/, async function (pronounCase, list) {
  const wanted = list.split(',').map(h.fold).filter(Boolean);
  const options = await roleOptions(this);
  await closeMenus(this.page);
  const missing = wanted.filter((w) => !options.some((o) => h.same(o, w)));
  if (missing.length) throw h.failure(this.page, `The account may not switch to the roles ${h.quoted(missing)}; its menu offers ${h.quoted(options)}.`, { hint: 'An account with one role has no "Switch role" in its menu; its roles are set in Users & Permissions.' });
});

/**
 * The account's menu offers no "Switch role": the account has one role.
 *
 * Example #1: Then I should not be able to switch roles
 * Example #2: And I should not be able to switch roles
 * Example #3: Then we should not be able to switch roles
 * Example #4: And we should not be able to switch roles
 * Example #5: Then I should not be able to switch roles
 *
 * Fails with: The account's menu offers "Switch role", to "Admin", "Member", "Root".
 * Hint: An account with more than one role may switch between them.
 */
Then(/^(I |we )*should not be able to switch roles$/, async function (pronounCase) {
  const options = await roleOptions(this);
  await closeMenus(this.page);
  if (options.length) throw h.failure(this.page, `The account's menu offers "Switch role", to ${h.quoted(options)}.`, { hint: 'An account with more than one role may switch between them.' });
});

/**
 * The session's current role, by its title (the one "Switch role" shows), read from the site's API.
 *
 * Example #1: Then my current role should be "Root"
 * Example #2: Then my current role should be "Admin"
 * Example #3: And my current role should be "Member"
 * Example #4: Then our current role should be "Admin"
 * Example #5: And my current role should be "Root"
 *
 * Fails with: The session's role is "Root", not "Member".
 * Hint: Switch it with the account's menu ("When I switch to the role "Member"").
 */
Then(/^(my|our) current role should be "([^"]*)"$/, async function (pronounCase, role) {
  const page = this.page;
  const name = ((await h.storedSession(page)) || {}).NOCOBASE_ROLE || '';
  const roles = await h.all(this, 'roles:list');
  const title = (r) => String(r.title || r.name).replace(/^\{\{\s*t\("([^"]*)"\)\s*\}\}$/, '$1');
  const now = roles.find((r) => r.name === name);
  const nowTitle = now ? title(now) : name;
  if (!h.same(nowTitle, role) && !h.same(name, role)) {
    throw h.failure(page, `The session's role is "${nowTitle || 'none'}", not "${role}".`, { hint: `Switch it with the account's menu ("When I switch to the role "${role}"").` });
  }
});

/**
 * Fill in the "Change password" form of the account's menu, and send it: for the form's refusals only. A suite never
 * changes a password (the accounts are configuration), so the step refuses, before sending, a form with the account's
 * own password and a confirmation that matches.
 *
 * Example #1: When I change my password from "wrong-one" to "Abc.12345678" confirmed as "Abc.12345678"
 * Example #2: When I change my password from "wrong-one" to "Abc.12345678" confirmed as "Abc.87654321"
 * Example #3: And we change our password from "not-mine1" to "Abc.12345678" confirmed as "Abc.12345678"
 * Example #4: When I change my password from "" to "" confirmed as ""
 * Example #5: When I change my password from "wrong-one" to "x" confirmed as "y"
 *
 */
When(/^(I |we )*change (my|our) password from "([^"]*)" to "([^"]*)" confirmed as "([^"]*)"$/, async function (pronounCase, ownCase, old, next, confirm) {
  const page = this.page;
  for (const s of [old, next, confirm]) if (s && !this.amSecrets.includes(s)) this.amSecrets.push(s);
  const handle = this.amSignedIn;
  const own = handle ? h.resolveUser(this, handle).password : '';
  if (old && next && next === confirm && (!own || old === own)) {
    throw h.friendly({ message: 'Sending this form would change the account\'s password: a suite never changes one.', hint: 'Use a wrong old password or a confirmation that differs, to test the form\'s refusals.' });
  }
  const menu = await accountMenu(this);
  await menu.getByRole('menuitem', { name: 'Change password' }).click();
  const dialog = page.locator('.ant-modal:visible, .ant-drawer-open').filter({ hasText: 'Change password' }).last();
  if (!(await h.until(() => dialog.isVisible(), h.WAIT.element))) throw h.failure(page, 'The "Change password" form did not open.', { hint: 'It is in the account\'s menu.' });
  const field = (name) => dialog.getByRole('button', { name: `block-item-Password-${name}` }).getByRole('textbox');
  await field('Old password').fill(old);
  await field('New password').fill(next);
  await field('Confirm password').fill(confirm);
  this.amNotesAt = (await h.notes(page)).length;
  await h.clickAndAwait(page, dialog.getByRole('button', { name: 'action-Action-Submit' }), 'auth:changePassword', 4000);
  await h.until(async () => Boolean(await h.refusal(page, this.amNotesAt)), h.WAIT.element);
});

/**
 * The "Change password" form refused what it was sent, and says so: in its message, or under a field. The form is
 * closed after the step.
 *
 * Example #1: Then the password change should be refused with "The password is incorrect, please re-enter"
 * Example #2: Then the password change should be refused with "Password mismatch"
 * Example #3: And the password change should be refused with "The field value is required"
 * Example #4: Then the password change should be refused with "password is incorrect"
 * Example #5: And the password change should be refused with "mismatch"
 *
 * Fails with: The password change was not refused with "Too short"; the form says "Password mismatch".
 * Hint: The message is the form's own; open "Change password" in the account's menu to read it.
 */
Then(/^the password change should be refused with "([^"]*)"$/, async function (expected) {
  const page = this.page;
  const said = await h.until(async () => {
    const s = await h.refusal(page, this.amNotesAt);
    return h.holds(s, expected) ? s : '';
  }, h.WAIT.element) || await h.refusal(page, this.amNotesAt);
  const dialog = page.locator('.ant-modal:visible').filter({ hasText: 'Change password' }).last();
  if (await dialog.isVisible().catch(() => false)) await dialog.getByRole('button', { name: 'action-Action-Cancel' }).click().catch(() => {});
  if (!h.holds(said, expected)) {
    throw h.failure(page, `The password change was not refused with "${expected}"; ${said ? `the form says "${said}"` : 'the form shows no refusal'}.`, { hint: 'The message is the form\'s own; open "Change password" in the account\'s menu to read it.' });
  }
});

/**
 * The account's profile ("Edit profile" of the account's menu) shows this value in a field, by the field's label. The
 * form is closed without saving.
 *
 * Example #1: Then my profile should show "member@example.com" as the "Email"
 * Example #2: Then my profile should show "manager" as the "Username"
 * Example #3: And my profile should show "administrator" as the "Nickname"
 * Example #4: Then our profile should show "manager@example.com" as the "Email"
 * Example #5: And my profile should show "member" as the "Username"
 *
 * Fails with: The profile's "Email" is "member@example.com", not "manager@example.com".
 * Hint: The profile is the signed-in account's own; log in with the right account first.
 */
Then(/^(my|our) profile should show "([^"]*)" as the "([^"]*)"$/, async function (ownCase, value, label) {
  const page = this.page;
  const menu = await accountMenu(this);
  await menu.getByRole('menuitem', { name: 'Edit profile' }).click();
  const drawer = page.locator('.ant-drawer-open').filter({ hasText: 'Edit profile' }).last();
  if (!(await h.until(() => drawer.isVisible(), h.WAIT.element))) throw h.failure(page, 'The "Edit profile" form did not open.', { hint: 'It is in the account\'s menu.' });
  const field = drawer.locator(`[aria-label$="-${label}"]`).getByRole('textbox').first();
  const found = await h.until(() => field.isVisible(), h.WAIT.element);
  const got = found ? await h.until(async () => field.inputValue(), h.WAIT.element) : null;
  await drawer.getByRole('button', { name: 'action-Action-Cancel-users-form' }).click().catch(() => page.keyboard.press('Escape'));
  if (!found) throw h.failure(page, `The profile has no field "${label}".`, { hint: 'Its fields are "Nickname", "Username", "Email" and "Phone".' });
  if (!h.same(got, value)) throw h.failure(page, `The profile's "${label}" is "${got}", not "${value}".`, { hint: 'The profile is the signed-in account\'s own; log in with the right account first.' });
});
