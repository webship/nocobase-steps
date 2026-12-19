'use strict';

// Page step definitions: the menu of the site's pages, a page's table of records (its rows, its columns, its filter,
// its buttons), a record's popups (the form that adds one, the form that edits it, its details), the confirmation of a
// deletion, the forms' fields and their errors, and the messages the site shows.
//
// A record a scenario adds is named "Webship test ..." in its first field: it is removed at the end of the scenario,
// even when the scenario fails. The records of the test site are read, never changed.

const { When, Then } = require('@cucumber/cucumber');
const h = require('./nocobase-helpers');

/**
 * Open a page of the site from the menu of the top bar, by its title, and wait until it has drawn.
 *
 * Example #1: When I go to the page "Orders"
 * Example #2: Given I go to the page "Orders"
 * Example #3: When we go to the page "Orders"
 * Example #4: And I go to the page "Orders"
 * Example #5: When go to the page "Orders"
 *
 * Fails with: The menu has no page "Invoices"; it has "Orders".
 * Hint: A page is in the menu of the roles that may open it (Users & Permissions, a role's "Desktop routes").
 */
When(/^(I |we )*go to the page "([^"]*)"$/, async function (pronounCase, title) {
  const page = this.page;
  if (!page.url().includes('/admin')) await h.goAdmin(this);
  await h.layoutReady(page);
  const item = h.menuItem(page, title);
  if (!(await h.until(() => item.isVisible(), h.WAIT.element))) {
    throw h.failure(page, `The menu has no page "${title}"; it has ${h.quoted(await h.menuTitles(page))}.`, { hint: 'A page is in the menu of the roles that may open it (Users & Permissions, a role\'s "Desktop routes").' });
  }
  await item.click();
  const opened = await h.until(async () => h.same(await page.title(), title) || h.same(await page.locator('main').first().locator('.ant-page-header-heading-title, h1, h2').first().innerText().catch(() => ''), title), h.WAIT.page);
  if (!opened) throw h.failure(page, `The page "${title}" did not open.`, { hint: 'Open it from the menu in a browser.' });
  await h.settle(page);
});

/**
 * The menu of the top bar has (or has not) a page, by its title.
 *
 * Example #1: Then the menu should have the page "Orders"
 * Example #2: Then the menu should not have the page "Webship test page"
 * Example #3: And the menu should have the page "Webship test page"
 * Example #4: Then the menu should not have the page "Orders"
 * Example #5: And the menu should have the page "Orders"
 *
 * Fails with: The menu has no page "Invoices"; it has "Orders".
 * Hint: A page is in the menu of the roles that may open it; an account without one sees "No pages yet".
 */
Then(/^the menu should( not)* have the page "([^"]*)"$/, async function (not, title) {
  const page = this.page;
  if (!page.url().includes('/admin')) await h.goAdmin(this);
  await h.layoutReady(page);
  const ok = await h.until(async () => {
    const has = (await h.menuTitles(page)).some((t) => h.same(t, title));
    return not ? !has : has;
  }, not ? 3000 : h.WAIT.element);
  if (!ok) {
    const titles = await h.menuTitles(page);
    throw h.failure(page, not ? `The menu has the page "${title}".` : `The menu has no page "${title}"; it has ${h.quoted(titles)}.`, { hint: 'A page is in the menu of the roles that may open it; an account without one sees "No pages yet".' });
  }
});

/**
 * The page that is open, by its title.
 *
 * Example #1: Then I should be on the page "Orders"
 * Example #2: And I should be on the page "Orders"
 * Example #3: Then we should be on the page "Orders"
 * Example #4: And we should be on the page "Orders"
 * Example #5: Then I should be on the page "Orders"
 *
 * Fails with: The open page is "Users & Permissions", not "Orders".
 * Hint: Open the page from the menu ("When I go to the page "Orders"").
 */
Then(/^(I |we )*should be on the page "([^"]*)"$/, async function (pronounCase, title) {
  const page = this.page;
  // A settings page adds the site's name to its title ("Users & Permissions - NocoBase").
  const named = (t) => h.same(t, title) || h.fold(t).toLowerCase().startsWith(`${h.fold(title).toLowerCase()} - `);
  const ok = await h.until(async () => named(await page.title()), h.WAIT.page);
  if (!ok) throw h.failure(page, `The open page is "${await page.title()}", not "${title}".`, { hint: `Open the page from the menu ("When I go to the page "${title}"").` });
});

/**
 * The table of the page shows this many rows (on its page of rows).
 *
 * Example #1: Then the table should show 5 rows
 * Example #2: Then the table should show 1 row
 * Example #3: And the table should show 0 rows
 * Example #4: Then the table should show 6 rows
 * Example #5: And the table should show 2 rows
 *
 * Fails with: The table shows 5 rows, not 7.
 * Hint: The table shows the records the role may view, on one page of rows (its pager says how many there are).
 */
Then(/^the table should show (\d+) rows?$/, async function (count) {
  const page = this.page;
  const n = Number(count);
  let rows = [];
  await h.until(async () => { rows = await h.tableRows(page); return rows.length === n; }, h.WAIT.element);
  if (rows.length !== n) throw h.failure(page, `The table shows ${rows.length} rows, not ${n}.`, { hint: 'The table shows the records the role may view, on one page of rows (its pager says how many there are).' });
});

/**
 * The table's pager tells how many records there are in all ("Total 5 items").
 *
 * Example #1: Then the table should count 5 records
 * Example #2: Then the table should count 1 record
 * Example #3: And the table should count 6 records
 * Example #4: Then the table should count 0 records
 * Example #5: And the table should count 5 records
 *
 * Fails with: The table counts 5 records, not 9.
 * Hint: The pager under the table says "Total N items"; it shows no count when there are none.
 */
Then(/^the table should count (\d+) records?$/, async function (count) {
  const page = this.page;
  const n = Number(count);
  await h.tableReady(page);
  const read = async () => {
    const t = h.fold(await page.locator('main').first().locator('.ant-pagination-total-text').first().innerText().catch(() => ''));
    const m = t.match(/(\d+)/);
    if (m) return Number(m[1]);
    return (await h.tableRows(page)).length === 0 ? 0 : -1;
  };
  let got = -1;
  await h.until(async () => { got = await read(); return got === n; }, h.WAIT.element);
  if (got !== n) throw h.failure(page, `The table counts ${got < 0 ? 'no' : got} records, not ${n}.`, { hint: 'The pager under the table says "Total N items"; it shows no count when there are none.' });
});

/**
 * The table shows (or does not show) a row with a cell of this text.
 *
 * Example #1: Then the table should show a row with "Beta Foods"
 * Example #2: Then the table should not show a row with "Webship test order"
 * Example #3: And the table should show a row with "Webship test order"
 * Example #4: Then the table should not show a row with "Alpha Shop"
 * Example #5: And the table should show a row with "Gamma Tools"
 *
 * Fails with: The table shows no row with "Omega Ltd"; its rows start with "Alpha Shop", "Beta Foods", "Gamma Tools", "Delta Books", "Epsilon Cafe".
 * Hint: A cell's text is matched whole; the table shows one page of rows, as the filter leaves them.
 */
Then(/^the table should( not)* show a row with "([^"]*)"$/, async function (not, text) {
  const page = this.page;
  let rows = [];
  const ok = await h.until(async () => {
    rows = await h.tableRows(page);
    const has = rows.some((r) => r.some((c) => h.same(c, text)));
    return not ? !has : has;
  }, h.WAIT.element);
  if (!ok) {
    const firsts = rows.map((r) => r.find((c, i) => i > 1 && c) || r.find(Boolean) || '').filter(Boolean);
    throw h.failure(page, not ? `The table shows a row with "${text}".` : `The table shows no row with "${text}"; its rows start with ${h.quoted(firsts)}.`, { hint: 'A cell\'s text is matched whole; the table shows one page of rows, as the filter leaves them.' });
  }
});

/**
 * A row of the table (found by a cell's text) shows this text in a column, by the column's title.
 *
 * Example #1: Then the row with "Beta Foods" should show "Paid" in the column "Status"
 * Example #2: Then the row with "Gamma Tools" should show "300" in the column "Total"
 * Example #3: And the row with "Alpha Shop" should show "New" in the column "Status"
 * Example #4: Then the row with "Webship test order" should show "99" in the column "Total"
 * Example #5: And the row with "Delta Books" should show "Delta Books" in the column "Customer"
 *
 * Fails with: The row with "Beta Foods" shows "Paid" in the column "Status", not "Shipped".
 * Hint: A column is named by its title in the table's header; a select shows its option's label.
 */
Then(/^the row with "([^"]*)" should show "([^"]*)" in the column "([^"]*)"$/, async function (key, value, column) {
  const page = this.page;
  const headers = await h.tableHeaders(page);
  const col = headers.findIndex((t) => h.same(t, column));
  if (col < 0) throw h.failure(page, `The table has no column "${column}"; it has ${h.quoted(headers.filter(Boolean))}.`, { hint: 'A column is named by its title in the table\'s header.' });
  let row = null;
  const ok = await h.until(async () => {
    row = (await h.tableRows(page)).find((r) => r.some((c) => h.same(c, key)));
    return row && h.same(row[col], value);
  }, h.WAIT.element);
  if (!row) throw h.failure(page, `The table shows no row with "${key}".`, { hint: 'A cell\'s text is matched whole.' });
  if (!ok) throw h.failure(page, `The row with "${key}" shows "${row[col]}" in the column "${column}", not "${value}".`, { hint: 'A column is named by its title in the table\'s header; a select shows its option\'s label.' });
});

/**
 * The column of the table, read from top to bottom, separated by commas.
 *
 * Example #1: Then the column "Customer" should read "Alpha Shop, Beta Foods, Gamma Tools, Delta Books, Epsilon Cafe"
 * Example #2: Then the column "Total" should read "120, 80, 300, 45, 150"
 * Example #3: And the column "Status" should read "Paid, Paid"
 * Example #4: Then the column "Customer" should read "Beta Foods"
 * Example #5: And the column "Total" should read "80"
 *
 * Fails with: The column "Total" reads "120, 80, 300, 45, 150", not "300, 150, 120, 80, 45".
 * Hint: The table shows its rows in the order of the records' sort (by default the order they were made in).
 */
Then(/^the column "([^"]*)" should read "([^"]*)"$/, async function (column, list) {
  const page = this.page;
  const headers = await h.tableHeaders(page);
  const col = headers.findIndex((t) => h.same(t, column));
  if (col < 0) throw h.failure(page, `The table has no column "${column}"; it has ${h.quoted(headers.filter(Boolean))}.`, { hint: 'A column is named by its title in the table\'s header.' });
  const wanted = list.split(',').map(h.fold);
  let got = [];
  const ok = await h.until(async () => {
    got = (await h.tableRows(page)).map((r) => h.fold(r[col]));
    return got.length === wanted.length && got.every((g, i) => h.same(g, wanted[i]));
  }, h.WAIT.element);
  if (!ok) throw h.failure(page, `The column "${column}" reads "${got.join(', ')}", not "${wanted.join(', ')}".`, { hint: 'The table shows its rows in the order of the records\' sort (by default the order they were made in).' });
});

/**
 * Filter the table by a field: its "Filter" button, a condition on the field (its default comparison, "contains" for a
 * text), and the value. The table loads its rows again.
 *
 * Example #1: When I filter the table by "Customer" with "Beta"
 * Example #2: When I filter the table by "Customer" with "Webship test"
 * Example #3: And we filter the table by "Customer" with "Gamma"
 * Example #4: When I filter the table by "Customer" with "Shop"
 * Example #5: When filter the table by "Customer" with "o"
 *
 * Fails with: The filter offers no field "Price"; it offers "ID", "Created at", "Created by", "Last updated at", "Last updated by", "Customer", "Status", "Total".
 * Hint: A field is named by its title in the collection.
 */
When(/^(I |we )*filter the table by "([^"]*)" with "([^"]*)"$/, async function (pronounCase, field, value) {
  const page = this.page;
  const pop = await openFilter(page);
  const add = pop.getByRole('button', { name: 'plus Add condition', exact: true });
  await add.click();
  const pick = pop.getByRole('textbox', { name: 'Select field' }).last();
  await h.until(() => pick.isVisible(), h.WAIT.element);
  await pick.click();
  const menu = page.locator('.ant-dropdown:visible, .ant-cascader-dropdown:visible, .ant-select-dropdown:visible').last();
  await h.until(() => menu.isVisible(), h.WAIT.element);
  const choice = menu.getByRole('menuitemcheckbox', { name: h.exactly(field) }).first();
  if (!(await choice.isVisible().catch(() => false))) {
    const offered = (await menu.getByRole('menuitemcheckbox').allInnerTexts().catch(() => [])).map(h.fold);
    await page.keyboard.press('Escape');
    throw h.failure(page, `The filter offers no field "${field}"; it offers ${h.quoted(offered)}.`, { hint: 'A field is named by its title in the collection.' });
  }
  await choice.click();
  const input = pop.getByRole('textbox', { name: 'Enter value' }).last();
  await h.until(() => input.isVisible(), h.WAIT.element);
  await input.fill(value);
  await h.clickAndAwait(page, pop.getByRole('button', { name: 'Submit', exact: true }), 'list');
  await h.tableReady(page);
});

/** Open the table's filter (its popover), and return it. */
async function openFilter(page) {
  const pop = page.locator('.ant-popover:visible').filter({ has: page.getByRole('button', { name: 'plus Add condition', exact: true }) }).last();
  if (!(await pop.isVisible().catch(() => false))) {
    const btn = page.locator('main').first().getByRole('button', { name: /filter/i }).first();
    if (!(await h.until(() => btn.isVisible(), h.WAIT.element))) throw h.failure(page, 'The table has no "Filter" button.', { hint: 'The button is the table block\'s "Filter" action; the UI editor adds it.' });
    await btn.click();
  }
  if (!(await h.until(() => pop.isVisible(), h.WAIT.element))) throw h.failure(page, 'The table\'s filter did not open.', { hint: 'Press the table\'s "Filter" button in a browser.' });
  return pop;
}

/**
 * Remove the table's filter (its "Reset"): the table shows every record again.
 *
 * Example #1: When I reset the filter of the table
 * Example #2: And I reset the filter of the table
 * Example #3: When we reset the filter of the table
 * Example #4: Then I reset the filter of the table
 * Example #5: When reset the filter of the table
 *
 */
When(/^(I |we )*reset the filter of the table$/, async function (pronounCase) {
  const page = this.page;
  const pop = await openFilter(page);
  await h.clickAndAwait(page, pop.getByRole('button', { name: 'Reset', exact: true }), 'list');
  await page.keyboard.press('Escape');
  await h.tableReady(page);
});

/**
 * Press a button of the table (its block's actions: "Add new", "Refresh", "Filter", "Delete"), or of the open popup.
 *
 * Example #1: When I press the button "Add new"
 * Example #2: When I press the button "Refresh"
 * Example #3: And I press the button "Submit"
 * Example #4: When we press the button "Add new"
 * Example #5: When press the button "Refresh"
 *
 * Fails with: The page has no button "Export"; it has "Filter", "Refresh", "Add new", "Delete".
 * Hint: A role sees the buttons of the actions it may take; the UI editor adds a block's buttons.
 */
When(/^(I |we )*press the button "([^"]*)"$/, async function (pronounCase, text) {
  const page = this.page;
  const btn = await h.button(page, text);
  if (!(await h.until(() => btn.isVisible(), h.WAIT.element))) {
    throw h.failure(page, `The page has no button "${text}"; it has ${h.quoted(await buttons(page))}.`, { hint: 'A role sees the buttons of the actions it may take; the UI editor adds a block\'s buttons.' });
  }
  this.amNotesAt = (await h.notes(page)).length;
  const drawers = await page.locator('.ant-drawer-open').count();
  await btn.click();
  // A button that opens a popup: wait for it to draw.
  await h.until(async () => (await page.locator('.ant-drawer-open').count()) !== drawers || !(await btn.isVisible().catch(() => false)), 3000);
  await h.settle(page);
  if (await h.openDrawer(page)) await drawerReady(page);
});

/** The texts of the buttons of the open popup, or of the page's main area. */
async function buttons(page) {
  const where = await h.scope(page);
  return (await where.locator('button').allInnerTexts().catch(() => [])).map(h.fold).filter((t) => t && t.length < 40).filter((t, i, a) => a.indexOf(t) === i);
}

/** Wait until the open popup has drawn its block (a form, details, or a table). */
async function drawerReady(page) {
  const ok = await h.until(async () => {
    const d = await h.openDrawer(page);
    if (!d) return false;
    if (await d.locator('.ant-spin-spinning').first().isVisible().catch(() => false)) return false;
    return (await d.locator('.ant-formily-item, .ant-form-item, .ant-table, .ant-empty').count()) > 0;
  }, h.WAIT.page);
  if (!ok) throw h.failure(page, 'The popup did not draw its block.', { hint: 'Open it in a browser; the UI editor sets what a popup holds.' });
}

/**
 * The page (or the open popup) shows a button, or does not: the buttons a role sees are the actions it may take.
 *
 * Example #1: Then I should see the button "Add new"
 * Example #2: Then I should not see the button "Add new"
 * Example #3: And I should not see the button "Delete"
 * Example #4: Then we should see the button "Refresh"
 * Example #5: And I should see the button "Filter"
 *
 * Fails with: The page shows the button "Add new".
 * Hint: A role sees the buttons of the actions it may take (Users & Permissions, a role's "Data sources").
 */
Then(/^(I |we )*should( not)* see the button "([^"]*)"$/, async function (pronounCase, not, text) {
  const page = this.page;
  await h.tableReady(page).catch(() => {});
  const ok = await h.until(async () => {
    const v = await (await h.button(page, text)).isVisible().catch(() => false);
    return not ? !v : v;
  }, not ? 3000 : h.WAIT.element);
  if (!ok) throw h.failure(page, not ? `The page shows the button "${text}".` : `The page has no button "${text}"; it has ${h.quoted(await buttons(page))}.`, { hint: 'A role sees the buttons of the actions it may take (Users & Permissions, a role\'s "Data sources").' });
});

/**
 * Press an action of a row of the table ("View", "Edit", "Delete"), the row found by a cell's text.
 *
 * Example #1: When I press "View" on the row with "Beta Foods"
 * Example #2: When I press "Edit" on the row with "Webship test order"
 * Example #3: And I press "Delete" on the row with "Webship test order"
 * Example #4: When we press "View" on the row with "Gamma Tools"
 * Example #5: When press "Edit" on the row with "Webship test order"
 *
 * Fails with: The row with "Beta Foods" has no action "Duplicate"; it has "View", "Edit", "Delete".
 * Hint: A role sees the row actions it may take; the UI editor adds them to the table's "Actions" column.
 */
When(/^(I |we )*press "([^"]*)" on the row with "([^"]*)"$/, async function (pronounCase, action, key) {
  const page = this.page;
  await h.tableReady(page);
  const row = h.rowWith(page, key);
  if (!(await h.until(() => row.isVisible(), h.WAIT.element))) throw h.failure(page, `The table shows no row with "${key}".`, { hint: 'A cell\'s text is matched whole.' });
  const btn = row.getByRole('button', { name: action, exact: true }).first();
  if (!(await btn.isVisible().catch(() => false))) {
    const has = (await row.getByRole('button').allInnerTexts()).map(h.fold).filter((t) => t && !/^\d+$/.test(t));
    throw h.failure(page, `The row with "${key}" has no action "${action}"; it has ${h.quoted(has)}.`, { hint: 'A role sees the row actions it may take; the UI editor adds them to the table\'s "Actions" column.' });
  }
  this.amNotesAt = (await h.notes(page)).length;
  await btn.click();
  await h.until(async () => Boolean((await h.openDrawer(page)) || (await h.openModal(page))), h.WAIT.element);
  if (await h.openDrawer(page)) await drawerReady(page);
});

/**
 * A row of the table (found by a cell's text) offers an action, or does not.
 *
 * Example #1: Then I should see "Edit" on the row with "Beta Foods"
 * Example #2: Then I should not see "Delete" on the row with "Beta Foods"
 * Example #3: And I should see "View" on the row with "Alpha Shop"
 * Example #4: Then we should not see "Edit" on the row with "Gamma Tools"
 * Example #5: And I should see "Delete" on the row with "Delta Books"
 *
 * Fails with: The row with "Beta Foods" offers "Delete".
 * Hint: A role sees the row actions it may take (Users & Permissions, a role's "Data sources").
 */
Then(/^(I |we )*should( not)* see "([^"]*)" on the row with "([^"]*)"$/, async function (pronounCase, not, action, key) {
  const page = this.page;
  await h.tableReady(page);
  const row = h.rowWith(page, key);
  if (!(await h.until(() => row.isVisible(), h.WAIT.element))) throw h.failure(page, `The table shows no row with "${key}".`, { hint: 'A cell\'s text is matched whole.' });
  const ok = await h.until(async () => {
    const v = await row.getByRole('button', { name: action, exact: true }).first().isVisible().catch(() => false);
    return not ? !v : v;
  }, not ? 2000 : h.WAIT.element);
  if (!ok) throw h.failure(page, not ? `The row with "${key}" offers "${action}".` : `The row with "${key}" does not offer "${action}".`, { hint: 'A role sees the row actions it may take (Users & Permissions, a role\'s "Data sources").' });
});

/**
 * Fill in a field of the open form (a popup's form, or a form of the page), by its label. A text field takes the text,
 * a number field the number.
 *
 * Example #1: When I fill in the form field "Customer" with "Webship test order"
 * Example #2: When I fill in the form field "Total" with "99"
 * Example #3: And I fill in the form field "Customer" with "Webship test order edited"
 * Example #4: When we fill in the form field "Customer" with ""
 * Example #5: When fill in the form field "Total" with "120"
 *
 * Fails with: The form has no field "Price"; it has "Customer", "Status", "Total".
 * Hint: A field is named by the label the form shows, without its "*" or colon.
 */
When(/^(I |we )*fill in the form field "([^"]*)" with "([^"]*)"$/, async function (pronounCase, label, value) {
  const page = this.page;
  const item = await h.needField(page, label);
  const input = item.locator('input:not([type="hidden"]):not([readonly]), textarea').first();
  if (!(await input.isVisible().catch(() => false))) throw h.failure(page, `The field "${label}" takes no typed text (a select or a read-only field).`, { hint: 'Choose a select\'s option with "When I choose ... in the form field ...".' });
  await input.fill(value);
  if (value.startsWith(h.PREFIX)) this.amMade = true;
});

/**
 * Choose an option of a select of the open form, by the field's label and the option's label.
 *
 * Example #1: When I choose "Paid" in the form field "Status"
 * Example #2: When I choose "Shipped" in the form field "Status"
 * Example #3: And I choose "New" in the form field "Status"
 * Example #4: When we choose "Paid" in the form field "Status"
 * Example #5: When choose "Shipped" in the form field "Status"
 *
 * Fails with: The field "Status" has no option "Cancelled"; it has "New", "Paid", "Shipped".
 * Hint: The options of a select are the field's own (Data sources, the collection, its field).
 */
When(/^(I |we )*choose "([^"]*)" in the form field "([^"]*)"$/, async function (pronounCase, option, label) {
  const page = this.page;
  const item = await h.needField(page, label);
  const select = item.locator('.ant-select').first();
  if (!(await select.isVisible().catch(() => false))) throw h.failure(page, `The field "${label}" is not a select.`, { hint: 'Type into a text field with "When I fill in the form field ... with ...".' });
  await select.locator('.ant-select-selector').click();
  const list = page.locator('.ant-select-dropdown:visible').last();
  await h.until(() => list.isVisible(), h.WAIT.element);
  const opt = list.getByRole('option', { name: h.exactly(option) }).first();
  const optItem = list.locator('.ant-select-item-option').filter({ hasText: h.exactly(option) }).first();
  if (!(await h.until(() => optItem.isVisible(), 3000))) {
    const has = (await list.locator('.ant-select-item-option').allInnerTexts()).map(h.fold);
    await page.keyboard.press('Escape');
    throw h.failure(page, `The field "${label}" has no option "${option}"; it has ${h.quoted(has)}.`, { hint: 'The options of a select are the field\'s own (Data sources, the collection, its field).' });
  }
  await optItem.click().catch(() => opt.click());
  await h.until(async () => h.holds(await select.innerText(), option), h.WAIT.element);
});

/**
 * A field of the open form holds this value (a text or a number typed, or a select's chosen option).
 *
 * Example #1: Then the form field "Customer" should contain "Alpha Shop"
 * Example #2: Then the form field "Total" should contain "120"
 * Example #3: And the form field "Status" should contain "New"
 * Example #4: Then the form field "Customer" should contain "Webship test order"
 * Example #5: And the form field "Status" should contain "Paid"
 *
 * Fails with: The form field "Customer" contains "Alpha Shop", not "Beta Foods".
 * Hint: The edit form shows the record it opened from; check the row you pressed "Edit" on.
 */
Then(/^the form field "([^"]*)" should contain "([^"]*)"$/, async function (label, value) {
  const page = this.page;
  const item = await h.needField(page, label);
  const read = async () => {
    if (await item.locator('.ant-select').first().isVisible().catch(() => false)) return h.fold(await item.locator('.ant-select-selection-item').first().innerText().catch(() => ''));
    return h.fold(await item.locator('input:not([type="hidden"]), textarea').first().inputValue().catch(() => ''));
  };
  let got = '';
  const ok = await h.until(async () => { got = await read(); return h.same(got, value); }, h.WAIT.element);
  if (!ok) throw h.failure(page, `The form field "${label}" contains "${got}", not "${value}".`, { hint: 'The edit form shows the record it opened from; check the row you pressed "Edit" on.' });
});

/**
 * Send the open form (its "Submit" button), and wait until the site has answered: either it saved (the popup closes
 * and the table loads its rows again) or it refused (a message, or errors under the fields).
 *
 * Example #1: When I submit the form
 * Example #2: And I submit the form
 * Example #3: When we submit the form
 * Example #4: Then I submit the form
 * Example #5: When submit the form
 *
 * Fails with: The form has no "Submit" button.
 * Hint: The UI editor adds a form's "Submit" action; a form that shows its data only has none.
 */
When(/^(I |we )*submit the form$/, async function (pronounCase) {
  const page = this.page;
  const where = await h.scope(page);
  const btn = where.getByRole('button', { name: /^\s*Submit\s*$/ }).last();
  if (!(await btn.isVisible().catch(() => false))) throw h.failure(page, 'The form has no "Submit" button.', { hint: 'The UI editor adds a form\'s "Submit" action; a form that shows its data only has none.' });
  this.amNotesAt = (await h.notes(page)).length;
  const [response] = await Promise.all([
    page.waitForResponse((r) => r.request().method() === 'POST' && /:(create|update)(\?|$)/.test(r.url()), { timeout: 4000 }).catch(() => null),
    btn.click(),
  ]);
  if (response) {
    await h.until(async () => (await h.notes(page)).length > this.amNotesAt, h.WAIT.element);
    if (response.status() < 400) await h.until(async () => !(await h.openDrawer(page)), h.WAIT.element);
  } else {
    await h.until(async () => (await h.fieldErrors(page)).length > 0 || (await h.notes(page)).length > this.amNotesAt, h.WAIT.element);
  }
  await h.settle(page);
});

/**
 * A field of the open form shows this error under it.
 *
 * Example #1: Then the form field "Customer" should show the error "The field value is required"
 * Example #2: And the form field "Customer" should show the error "required"
 * Example #3: Then the form field "Customer" should show the error "The field value is required"
 * Example #4: And the form field "Customer" should show the error "is required"
 * Example #5: Then the form field "Customer" should show the error "The field value is required"
 *
 * Fails with: The form field "Total" shows no error.
 * Hint: A field shows its error after the form is sent; the UI editor marks a field "Required".
 */
Then(/^the form field "([^"]*)" should show the error "([^"]*)"$/, async function (label, expected) {
  const page = this.page;
  const item = await h.needField(page, label);
  let said = [];
  const ok = await h.until(async () => { said = await h.fieldErrors(page, item); return said.some((s) => h.holds(s, expected)); }, h.WAIT.element);
  if (!ok) throw h.failure(page, said.length ? `The form field "${label}" shows the error "${said.join(' / ')}", not "${expected}".` : `The form field "${label}" shows no error.`, { hint: 'A field shows its error after the form is sent; the UI editor marks a field "Required".' });
});

/**
 * The site showed a message (a toast) since the step before the last action, or did not; optionally of a kind
 * (success, error, warning, info). A message shows for a few seconds only: the page notes each one as it shows.
 *
 * Example #1: Then I should see the message "Saved successfully"
 * Example #2: Then I should see the success message "Record deleted successfully"
 * Example #3: And I should see the error message "Save failed"
 * Example #4: Then I should not see the message "Saved successfully"
 * Example #5: And we should see the message "Saved successfully"
 *
 * Fails with: The site showed no message "Saved successfully"; it showed "Save failed".
 * Hint: A message shows after an action of a form, a popup or a table; it is matched by a part of its text.
 */
Then(/^(I |we )*should( not)* see the (success |error |warning |info )?message "([^"]*)"$/, async function (pronounCase, not, kind, text) {
  const page = this.page;
  const k = (kind || '').trim();
  const match = (n) => h.holds(n.text, text) && (!k || n.kind === k);
  let all = [];
  const ok = await h.until(async () => {
    all = await h.notes(page);
    const has = all.some(match);
    return not ? !has : has;
  }, not ? 2000 : h.WAIT.element);
  if (!ok) {
    const shown = all.map((n) => n.text);
    throw h.failure(page, not ? `The site showed the message "${text}".` : `The site showed no ${k ? `${k} ` : ''}message "${text}"; it showed ${h.quoted(shown)}.`, { hint: 'A message shows after an action of a form, a popup or a table; it is matched by a part of its text.' });
  }
});

/**
 * A popup of the page is open, and shows this text (a record's details read "Customer : Beta Foods Status : Paid ...").
 *
 * Example #1: Then the popup should show "Beta Foods"
 * Example #2: Then the popup should show "Customer : Beta Foods"
 * Example #3: And the popup should show "Status : Paid"
 * Example #4: Then the popup should show "Total : 80"
 * Example #5: And the popup should show "Details"
 *
 * Fails with: The popup does not show "Shipped"; it reads "Details Customer : Beta Foods Status : Paid Total : 80".
 * Hint: A popup opens from a row's action or a button; a record's details show each field as "Label : value".
 */
Then(/^the popup should show "([^"]*)"$/, async function (text) {
  const page = this.page;
  if (!(await h.until(() => h.openDrawer(page), h.WAIT.element))) throw h.failure(page, 'No popup is open.', { hint: 'A popup opens from a row\'s action ("When I press "View" on the row with ...") or a button.' });
  let said = '';
  const ok = await h.until(async () => {
    const d = await h.openDrawer(page);
    said = d ? h.fold(await d.innerText().catch(() => '')) : '';
    return h.holds(said, text) || h.holds(said.replace(/\s*:\s*/g, ' : '), text);
  }, h.WAIT.element);
  if (!ok) throw h.failure(page, `The popup does not show "${text}"; it reads "${said.slice(0, 200)}".`, { hint: 'A popup opens from a row\'s action or a button; a record\'s details show each field as "Label : value".' });
});

/**
 * No popup is open (or one is): after a form was saved, or after the popup was closed.
 *
 * Example #1: Then the popup should be closed
 * Example #2: Then the popup should be open
 * Example #3: And the popup should be closed
 * Example #4: Then the popup should be open
 * Example #5: And the popup should be closed
 *
 * Fails with: A popup is still open: "Add new".
 * Hint: A form closes its popup when the site saved it; a refused form stays open with its errors.
 */
Then(/^the popup should be (closed|open)$/, async function (state) {
  const page = this.page;
  const ok = await h.until(async () => {
    const open = Boolean(await h.openDrawer(page));
    return state === 'open' ? open : !open;
  }, h.WAIT.element);
  if (!ok) {
    const d = await h.openDrawer(page);
    const title = d ? h.fold(await d.locator('[role="tab"][aria-selected="true"], .ant-drawer-title').first().innerText().catch(() => '')) : '';
    throw h.failure(page, state === 'open' ? 'No popup is open.' : `A popup is still open${title ? `: "${title}"` : ''}.`, { hint: 'A form closes its popup when the site saved it; a refused form stays open with its errors.' });
  }
});

/**
 * Close the open popup (as the Escape key does).
 *
 * Example #1: When I close the popup
 * Example #2: And I close the popup
 * Example #3: When we close the popup
 * Example #4: Then I close the popup
 * Example #5: When close the popup
 *
 */
When(/^(I |we )*close the popup$/, async function (pronounCase) {
  const page = this.page;
  if (!(await h.openDrawer(page))) return;
  await page.keyboard.press('Escape');
  await h.until(async () => !(await h.openDrawer(page)), h.WAIT.element);
  await h.settle(page);
});

/**
 * A confirmation dialog is open, with this title and (optionally) this question.
 *
 * Example #1: Then I should see the confirmation "Delete record"
 * Example #2: Then I should see the confirmation "Delete record" asking "Are you sure you want to delete it?"
 * Example #3: And I should see the confirmation "Confirm delete"
 * Example #4: Then we should see the confirmation "Delete record"
 * Example #5: And I should see the confirmation "Delete record" asking "Are you sure"
 *
 * Fails with: The confirmation reads "Delete record Are you sure you want to delete it?", not "Delete everything".
 * Hint: A deletion asks before it deletes; the dialog's title and question are the site's own.
 */
Then(/^(I |we )*should see the confirmation "([^"]*)"(?: asking "([^"]*)")?$/, async function (pronounCase, title, question) {
  const page = this.page;
  const modal = await h.until(() => h.openModal(page), h.WAIT.element);
  if (!modal) throw h.failure(page, 'No confirmation dialog is open.', { hint: 'A deletion asks before it deletes ("When I press "Delete" on the row with ...").' });
  const said = h.fold(await modal.innerText());
  if (!h.holds(said, title) || (question && !h.holds(said, question))) {
    throw h.failure(page, `The confirmation reads "${said}", not "${question ? `${title} ${question}` : title}".`, { hint: 'A deletion asks before it deletes; the dialog\'s title and question are the site\'s own.' });
  }
});

/**
 * Answer the open confirmation dialog: "Confirm" (the action goes ahead) or "Cancel".
 *
 * Example #1: When I confirm
 * Example #2: When I cancel the confirmation
 * Example #3: And I confirm
 * Example #4: When we cancel the confirmation
 * Example #5: And we confirm
 *
 * Fails with: No confirmation dialog is open.
 * Hint: A deletion asks before it deletes ("When I press "Delete" on the row with ...").
 */
When(/^(I |we )*(confirm|cancel the confirmation)$/, async function (pronounCase, answer) {
  const page = this.page;
  const modal = await h.until(() => h.openModal(page), h.WAIT.element);
  if (!modal) throw h.failure(page, 'No confirmation dialog is open.', { hint: 'A deletion asks before it deletes ("When I press "Delete" on the row with ...").' });
  const label = answer === 'confirm' ? /^\s*(Confirm|OK)\s*$/i : /^\s*Cancel\s*$/;
  this.amNotesAt = (await h.notes(page)).length;
  const btn = h.modalButton(modal, label);
  if (answer === 'confirm') {
    await Promise.all([
      page.waitForResponse((r) => r.request().method() === 'POST' && r.url().includes('/api/'), { timeout: h.WAIT.request }).catch(() => null),
      btn.click(),
    ]);
    await h.until(async () => (await h.notes(page)).length > this.amNotesAt, 3000);
  } else {
    await btn.click();
  }
  await h.until(async () => !(await h.openModal(page)), h.WAIT.element);
  await h.settle(page);
});
