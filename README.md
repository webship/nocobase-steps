<p align="center"><img src="https://raw.githubusercontent.com/webship/nocobase-steps/2.0.x/assets/logo.svg" alt="NocoBase logo" width="260"></p>

# nocobase-steps

[![Test](https://github.com/webship/nocobase-steps/actions/workflows/test.yml/badge.svg)](https://github.com/webship/nocobase-steps/actions/workflows/test.yml)

<!-- links:start -->
**Links:** [npm](https://www.npmjs.com/package/@webship-js/nocobase-steps) · [GitHub](https://github.com/webship/nocobase-steps) · [Issues](https://github.com/webship/nocobase-steps/issues) · [Changelog](https://github.com/webship/nocobase-steps/blob/2.0.x/CHANGELOG.md) · [Webship-js](https://webship.co/docs/webship-js/2.0.x)
<!-- links:end -->

Cucumber step definitions for testing NocoBase, the open-source low-code builder of business apps (its Community
Edition), with [webship-js](https://webship.co/docs/webship-js/2.0.x), a BDD browser automation harness built on
Playwright and Cucumber-js. The pack covers what people do on the site and in the pages they build there:

- **signing in and out**: an account of the users registry by its handle, the sign-in form and its refusals, who the
  session is, signing out, the sign-up form's refusals, the roles an account may switch between, the change of
  password's refusals, and the account's profile;
- **a page's records**: the menu of pages, a page's table (its rows, its columns, its count, its filter, its buttons),
  a record's popups (the form that adds one, the form that edits it, its details), a select's options, a required
  field's error, the confirmation of a deletion, and the messages the site shows;
- **what a role may do**: the buttons and the row actions a role sees, the settings menu and the settings an account
  may open, the UI editor;
- **the settings**: the collections of the data source and their fields (creating and deleting one), the users and
  their roles, the roles and their users, the plugins, and pages added to and deleted from the menu.

The site is a single-page application. It keeps the session as a token in the browser's local storage, opens records
in popups with an address of their own, and tells what an action did in a message that shows for a few seconds (the
pack notes each one as it shows). Every step waits for the page's load, for the requests it sends to come back, and for
what it looks for. No step waits on the clock.

What a scenario makes is removed at its end, even when it fails, through the site's own API by the manager account: the
records, the collections and the menu pages whose name starts with "Webship test".

No step phrase names the platform: a scenario reads `When I press "Edit" on the row with "Beta Foods"` and
`Then I should see the success message "Saved successfully"`.

The pack tests the free Community Edition only: no licence key, no commercial plugin, no hosted service and no account
of the vendor. NocoBase's Community Edition is under the Apache-2.0 licence with the supplementary terms of its own
licence agreement; the pack only runs it, and none of its code is in this repository.

CI builds a real site with [DDEV](https://ddev.com) on the runner (the official images `nocobase/nocobase` 2.2.62 and
`postgres:16`, the accounts, the collection and the test page of the suite), runs the whole suite against it twice on
every push and pull request, checks after each run that the site holds what it held before, then runs the assertions
that must fail. See [The test site](#the-test-site) and [`.github/workflows/test.yml`](.github/workflows/test.yml).

## Logging in first

Most scenarios start by logging in, so these are the steps to know first:

| Step | What it does |
| --- | --- |
| `Given I am a logged in user with the "manager" user` | Logs in as an account of the users registry, by its handle. The first time in a run through the form, then its session is put back |
| `When I log in with the "manager" user` | Fills and sends the sign-in form, and asserts nothing: for scenarios about the sign-in itself |
| `When I log in as "member@example.com" with the password "…"` | The sign-in form with a username or an email address and a password as typed |
| `Given I am not logged in` | The browser forgets its session: a visitor |
| `Then I should be logged in as "manager"` / `Then I should not be logged in` | The site's own API knows the session as that account, or none |
| `When I sign out` | The account's menu and its "Sign out" |
| `Then the login should be refused with "…"` / `Then the sign-up should be refused with "…"` | The form refused what it was sent |
| `Then I should see the sign-in form` / `should not see` | The sign-in form |

```gherkin
Scenario: A manager signs in and out
  Given I am not logged in
  When I log in with the "manager" user
  Then I should be logged in as "manager"
  When I sign out
  Then I should not be logged in
```

## From nothing to a green run

What the machine needs: Docker, [DDEV](https://ddev.com), git, python3, and Node.js 24 or later with npm. The site runs
in two containers of the project: the site (capped at 1.5 GB, it uses about 600 MB) and its database (capped at
512 MB). The site's image is about 0.9 GB on disk, PostgreSQL's about 0.5 GB.

**1. The site.** Either way makes the same site: the Community Edition 2.2.62, the accounts `administrator`, `manager`
and `member` (each also `@example.com`), the collection "Orders" with five records, and the page "Orders" of the menu
(see [The test site](#the-test-site)).

The pack's own build script (the one CI runs) makes it in a DDEV project; its accounts have the password `dD.123123ddd`:

```bash
git clone https://github.com/webship/nocobase-steps.git
SITE_DIR="$PWD/nocobase-site" nocobase-steps/.github/scripts/build-ddev-site.sh
```

The site answers at `https://nocobasesteps.ddev.site`.

In the [Webship Workspace](https://github.com/webship/workspace) (container-based, DDEV by default), its plugin for
this platform builds the same site in a sites folder and wires this pack into the testing setup of the site. Its
accounts are the same three, with the workspace's shared password. A new workspace has the `dev/` sites folder:

```bash
bash core/scripts/plugins.sh --require @webship.co/workspace-nocobase --with-needs
bash core/scripts/plugins.sh --activate nocobase --with-needs
bash core/scripts/plugins.sh --install nocobase
bash dev/cmd-nocobase-project.sh nocobasesite --install --add-users
bash dev/cmd-tools-testing.sh nocobasesite --run
```

That site answers at `https://nocobasesite.ddev.site`.

**2. A test project.**

```bash
mkdir site-tests && cd site-tests
npm init -y
npm install --save-dev webship-js @webship-js/nocobase-steps
npx init-webship-js
```

**3. `cucumber.js`.** Add the pack's step definitions after webship-js's own, and give the world its parameters:

```javascript
requireModule: ['tsx/cjs'],
require: [
  'node_modules/webship-js/tests/step-definitions/**/*.js',
  'node_modules/@webship-js/nocobase-steps/tests/step-definitions/**/*.js',
],
tags: process.env.CUCUMBER_TAGS || 'not @wip and not @must-fail',
worldParameters: {
  // Browser messages that are not the app's fault (see "What the site does that a suite meets").
  javascript: { mode: 'warn', levels: ['error'], ignore: 'status of 40[01]|Request failed with status code 40[01]|Form submission error|^Array\\(\\d+\\)$' },
  launchUrl: process.env.LAUNCH_URL || 'https://nocobasesteps.ddev.site',
  // The account that removes what a scenario made, through the site's API: one with the Root or the Admin role.
  manager: 'administrator',
  users: {
    administrator: { username: 'administrator', email: 'administrator@example.com', password: process.env.CMS_ADMINISTRATOR_PASSWORD || 'dD.123123ddd' },
    manager: { username: 'manager', email: 'manager@example.com', password: process.env.CMS_MANAGER_PASSWORD || 'dD.123123ddd' },
    member: { username: 'member', email: 'member@example.com', password: process.env.CMS_MEMBER_PASSWORD || 'dD.123123ddd' },
  },
  // … webship-js's own parameters (minWaitTime, screenshot …)
},
```

This repository's own [`cucumber.js`](cucumber.js) is a whole example.

**4. A feature.** Copy one of the pack's features (they ship in
`node_modules/@webship-js/nocobase-steps/tests/features/`) into `tests/features/`, or write one:

```gherkin
Feature: The orders
  Scenario: A manager reads an order's details
    Given I am a logged in user with the "manager" user
    When I go to the page "Orders"
    And I press "View" on the row with "Beta Foods"
    Then the popup should show "Status : Paid"
```

**5. Run.** Set `LAUNCH_URL` to the site's address (the default is the build script's), and run:

```bash
LAUNCH_URL=https://nocobasesteps.ddev.site npx cucumber-js
LAUNCH_URL=https://nocobasesite.ddev.site npx cucumber-js      # the Workspace's site
npx cucumber-js tests/features/records.feature                 # one feature
CUCUMBER_TAGS=@settings npx cucumber-js                        # one tag
```

## Install

```bash
npm install --save-dev webship-js @webship-js/nocobase-steps
```

Then add its steps to `cucumber.js`, after those of webship-js, as in [From nothing to a green run](#from-nothing-to-a-green-run).

In the [Webship Workspace](https://webship.co/docs/webship-workspace/1.0.x) (container-based, DDEV by default), the [`@webship.co/workspace-nocobase`](https://github.com/webship/workspace-nocobase) plugin builds a site and wires this pack into its tests: see [its Install section](https://github.com/webship/workspace-nocobase#install).

## Steps

Each step's JSDoc in [`tests/step-definitions/`](tests/step-definitions) gives five ways to write it and what it says
when it fails.

### Signing in, roles and the account

| Step | What it does |
| --- | --- |
| `When I go to the sign-up form` / `When I sign up as "member" with the password "…" confirmed as "…"` | The sign-up form, sent only when the site must refuse it (a taken username, a confirmation that differs, an empty field) |
| `Then I should be able to switch to the roles "Root, Admin, Member"` / `Then I should not be able to switch roles` | The account menu's "Switch role" |
| `When I switch to the role "Member"` / `Then my current role should be "Member"` | The session's role |
| `When I change my password from "wrong" to "…" confirmed as "…"` / `Then the password change should be refused with "…"` | The "Change password" form, sent only when the site must refuse it |
| `Then my profile should show "manager@example.com" as the "Email"` | The account's "Edit profile" form, read and closed |

### A page's records

| Step | What it does |
| --- | --- |
| `When I go to the page "Orders"` / `Then I should be on the page "Orders"` | A page of the menu, by its title |
| `Then the menu should have the page "Orders"` / `should not have` | The menu of the top bar |
| `Then the table should show 5 rows` / `Then the table should count 5 records` | The table's rows, and its pager's "Total 5 items" |
| `Then the table should show a row with "Beta Foods"` / `should not show` | A row by a cell's text |
| `Then the row with "Beta Foods" should show "Paid" in the column "Status"` | A cell, by the row and the column's title |
| `Then the column "Total" should read "120, 80, 300, 45, 150"` | A column from top to bottom |
| `When I filter the table by "Customer" with "Beta"` / `When I reset the filter of the table` | The table's "Filter" |
| `When I press the button "Add new"` / `Then I should see the button "Add new"` / `should not see` | A button of the table or of the open popup |
| `When I press "Edit" on the row with "Beta Foods"` / `Then I should see "Edit" on the row with "…"` / `should not see` | A row's actions |
| `When I fill in the form field "Customer" with "…"` / `When I choose "Paid" in the form field "Status"` | A field of the open form, by its label |
| `Then the form field "Customer" should contain "…"` / `Then the form field "Customer" should show the error "…"` | A field's value and its error |
| `When I submit the form` | "Submit", and the site's answer |
| `Then I should see the success message "Saved successfully"` / `should not see the message "…"` | A message shown since the page loaded; `success`, `error`, `warning`, `info` or none |
| `Then the popup should show "Status : Paid"` / `Then the popup should be open` / `closed` / `When I close the popup` | A record's popup |
| `Then I should see the confirmation "Delete record" asking "…"` / `When I confirm` / `When I cancel the confirmation` | The confirmation of a deletion |

### The settings

| Step | What it does |
| --- | --- |
| `Then I should see the settings menu` / `should not see` / `Then the settings menu should offer "Plugin manager"` | The gear of the top bar |
| `When I open the settings "Users & Permissions"` / `Then I should not be able to open the settings "plugin-manager"` | A setting, from the menu or by its address |
| `When I go to the collections` / `Then the collections should include "Orders"` / `should not include` | The collections of the data source |
| `When I create the collection "Webship test things" named "webship_test_things"` / `When I delete the collection "…"` | A collection; removed at the end |
| `Then the collection "Orders" should have the field "Customer"` / `should not have` | A collection's fields |
| `When I go to the users` / `Then the user "manager" should have the roles "Admin"` | The users and their roles |
| `Then the roles should include "Admin"` / `Then the role "Admin" should list the user "manager"` / `should not list` | The roles and their users |
| `When I search the plugins for "Access control"` / `Then the plugin "Access control" should be enabled` / `should not be` | The plugin manager |
| `When I turn the UI editor on` / `off` / `Then I should be able to use the UI editor` / `should not be able to` | The UI editor |
| `When I add the page "Webship test page" to the menu` / `When I delete the page "…" from the menu` | A page of the menu; removed at the end |

## Rules of a suite

- **Accounts are configuration.** The build makes them; a scenario never creates or deletes one. The sign-up form and
  the change of password are tested through their refusals only: the steps refuse to send a form that would make an
  account or change a password.
- **What a scenario makes, it removes**, at its end and even when it fails: name its records, collections and pages
  "Webship test ...".
- **The manager has the Root or the Admin role**: the clean-up uses the site's API with its account, never a step.
- **The test data is read, never changed**: a scenario that edits or deletes a record adds one of its own first.

## What the site does that a suite meets

- Right after the sign-in page loads, the form may not answer its button yet: the steps press it again until the site
  has the request.
- The session is a token in the browser's local storage, not a cookie.
- The Member role views only its own records by default; the build lets it view every record of the data source, and
  add, edit and delete none.
- A page's blocks, popups and forms are made in the UI editor and stored by the site; the build restores those of the
  page "Orders" after the site's own API has made its menu item (which gives the roles their access).
- The list of roles of "Switch role" opens under the account's menu, whose lower entries ("Clear cache", "Restart
  application") cover it: the step chooses the role on its item itself, never with a pointer there.
- A required field that is empty shows "The field value is required" under it and the message "Save failed".
- A refused form logs errors in the browser that are not the app's fault, which `cucumber.js` leaves out: a visitor's
  page asks who is signed in and gets 401, a refused sign-in or password change answers 401 or 400, and a form refused
  in the browser logs "Form submission error" and its errors.
- The sign-up form accepts any username, even one with spaces: a suite that completed it would make an account. The
  step refuses to send such a form.

## Users and roles

The accounts this suite signs in as, each with a real role of NocoBase (the build makes them with the site's own API).

| User | Role in NocoBase | What they can do |
| --- | --- | --- |
| `administrator` | Root (with Admin and Member) | Everything; switches between its roles |
| `manager` | Admin | Configures the interface, the data and the plugins; adds, edits and deletes records |
| `member` | Member | Views the records; no settings, no UI editor |

Roles as NocoBase documents them: https://docs.nocobase.com/handbook/acl

## Test users

| Handle | Role | Used for |
| --- | --- | --- |
| `administrator` | the first account of the install (Root, with Admin and Member) | switching roles, the users and the roles, the plugins, and the clean-up through the site's API |
| `manager` | Admin | the records, the collections, the UI editor |
| `member` | Member (views every record, changes none) | what a role without rights may not do |

## The test site

[`.github/scripts/build-ddev-site.sh`](.github/scripts/build-ddev-site.sh) makes it in a DDEV project (`generic`, no
database container of DDEV's own):

1. the official image `nocobase/nocobase` 2.2.62 as a service of the project, capped at 1.5 GB, with its files in a
   volume of the project, and `postgres:16` as its database, capped at 512 MB; the site installs itself on its first
   start, with the first account `administrator`;
2. the project's web server passes every request on to it (`.ddev/nginx_full/nginx-site.conf`), with the upgrade its
   live connection needs;
3. through the site's own API, by the site script ([`site/nocobase-site.py`](site/nocobase-site.py)): the accounts
   `manager` and `member` with their roles, the Member role's view of every record, and the collection "Orders" with
   its fields and five records;
4. the page "Orders" of the menu: its menu item through the site's API, then its blocks from
   [`site/orders-page.sql`](site/orders-page.sql), as the site's UI editor stored them.

The test page "Orders" is the pack's own: a table of the collection "Orders" (the columns Customer, Status and Total),
the buttons "Filter", "Refresh", "Add new" and "Delete", and the row actions "View", "Edit" and "Delete" with their
popups (a form with the field "Customer" required, a form of the record, and its details).

The site script reads the password on stdin, never on a command line. `COUNTS_ONLY=1` prints what the site holds
(users with their roles, roles, collections with their fields, records, pages); `ACCOUNTS_ONLY=1` puts the accounts,
the collection, its records and the page back; `TIDY_ONLY=1` removes what a stopped run may leave.

## Learned from the platform's own tests

The platform's own Playwright suite (the `__e2e__` folders and `packages/core/test/src/e2e` of the nocobase/nocobase
repository) gave these flows and their signals: the session kept in the browser's local storage with the authenticator
and the role beside it, a page's menu item made through the site's API, the settings menus of a block, a field and a
menu item, and the stable names the site gives its form items and buttons. The pack's code is its own.

## The assertions that must fail

[`tests/must-fail/assertions.feature`](tests/must-fail/assertions.feature) asserts what the site is not (an account
the session is not, a role the account does not have, a page the menu does not have, a row the table does not show, a
value a cell does not hold, a button a member does not see …). `npm run test:must-fail` runs them and checks that each
one fails with its message and a hint, so a step that would pass anywhere is caught.

## Logo

The logo is NocoBase's own wordmark as its repository ships it (`packages/plugins/@nocobase/plugin-system-settings/src/server/logo.png`
of the 2.2.62 release), unmodified, shown on a dark backdrop because it is white; Simple Icons 16.37.0 has no NocoBase
icon. NocoBase and its logo are trademarks of their owner; the logo is shown only to name the software the pack tests,
and is not covered by the pack's licence.

## Sponsor

Webship-js, its step packs, Webship Workspace and its plugins are free and open source. If they help your team, please [sponsor Webship](https://webship.co/sponsor). Sponsorship keeps them working with every new release of the platforms they test.

## License

MIT, see [LICENSE](LICENSE).
