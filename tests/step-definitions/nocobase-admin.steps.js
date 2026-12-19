'use strict';

// Settings step definitions: the settings menu (the gear of the top bar) and what an account may open there, the
// collections of a data source and their fields (a collection a scenario makes is named "Webship test ..." and removed at
// its end), the users and their roles, the roles and their users, the plugins, and the UI editor (a page a scenario adds
// to the menu is named "Webship test ..." and removed at its end).

const { When, Then } = require('@cucumber/cucumber');
const h = require('./nocobase-helpers');

/** Open the settings menu (the gear of the top bar); returns it, or null when the account has none. */
async function settingsMenu(world) {
  const page = world.page;
  if (!page.url().includes('/admin')) await h.goAdmin(world);
  await h.layoutReady(page);
  const gear = page.getByRole('banner').getByRole('button', { name: 'setting', exact: true }).first();
  if (!(await gear.isVisible().catch(() => false))) return null;
  // The menu opens on the gear's hover and on its click, and a click on an open menu closes it: open it, then look.
  const menu = page.locator('.ant-dropdown:visible').filter({ has: page.getByRole('menuitem') }).last();
  for (let i = 0; i < 3 && !(await menu.isVisible().catch(() => false)); i += 1) {
    await gear.hover();
    if (await h.until(() => menu.isVisible(), 1500)) break;
    await gear.click();
    if (await h.until(() => menu.isVisible(), 1500)) break;
  }
  return (await menu.isVisible().catch(() => false)) ? menu : null;
}

/** Close the settings menu (the pointer leaves it). */
async function closeMenu(page) {
  await page.mouse.move(5, 600);
  await page.keyboard.press('Escape');
  await h.until(async () => !(await page.locator('.ant-dropdown:visible').count()), 3000);
}

/** The entries of the open settings menu. */
async function entries(menu) {
  return (await menu.getByRole('link').allInnerTexts().catch(() => [])).map(h.fold).filter(Boolean);
}

/**
 * The top bar has the settings menu (the gear), or has not: an account whose roles may not configure the site has none.
 *
 * Example #1: Then I should see the settings menu
 * Example #2: Then I should not see the settings menu
 * Example #3: And I should see the settings menu
 * Example #4: Then we should not see the settings menu
 * Example #5: And we should see the settings menu
 *
 * Fails with: The top bar has the settings menu.
 * Hint: The settings are for the roles that may configure plugins (Users & Permissions, a role's "System").
 */
Then(/^(I |we )*should( not)* see the settings menu$/, async function (pronounCase, not) {
  const page = this.page;
  if (!page.url().includes('/admin')) await h.goAdmin(this);
  await h.layoutReady(page);
  const gear = page.getByRole('banner').getByRole('button', { name: 'setting', exact: true }).first();
  const ok = await h.until(async () => {
    const v = await gear.isVisible().catch(() => false);
    return not ? !v : v;
  }, not ? 2000 : h.WAIT.element);
  if (!ok) throw h.failure(page, not ? 'The top bar has the settings menu.' : 'The top bar has no settings menu.', { hint: 'The settings are for the roles that may configure plugins (Users & Permissions, a role\'s "System").' });
});

/**
 * The settings menu offers an entry, or does not.
 *
 * Example #1: Then the settings menu should offer "Plugin manager"
 * Example #2: Then the settings menu should offer "Users & Permissions"
 * Example #3: And the settings menu should offer "Data sources"
 * Example #4: Then the settings menu should not offer "Backup manager"
 * Example #5: And the settings menu should offer "System settings"
 *
 * Fails with: The settings menu does not offer "Billing"; it offers "Plugin manager", "Data sources", "Users & Permissions".
 * Hint: The menu lists the plugins' settings the role may open (Users & Permissions, a role's "Plugin settings").
 */
Then(/^the settings menu should( not)* offer "([^"]*)"$/, async function (not, entry) {
  const page = this.page;
  const menu = await settingsMenu(this);
  if (!menu) {
    if (not) return;
    throw h.failure(page, 'The top bar has no settings menu.', { hint: 'The settings are for the roles that may configure plugins.' });
  }
  const list = await entries(menu);
  await closeMenu(page);
  const has = list.some((e) => h.same(e, entry));
  if (not ? has : !has) throw h.failure(page, not ? `The settings menu offers "${entry}".` : `The settings menu does not offer "${entry}"; it offers ${h.quoted(list)}.`, { hint: 'The menu lists the plugins\' settings the role may open (Users & Permissions, a role\'s "Plugin settings").' });
});

/**
 * Open an entry of the settings menu, by its title, and wait until its page has drawn.
 *
 * Example #1: When I open the settings "Plugin manager"
 * Example #2: When I open the settings "Users & Permissions"
 * Example #3: And I open the settings "Data sources"
 * Example #4: When we open the settings "System settings"
 * Example #5: When open the settings "Plugin manager"
 *
 * Fails with: The settings menu does not offer "Billing"; it offers "Plugin manager", "Data sources", "Users & Permissions".
 * Hint: The menu lists the plugins' settings the role may open.
 */
When(/^(I |we )*open the settings "([^"]*)"$/, async function (pronounCase, entry) {
  const page = this.page;
  const menu = await settingsMenu(this);
  if (!menu) throw h.failure(page, 'The top bar has no settings menu.', { hint: 'The settings are for the roles that may configure plugins.' });
  const link = menu.getByRole('link', { name: h.exactly(entry) }).first();
  if (!(await link.isVisible().catch(() => false))) {
    const list = await entries(menu);
    await closeMenu(page);
    throw h.failure(page, `The settings menu does not offer "${entry}"; it offers ${h.quoted(list)}.`, { hint: 'The menu lists the plugins\' settings the role may open.' });
  }
  await link.click();
  await h.until(() => page.url().includes('/admin/settings/'), h.WAIT.page);
  await h.until(async () => h.holds(await page.locator('main').last().innerText().catch(() => ''), entry) || h.holds(await page.title(), entry), h.WAIT.page);
  await h.settle(page);
});

/**
 * The page of a setting opened by its address is refused: the site sends the account back to its pages.
 *
 * Example #1: Then I should not be able to open the settings "plugin-manager"
 * Example #2: Then I should not be able to open the settings "users-permissions"
 * Example #3: And I should not be able to open the settings "data-source-manager"
 * Example #4: Then we should not be able to open the settings "system-settings"
 * Example #5: And I should not be able to open the settings "plugin-manager"
 *
 * Fails with: The settings "plugin-manager" opened (https://nocobasesteps.ddev.site/admin/settings/plugin-manager).
 * Hint: A role sees the settings it may open; the others send it back to its first page.
 */
Then(/^(I |we )*should not be able to open the settings "([^"]*)"$/, async function (pronounCase, path) {
  const page = this.page;
  await h.go(page, h.url(this, `/admin/settings/${path}`));
  await h.layoutReady(page);
  const out = await h.until(async () => !page.url().includes(`/admin/settings/${path}`), h.WAIT.page);
  if (!out) throw h.failure(page, `The settings "${path}" opened (${page.url()}).`, { hint: 'A role sees the settings it may open; the others send it back to its first page.' });
});

/** Open the collections of the main data source, and wait for their table. */
async function goCollections(world) {
  const page = world.page;
  if (!page.url().includes('/admin/settings/data-source-manager/main/collections')) {
    await h.go(page, h.url(world, '/admin/settings/data-source-manager/main/collections'));
    await h.layoutReady(page);
  }
  const ok = await h.until(async () => (await page.locator('main tbody tr.ant-table-row').count()) > 0, h.WAIT.page);
  if (!ok) throw h.failure(page, 'The collections of the data source did not show.', { hint: 'Open Settings, Data sources, "Main" in a browser; the role may not configure the data sources.' });
  await h.settle(page);
}

/** The collections on the page: [{ title, name }]. */
async function collections(page) {
  return page.locator('main tbody tr.ant-table-row').evaluateAll((rows) => rows.map((r) => {
    const c = [...r.querySelectorAll('td')].map((td) => (td.innerText || '').replace(/\s+/g, ' ').trim());
    return { title: c[1] || '', name: c[2] || '' };
  }));
}

/**
 * Open the collections of the main data source (Settings, Data sources, "Main").
 *
 * Example #1: When I go to the collections
 * Example #2: Given I go to the collections
 * Example #3: When we go to the collections
 * Example #4: And I go to the collections
 * Example #5: When go to the collections
 *
 */
When(/^(I |we )*go to the collections$/, async function (pronounCase) {
  await goCollections(this);
});

/**
 * The collections of the main data source include one, by its display name (or its name), or do not.
 *
 * Example #1: Then the collections should include "Orders"
 * Example #2: Then the collections should include "Users"
 * Example #3: And the collections should not include "Webship test things"
 * Example #4: Then the collections should include "Webship test things"
 * Example #5: And the collections should include "orders"
 *
 * Fails with: The collections do not include "Invoices"; they are "Roles", "Users", "Orders".
 * Hint: A collection is named by its display name or its name.
 */
Then(/^the collections should( not)* include "([^"]*)"$/, async function (not, name) {
  const page = this.page;
  await goCollections(this);
  let list = [];
  const ok = await h.until(async () => {
    list = await collections(page);
    const has = list.some((c) => h.same(c.title, name) || h.same(c.name, name));
    return not ? !has : has;
  }, not ? 3000 : h.WAIT.element);
  if (!ok) throw h.failure(page, not ? `The collections include "${name}".` : `The collections do not include "${name}"; they are ${h.quoted(list.map((c) => c.title))}.`, { hint: 'A collection is named by its display name or its name.' });
});

/**
 * Create a general collection in the main data source ("Create collection", "General collection"), by its display name
 * and its name, with the preset fields. A collection a scenario makes is named "Webship test ..." and removed at its end.
 *
 * Example #1: When I create the collection "Webship test things" named "webship_test_things"
 * Example #2: When I create the collection "Webship test notes" named "webship_test_notes"
 * Example #3: And we create the collection "Webship test items" named "webship_test_items"
 * Example #4: When I create the collection "Webship test things" named "webship_test_things"
 * Example #5: When create the collection "Webship test tasks" named "webship_test_tasks"
 *
 * Fails with: The site refused the collection "Webship test things": Collection name already exists
 * Hint: A collection's name is unique; a scenario's collection is removed at its end.
 */
When(/^(I |we )*create the collection "([^"]*)" named "([^"]*)"$/, async function (pronounCase, title, name) {
  const page = this.page;
  if (!title.startsWith(h.PREFIX)) throw h.friendly({ message: `A scenario's collection is named "${h.PREFIX} ...", not "${title}".`, hint: 'The clean-up removes what a scenario made by that name.' });
  this.amMade = true;
  await goCollections(this);
  await page.getByRole('button', { name: /Create collection/ }).hover();
  const item = page.getByRole('menuitem', { name: 'General collection', exact: true });
  if (!(await h.until(() => item.isVisible(), h.WAIT.element))) await page.getByRole('button', { name: /Create collection/ }).click();
  await item.click();
  const dialog = page.locator('.ant-modal:visible, .ant-drawer-open').filter({ hasText: 'Create collection' }).last();
  if (!(await h.until(() => dialog.isVisible(), h.WAIT.element))) throw h.failure(page, 'The form of a new collection did not open.', { hint: 'Open "Create collection", "General collection" in a browser.' });
  await dialog.getByRole('button', { name: 'block-item-Input-collections-Collection display name' }).getByRole('textbox').fill(title);
  await dialog.getByRole('button', { name: 'block-item-Input-collections-Collection name' }).getByRole('textbox').fill(name);
  this.amNotesAt = (await h.notes(page)).length;
  const r = await h.clickAndAwait(page, dialog.getByRole('button', { name: 'action-Action-Submit-collections' }), 'collections:create');
  if (!r || r.status() >= 400) {
    const said = r ? (((await r.json().catch(() => ({}))).errors || [])[0] || {}).message : await h.refusal(page, this.amNotesAt);
    throw h.failure(page, `The site refused the collection "${title}": ${said || 'no answer'}`, { hint: 'A collection\'s name is unique; a scenario\'s collection is removed at its end.' });
  }
  await h.until(async () => (await collections(page)).some((c) => h.same(c.title, title)), h.WAIT.element);
});

/**
 * Delete a collection of the main data source with its row's "Delete" and the confirmation, by its display name. Only
 * a collection a scenario made ("Webship test ...").
 *
 * Example #1: When I delete the collection "Webship test things"
 * Example #2: When I delete the collection "Webship test notes"
 * Example #3: And we delete the collection "Webship test items"
 * Example #4: When I delete the collection "Webship test things"
 * Example #5: When delete the collection "Webship test tasks"
 *
 * Fails with: The collections do not include "Webship test things".
 * Hint: Create it first in the scenario ("When I create the collection ... named ...").
 */
When(/^(I |we )*delete the collection "([^"]*)"$/, async function (pronounCase, title) {
  const page = this.page;
  if (!title.startsWith(h.PREFIX)) throw h.friendly({ message: `A scenario deletes only a collection it made ("${h.PREFIX} ..."), not "${title}".`, hint: 'The collections of the test site are read, never changed.' });
  await goCollections(this);
  const c = (await collections(page)).find((x) => h.same(x.title, title));
  if (!c) throw h.failure(page, `The collections do not include "${title}".`, { hint: 'Create it first in the scenario ("When I create the collection ... named ...").' });
  await page.getByRole('button', { name: `delete-button-${c.name}`, exact: true }).click();
  const modal = await h.until(() => h.openModal(page), h.WAIT.element);
  if (!modal) throw h.failure(page, 'The deletion asked for no confirmation.', { hint: 'Delete the collection in a browser and look at what shows.' });
  this.amNotesAt = (await h.notes(page)).length;
  await h.clickAndAwait(page, h.modalButton(modal, /^\s*(OK|Confirm)\s*$/i), 'collections:destroy');
  await h.until(async () => !(await collections(page)).some((x) => h.same(x.title, title)), h.WAIT.element);
});

/**
 * A collection of the main data source has a field, by the field's display name (or its name), as its "Configure
 * fields" lists them; or has not.
 *
 * Example #1: Then the collection "Orders" should have the field "Customer"
 * Example #2: Then the collection "Orders" should have the field "Status"
 * Example #3: And the collection "Users" should have the field "Email"
 * Example #4: Then the collection "Orders" should not have the field "Price"
 * Example #5: And the collection "Webship test things" should have the field "Created at"
 *
 * Fails with: The collection "Orders" has no field "Price"; it has "ID", "Created at", "Created by", "Last updated at", "Last updated by", "Customer", "Status", "Total".
 * Hint: A field is named by its display name or its name.
 */
Then(/^the collection "([^"]*)" should( not)* have the field "([^"]*)"$/, async function (title, not, field) {
  const page = this.page;
  await goCollections(this);
  const c = (await collections(page)).find((x) => h.same(x.title, title) || h.same(x.name, title));
  if (!c) throw h.failure(page, `The collections do not include "${title}".`, { hint: 'A collection is named by its display name or its name.' });
  await page.getByRole('button', { name: `action-Action.Link-Configure fields-collections-${c.name}`, exact: true }).click();
  const drawer = page.locator('.ant-drawer-open').filter({ hasText: 'Configure fields' }).last();
  await h.until(async () => (await drawer.locator('tbody tr.ant-table-row').count()) > 0, h.WAIT.page);
  const fields = await drawer.locator('tbody tr.ant-table-row').evaluateAll((rows) => rows.map((r) => {
    const c2 = [...r.querySelectorAll('td')].map((td) => (td.innerText || '').replace(/\s+/g, ' ').trim());
    return { title: c2[1] || '', name: c2[2] || '' };
  }));
  await page.keyboard.press('Escape');
  await h.until(async () => !(await drawer.isVisible().catch(() => false)), h.WAIT.element);
  const has = fields.some((f) => h.same(f.title, field) || h.same(f.name, field));
  if (not ? has : !has) throw h.failure(page, not ? `The collection "${title}" has the field "${field}".` : `The collection "${title}" has no field "${field}"; it has ${h.quoted(fields.map((f) => f.title))}.`, { hint: 'A field is named by its display name or its name.' });
});

/** Open the users of the site (Users & Permissions, Users), and wait for their table. */
async function goUsers(world) {
  const page = world.page;
  await h.go(page, h.url(world, '/admin/settings/users-permissions/users'));
  await h.layoutReady(page);
  const ok = await h.until(async () => (await page.locator('main tbody tr.ant-table-row').count()) > 0, h.WAIT.page);
  if (!ok) throw h.failure(page, 'The users of the site did not show.', { hint: 'Open Settings, Users & Permissions in a browser; the role may not manage users.' });
}

/**
 * Open the users of the site (Users & Permissions, Users).
 *
 * Example #1: When I go to the users
 * Example #2: Given I go to the users
 * Example #3: When we go to the users
 * Example #4: And I go to the users
 * Example #5: When go to the users
 *
 */
When(/^(I |we )*go to the users$/, async function (pronounCase) {
  await goUsers(this);
});

/**
 * The users of the site list an account (by its username) with these roles, in any order.
 *
 * Example #1: Then the user "manager" should have the roles "Admin"
 * Example #2: Then the user "member" should have the roles "Member"
 * Example #3: And the user "administrator" should have the roles "Root, Admin, Member"
 * Example #4: Then the user "manager" should have the roles "Admin"
 * Example #5: And the user "member" should have the roles "Member"
 *
 * Fails with: The user "member" has the roles "Member", not "Admin".
 * Hint: The roles of an account are set by the build of the site; the list shows them by their titles.
 */
Then(/^the user "([^"]*)" should have the roles "([^"]*)"$/, async function (username, list) {
  const page = this.page;
  if (!page.url().includes('/users-permissions/users')) await goUsers(this);
  const rows = await page.locator('main tbody tr.ant-table-row').evaluateAll((rs) => rs.map((r) => [...r.querySelectorAll('td')].map((td) => (td.innerText || '').replace(/\s+/g, ' ').trim())));
  const headers = (await page.locator('main thead th').allInnerTexts()).map(h.fold);
  const uCol = headers.findIndex((t) => h.same(t, 'Username'));
  const rCol = headers.findIndex((t) => h.same(t, 'Roles'));
  const row = rows.find((r) => h.same(r[uCol], username));
  if (!row) throw h.failure(page, `The users do not include "${username}"; they are ${h.quoted(rows.map((r) => r[uCol]))}.`, { hint: 'The accounts are made by the build of the site.' });
  const have = String(row[rCol] || '').split(',').map(h.fold).filter(Boolean);
  const want = list.split(',').map(h.fold).filter(Boolean);
  const okRoles = have.length === want.length && want.every((w) => have.some((x) => h.same(x, w)));
  if (!okRoles) throw h.failure(page, `The user "${username}" has the roles "${have.join(', ')}", not "${want.join(', ')}".`, { hint: 'The roles of an account are set by the build of the site; the list shows them by their titles.' });
});

/** Open the roles (Users & Permissions, Roles & Permissions). */
async function goRoles(world) {
  const page = world.page;
  await h.go(page, h.url(world, '/admin/settings/users-permissions/roles'));
  await h.layoutReady(page);
  const ok = await h.until(() => page.getByRole('button', { name: 'action-Action-New role-roles' }).isVisible(), h.WAIT.page);
  if (!ok) throw h.failure(page, 'The roles did not show.', { hint: 'Open Settings, Users & Permissions, Roles & Permissions in a browser; the role may not manage roles.' });
}

/** The roles the roles page lists, by their titles. */
async function roleTitles(page) {
  return (await page.locator('main .ant-menu').last().getByRole('menuitem').allInnerTexts().catch(() => []))
    .map((t) => h.fold(t).replace(/\s*Default$/, '')).filter(Boolean);
}

/**
 * The roles of the site (Users & Permissions, Roles & Permissions) include one, by its title, or do not. The roles page
 * lists the roles an account may be given (not Root).
 *
 * Example #1: Then the roles should include "Admin"
 * Example #2: Then the roles should include "Member"
 * Example #3: And the roles should not include "Root"
 * Example #4: Then the roles should not include "Editor"
 * Example #5: And the roles should include "Admin"
 *
 * Fails with: The roles do not include "Editor"; they are "Admin", "Member".
 * Hint: The roles page lists the roles an account may be given; Root is not among them.
 */
Then(/^the roles should( not)* include "([^"]*)"$/, async function (not, role) {
  const page = this.page;
  await goRoles(this);
  let list = [];
  const ok = await h.until(async () => {
    list = await roleTitles(page);
    const has = list.some((t) => h.same(t, role));
    return list.length && (not ? !has : has);
  }, h.WAIT.element);
  if (!ok) throw h.failure(page, not ? `The roles include "${role}".` : `The roles do not include "${role}"; they are ${h.quoted(list)}.`, { hint: 'The roles page lists the roles an account may be given; Root is not among them.' });
});

/**
 * A role's "Users" tab lists an account (by its username), or does not.
 *
 * Example #1: Then the role "Admin" should list the user "manager"
 * Example #2: Then the role "Member" should list the user "member"
 * Example #3: And the role "Admin" should not list the user "member"
 * Example #4: Then the role "Member" should not list the user "manager"
 * Example #5: And the role "Admin" should list the user "administrator"
 *
 * Fails with: The role "Admin" does not list the user "member"; it lists "administrator", "manager".
 * Hint: The accounts of a role are set by the build of the site.
 */
Then(/^the role "([^"]*)" should( not)* list the user "([^"]*)"$/, async function (role, not, username) {
  const page = this.page;
  await goRoles(this);
  const item = page.locator('main .ant-menu').last().getByRole('menuitem').filter({ hasText: role }).first();
  if (!(await item.isVisible().catch(() => false))) throw h.failure(page, `The roles do not include "${role}"; they are ${h.quoted(await roleTitles(page))}.`, { hint: 'The roles page lists the roles an account may be given; Root is not among them.' });
  await item.click();
  await page.getByRole('tab', { name: 'Users', exact: true }).click();
  const panel = page.getByRole('tabpanel', { name: 'Users' });
  await h.until(async () => (await panel.locator('tbody tr.ant-table-row').count()) > 0 || (await panel.locator('.ant-empty').count()) > 0, h.WAIT.page);
  await h.settle(page);
  const names = await panel.locator('tbody tr.ant-table-row').evaluateAll((rs) => rs.map((r) => (r.querySelectorAll('td')[1] || {}).innerText || '').map((t) => t.trim()));
  const has = names.some((n) => h.same(n, username));
  if (not ? has : !has) throw h.failure(page, not ? `The role "${role}" lists the user "${username}".` : `The role "${role}" does not list the user "${username}"; it lists ${h.quoted(names)}.`, { hint: 'The accounts of a role are set by the build of the site.' });
});

/** Open the plugin manager. */
async function goPlugins(world) {
  const page = world.page;
  if (!page.url().includes('/admin/settings/plugin-manager')) {
    await h.go(page, h.url(world, '/admin/settings/plugin-manager'));
    await h.layoutReady(page);
  }
  const ok = await h.until(() => page.getByRole('textbox', { name: 'Search plugin' }).isVisible(), h.WAIT.page);
  if (!ok) throw h.failure(page, 'The plugin manager did not show.', { hint: 'Open Settings, Plugin manager in a browser; the role may not manage plugins.' });
}

/** The card of a plugin on the plugin manager, by its title. */
function pluginCard(page, title) {
  return page.locator('main').last().getByRole('button', { name: new RegExp(`^${h.fold(title).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i') })
    .filter({ has: page.getByRole('switch') }).first();
}

/**
 * Search the plugins of the plugin manager by a text.
 *
 * Example #1: When I search the plugins for "Access control"
 * Example #2: When I search the plugins for "Workflow"
 * Example #3: And we search the plugins for "Users"
 * Example #4: When I search the plugins for "Data source"
 * Example #5: When search the plugins for "Kanban"
 *
 */
When(/^(I |we )*search the plugins for "([^"]*)"$/, async function (pronounCase, text) {
  const page = this.page;
  await goPlugins(this);
  await page.getByRole('textbox', { name: 'Search plugin' }).fill(text);
  await h.until(async () => {
    const cards = await page.locator('main').last().getByRole('button').filter({ has: page.getByRole('switch') }).allInnerTexts();
    return cards.every((c) => h.holds(c, text)) || cards.length === 0;
  }, h.WAIT.element);
});

/**
 * A plugin of the plugin manager is enabled, or not, by its title. A built-in plugin is enabled and cannot be turned
 * off.
 *
 * Example #1: Then the plugin "Access control" should be enabled
 * Example #2: Then the plugin "Workflow" should be enabled
 * Example #3: And the plugin "Kanban" should be enabled
 * Example #4: Then the plugin "Access control" should not be enabled
 * Example #5: And the plugin "Users" should be enabled
 *
 * Fails with: The plugin "Access control" is enabled.
 * Hint: The plugin manager lists every plugin of the site; its switch says whether it is on.
 */
Then(/^the plugin "([^"]*)" should( not)* be enabled$/, async function (title, not) {
  const page = this.page;
  await goPlugins(this);
  const card = pluginCard(page, title);
  if (!(await h.until(() => card.isVisible(), h.WAIT.element))) throw h.failure(page, `The plugin manager lists no plugin "${title}".`, { hint: 'A plugin is named by the title on its card; search for it ("When I search the plugins for ...").' });
  const on = (await card.getByRole('switch').first().getAttribute('aria-checked')) === 'true';
  if (not ? on : !on) throw h.failure(page, not ? `The plugin "${title}" is enabled.` : `The plugin "${title}" is not enabled.`, { hint: 'The plugin manager lists every plugin of the site; its switch says whether it is on.' });
});

/** Turn the UI editor on or off (the button at the right of the top bar). */
async function editor(world, on) {
  const page = world.page;
  if (!page.url().includes('/admin')) await h.goAdmin(world);
  await h.layoutReady(page);
  const toggle = page.getByRole('banner').getByRole('button', { name: 'highlight', exact: true }).first();
  if (!(await toggle.isVisible().catch(() => false))) {
    throw h.failure(page, 'The top bar has no UI editor.', { hint: 'The UI editor is for the roles that may configure the interface (Users & Permissions, a role\'s "System").' });
  }
  const add = page.getByRole('button', { name: 'plus Add menu item' });
  const isOn = async () => add.isVisible().catch(() => false);
  if ((await isOn()) !== on) await toggle.click();
  if (!(await h.until(async () => (await isOn()) === on, h.WAIT.element))) throw h.failure(page, `The UI editor did not turn ${on ? 'on' : 'off'}.`, { hint: 'Press its button at the right of the top bar in a browser.' });
}

/**
 * Turn the UI editor on or off (the button at the right of the top bar). On, the menu offers "Add menu item" and each
 * block its settings.
 *
 * Example #1: When I turn the UI editor on
 * Example #2: When I turn the UI editor off
 * Example #3: And I turn the UI editor on
 * Example #4: When we turn the UI editor off
 * Example #5: When turn the UI editor on
 *
 * Fails with: The top bar has no UI editor.
 * Hint: The UI editor is for the roles that may configure the interface (Users & Permissions, a role's "System").
 */
When(/^(I |we )*turn the UI editor (on|off)$/, async function (pronounCase, state) {
  await editor(this, state === 'on');
});

/**
 * The top bar offers the UI editor, or does not: an account whose roles may not configure the interface has none.
 *
 * Example #1: Then I should be able to use the UI editor
 * Example #2: Then I should not be able to use the UI editor
 * Example #3: And I should be able to use the UI editor
 * Example #4: Then we should not be able to use the UI editor
 * Example #5: And we should be able to use the UI editor
 *
 * Fails with: The top bar offers the UI editor.
 * Hint: The UI editor is for the roles that may configure the interface (Users & Permissions, a role's "System").
 */
Then(/^(I |we )*should( not)* be able to use the UI editor$/, async function (pronounCase, not) {
  const page = this.page;
  if (!page.url().includes('/admin')) await h.goAdmin(this);
  await h.layoutReady(page);
  const toggle = page.getByRole('banner').getByRole('button', { name: 'highlight', exact: true }).first();
  const ok = await h.until(async () => {
    const v = await toggle.isVisible().catch(() => false);
    return not ? !v : v;
  }, not ? 2000 : h.WAIT.element);
  if (!ok) throw h.failure(page, not ? 'The top bar offers the UI editor.' : 'The top bar has no UI editor.', { hint: 'The UI editor is for the roles that may configure the interface (Users & Permissions, a role\'s "System").' });
});

/**
 * Add a page to the menu with the UI editor ("Add menu item", "Modern page (v2)"), by its title. A page a scenario adds
 * is named "Webship test ..." and removed at its end. The UI editor stays on.
 *
 * Example #1: When I add the page "Webship test page" to the menu
 * Example #2: When I add the page "Webship test report" to the menu
 * Example #3: And we add the page "Webship test page" to the menu
 * Example #4: When I add the page "Webship test list" to the menu
 * Example #5: When add the page "Webship test page" to the menu
 *
 * Fails with: The menu item "Webship test page" was not made: Name already exists
 * Hint: The UI editor's "Add menu item" in a browser shows the same.
 */
When(/^(I |we )*add the page "([^"]*)" to the menu$/, async function (pronounCase, title) {
  const page = this.page;
  if (!title.startsWith(h.PREFIX)) throw h.friendly({ message: `A scenario's page is named "${h.PREFIX} ...", not "${title}".`, hint: 'The clean-up removes what a scenario made by that name.' });
  this.amMade = true;
  await editor(this, true);
  await page.getByRole('button', { name: 'plus Add menu item' }).hover();
  const kind = page.getByRole('menuitem', { name: 'Modern page (v2)' });
  if (!(await h.until(() => kind.isVisible(), h.WAIT.element))) throw h.failure(page, 'The menu "Add menu item" did not open.', { hint: 'Hover "Add menu item" in the top bar with the UI editor on.' });
  await kind.click();
  const dialog = page.getByRole('dialog', { name: 'Add menu item' });
  await h.until(() => dialog.isVisible(), h.WAIT.element);
  await dialog.getByRole('textbox').first().fill(title);
  this.amNotesAt = (await h.notes(page)).length;
  const r = await h.clickAndAwait(page, dialog.getByRole('button', { name: 'Save', exact: true }), 'desktopRoutes:create');
  if (!r || r.status() >= 400) {
    const said = r ? (((await r.json().catch(() => ({}))).errors || [])[0] || {}).message : await h.refusal(page, this.amNotesAt);
    throw h.failure(page, `The menu item "${title}" was not made: ${said || 'no answer'}`, { hint: 'The UI editor\'s "Add menu item" in a browser shows the same.' });
  }
  await h.until(() => h.menuItem(page, title).isVisible(), h.WAIT.element);
});

/**
 * Delete a page from the menu with the UI editor (the menu item's settings, "Delete", "Confirm"), by its title. Only a
 * page a scenario added ("Webship test ..."). The UI editor stays on.
 *
 * Example #1: When I delete the page "Webship test page" from the menu
 * Example #2: When I delete the page "Webship test report" from the menu
 * Example #3: And we delete the page "Webship test page" from the menu
 * Example #4: When I delete the page "Webship test list" from the menu
 * Example #5: When delete the page "Webship test page" from the menu
 *
 * Fails with: The menu has no page "Webship test page".
 * Hint: Add it first in the scenario ("When I add the page ... to the menu").
 */
When(/^(I |we )*delete the page "([^"]*)" from the menu$/, async function (pronounCase, title) {
  const page = this.page;
  if (!title.startsWith(h.PREFIX)) throw h.friendly({ message: `A scenario deletes only a page it added ("${h.PREFIX} ..."), not "${title}".`, hint: 'The pages of the test site are read, never changed.' });
  await editor(this, true);
  const item = h.menuItem(page, title);
  if (!(await h.until(() => item.isVisible(), h.WAIT.element))) throw h.failure(page, `The menu has no page "${title}".`, { hint: 'Add it first in the scenario ("When I add the page ... to the menu").' });
  await item.hover();
  const gear = page.locator('[aria-label="flows-settings"]:visible').first();
  if (!(await h.until(() => gear.isVisible(), h.WAIT.element))) throw h.failure(page, `The menu item "${title}" shows no settings.`, { hint: 'Hover the menu item with the UI editor on; its settings are the last of its three small buttons.' });
  await gear.hover();
  const del = page.locator('.ant-dropdown:visible').last().getByRole('menuitem', { name: 'Delete', exact: true });
  if (!(await h.until(() => del.isVisible(), h.WAIT.element))) await gear.click();
  await del.click();
  const modal = await h.until(() => h.openModal(page), h.WAIT.element);
  if (!modal) throw h.failure(page, 'The deletion asked for no confirmation.', { hint: 'Delete the menu item in a browser and look at what shows.' });
  await h.clickAndAwait(page, h.modalButton(modal, /^\s*(OK|Confirm)\s*$/i), 'desktopRoutes:destroy');
  await h.until(async () => !(await item.isVisible().catch(() => false)), h.WAIT.element);
});
