#!/usr/bin/env python3
"""The test site of the pack, through the app builder's own API (its Community Edition).

    printf '%s\\n' "$PASSWORD" | python3 nocobase-site.py <command> <site address>

Commands:
  accounts  the accounts (administrator, manager, member) with their roles, the collection "Orders" with its fields
            and its five records, and the page "Orders" of the menu (put back as they were when they changed)
  cancel    delete the accounts manager and member (the first account stays)
  counts    print what the site holds: users with their roles, roles, collections with their fields, records, pages
  has-page  exit 0 when the menu has the page "Orders" (the build restores it from orders-page.sql otherwise)
  make-page the menu item of the page "Orders" (its blocks are restored from orders-page.sql afterwards)
  tidy      remove what a stopped run of the suite may leave: records, collections, pages and menu items whose name
            starts with "Webship test"

The password is read on standard input, never on a command line. The first account (administrator, role Root) is
made by the install itself (INIT_ROOT_* of the build script, without a password); this script signs in as it, and
gives it the shared password the first time.
"""
import json
import os
import ssl
import sys
import time
import urllib.error
import urllib.request

PREFIX = 'Webship test'

# The password the official image gives the first account when the install is not given one.
IMAGE_PASSWORD = 'admin123'

# The page "Orders" and its tab, by the uids its blocks (orders-page.sql) hang from.
PAGE_UID = 'sz984l9112h'
TAB_UID = 'ipvyrwe0eey'

ACCOUNTS = [
    # username, nickname, email, roles (the first is the default)
    ('manager', 'manager', 'manager@example.com', ['admin']),
    ('member', 'member', 'member@example.com', ['member']),
]

STATUS = [
    {'value': 'new', 'label': 'New', 'color': 'blue'},
    {'value': 'paid', 'label': 'Paid', 'color': 'green'},
    {'value': 'shipped', 'label': 'Shipped', 'color': 'purple'},
]

FIELDS = [
    {'name': 'customer', 'interface': 'input', 'type': 'string',
     'uiSchema': {'type': 'string', 'x-component': 'Input', 'title': 'Customer'}},
    {'name': 'status', 'interface': 'select', 'type': 'string',
     'uiSchema': {'type': 'string', 'x-component': 'Select', 'title': 'Status', 'enum': STATUS}},
    {'name': 'total', 'interface': 'number', 'type': 'double',
     'uiSchema': {'type': 'number', 'x-component': 'InputNumber', 'title': 'Total',
                  'x-component-props': {'step': '1', 'stringMode': True}}},
]

ORDERS = [
    {'customer': 'Alpha Shop', 'status': 'new', 'total': 120},
    {'customer': 'Beta Foods', 'status': 'paid', 'total': 80},
    {'customer': 'Gamma Tools', 'status': 'shipped', 'total': 300},
    {'customer': 'Delta Books', 'status': 'paid', 'total': 45},
    {'customer': 'Epsilon Cafe', 'status': 'new', 'total': 150},
]

PRESET_FIELDS = [
    {'name': 'id', 'type': 'snowflakeId', 'autoIncrement': False, 'primaryKey': True, 'allowNull': False,
     'interface': 'snowflakeId',
     'uiSchema': {'type': 'number', 'title': '{{t("ID")}}', 'x-component': 'InputNumber',
                  'x-component-props': {'stringMode': True, 'separator': '0.00', 'step': '1'},
                  'x-validator': 'integer'}},
    {'name': 'createdAt', 'interface': 'createdAt', 'type': 'date', 'field': 'createdAt',
     'uiSchema': {'type': 'datetime', 'title': '{{t("Created at")}}', 'x-component': 'DatePicker',
                  'x-component-props': {}, 'x-read-pretty': True}},
    {'name': 'createdBy', 'interface': 'createdBy', 'type': 'belongsTo', 'target': 'users',
     'foreignKey': 'createdById',
     'uiSchema': {'type': 'object', 'title': '{{t("Created by")}}', 'x-component': 'AssociationField',
                  'x-component-props': {'fieldNames': {'value': 'id', 'label': 'nickname'}}, 'x-read-pretty': True}},
    {'name': 'updatedAt', 'interface': 'updatedAt', 'type': 'date', 'field': 'updatedAt',
     'uiSchema': {'type': 'datetime', 'title': '{{t("Last updated at")}}', 'x-component': 'DatePicker',
                  'x-component-props': {}, 'x-read-pretty': True}},
    {'name': 'updatedBy', 'interface': 'updatedBy', 'type': 'belongsTo', 'target': 'users',
     'foreignKey': 'updatedById',
     'uiSchema': {'type': 'object', 'title': '{{t("Last updated by")}}', 'x-component': 'AssociationField',
                  'x-component-props': {'fieldNames': {'value': 'id', 'label': 'nickname'}}, 'x-read-pretty': True}},
]

# The local DDEV certificate is trusted by the browser, not always by Python: the site is local.
CTX = ssl.create_default_context()
CTX.check_hostname = False
CTX.verify_mode = ssl.CERT_NONE


class Site:
    def __init__(self, base, password):
        self.base = base.rstrip('/')
        self.password = password
        self.token = None

    def call(self, method, path, body=None, role='root'):
        headers = {'Content-Type': 'application/json', 'X-Authenticator': 'basic', 'X-Locale': 'en-US'}
        if self.token:
            headers['Authorization'] = 'Bearer ' + self.token
            headers['X-Role'] = role
        data = json.dumps(body).encode() if body is not None else None
        req = urllib.request.Request(self.base + '/api/' + path, data=data, headers=headers, method=method)
        try:
            with urllib.request.urlopen(req, context=CTX, timeout=60) as r:
                raw = r.read().decode() or '{}'
        except urllib.error.HTTPError as e:
            text = e.read().decode()[:400]
            raise SystemExit(f'{method} /api/{path} answered {e.code}: {text}')
        return json.loads(raw)

    def sign_in(self):
        """Sign in as the first account. A new site has the image's default password until this script sets the
        shared one (the build never writes the shared password into the project's files)."""
        try:
            out = self.call('POST', 'auth:signIn', {'account': 'administrator', 'password': self.password})
        except SystemExit:
            out = self.call('POST', 'auth:signIn', {'account': 'administrator', 'password': IMAGE_PASSWORD})
            self.token = out['data']['token']
            self.call('POST', 'auth:changePassword', {'oldPassword': IMAGE_PASSWORD, 'newPassword': self.password,
                                                      'confirmPassword': self.password})
            print('Set the password of the first account.')
            # A token issued in the same second as the change is refused ("User password changed"): sign in again
            # until the site accepts the new session.
            for _ in range(10):
                time.sleep(1)
                out = self.call('POST', 'auth:signIn', {'account': 'administrator', 'password': self.password})
                self.token = out['data']['token']
                if self.accepted():
                    return
            raise SystemExit('The site did not accept a session of the first account after its password was set.')
        self.token = out['data']['token']

    def accepted(self):
        """Whether the site accepts the session of this client."""
        try:
            self.call('GET', 'auth:check')
            return True
        except SystemExit:
            return False

    def all(self, path):
        sep = '&' if '?' in path else '?'
        return self.call('GET', f'{path}{sep}paginate=false')['data']


def accounts(site):
    users = {u['username']: u for u in site.all('users:list?appends=roles')}
    for username, nickname, email, roles in ACCOUNTS:
        body = {'username': username, 'nickname': nickname, 'email': email, 'password': site.password,
                'roles': [{'name': r} for r in roles]}
        if username in users:
            u = users[username]
            have = sorted(r['name'] for r in u.get('roles') or [])
            if have != sorted(roles) or u.get('email') != email or u.get('nickname') != nickname:
                site.call('POST', f'users:update?filterByTk={u["id"]}', {k: v for k, v in body.items() if k != 'password'})
            # The password is put back too: a scenario may have changed it and failed before its end.
            site.call('POST', f'users:update?filterByTk={u["id"]}', {'password': site.password})
        else:
            site.call('POST', 'users:create', body)
    # The administrator's nickname, which a scenario may change.
    admin = users.get('administrator')
    if admin and admin.get('nickname') != 'administrator':
        site.call('POST', f'users:update?filterByTk={admin["id"]}', {'nickname': 'administrator'})

    names = {c['name'] for c in site.all('collections:list')}
    if 'orders' not in names:
        site.call('POST', 'collections:create', {
            'logging': True, 'name': 'orders', 'template': 'general', 'view': False, 'autoGenId': False,
            'title': 'Orders', 'fields': PRESET_FIELDS})
    have = {f['name'] for f in site.all('collections/orders/fields:list')}
    for field in FIELDS:
        if field['name'] not in have:
            site.call('POST', 'collections/orders/fields:create', field)

    rows = site.all('orders:list')
    wanted = {o['customer'] for o in ORDERS}
    for row in rows:
        if row.get('customer') not in wanted:
            site.call('POST', f'orders:destroy?filterByTk={row["id"]}')
    rows = {r['customer']: r for r in rows if r.get('customer') in wanted}
    for order in ORDERS:
        row = rows.get(order['customer'])
        if row is None:
            site.call('POST', 'orders:create', order)
        elif any(row.get(k) != v for k, v in order.items()):
            site.call('POST', f'orders:update?filterByTk={row["id"]}', order)
    # The Member role views every record of the main data source (its default is its own records only); it adds,
    # edits and deletes none.
    site.call('POST', 'dataSources/main/roles:update?filterByTk=member',
              {'roleName': 'member', 'strategy': {'actions': ['view']}, 'dataSourceKey': 'main'})
    print('Accounts: administrator (Root), manager (Admin), member (Member); collection "Orders" with 5 records.')


def counts(site):
    for u in sorted(site.all('users:list?appends=roles'), key=lambda u: u['username']):
        print('user', u['username'], u.get('nickname'), ','.join(sorted(r['name'] for r in u.get('roles') or [])))
    for r in sorted(site.all('roles:list'), key=lambda r: r['name']):
        print('role', r['name'])
    for c in sorted(site.all('collections:list'), key=lambda c: c['name']):
        fields = sorted(f['name'] for f in site.all(f'collections/{c["name"]}/fields:list'))
        print('collection', c['name'], ','.join(fields))
    for o in sorted(site.all('orders:list'), key=lambda o: o['customer'] or ''):
        print('order', o.get('customer'), o.get('status'), o.get('total'))
    for r in sorted(site.all('desktopRoutes:list'), key=lambda r: (r.get('title') or '', r.get('type') or '')):
        print('route', r.get('type'), r.get('title'))
    member = site.call('GET', 'dataSources/main/roles:get?filterByTk=member')['data'] or {}
    print('member strategy', ','.join((member.get('strategy') or {}).get('actions') or []))


def cancel(site):
    """Delete the default accounts the script made (manager, member); the first account stays."""
    names = {a[0] for a in ACCOUNTS}
    for u in site.all('users:list'):
        if u['username'] in names:
            site.call('POST', f'users:destroy?filterByTk={u["id"]}')
            print('deleted the account', u['username'])


def has_page(site):
    """Exit 0 when the menu has the page "Orders" of the test site, 1 when it has not."""
    titles = [r.get('title') for r in site.all('desktopRoutes:list') if r.get('type') == 'flowPage']
    raise SystemExit(0 if 'Orders' in titles else 1)


def make_page(site):
    """The menu item of the page "Orders" (a modern page with one hidden tab), through the site's own API, which gives
    the roles their access to it. Its blocks come from orders-page.sql, which the build restores after this."""
    site.call('POST', 'desktopRoutes:create', {
        'type': 'flowPage', 'title': 'Orders', 'schemaUid': PAGE_UID, 'menuSchemaUid': 'l58p21qxo52',
        'enableTabs': False,
        'children': [{'type': 'tabs', 'schemaUid': TAB_UID, 'tabSchemaName': 'gq212p8y3is', 'hidden': True}]})
    site.call('POST', 'uiSchemas:insert', {'type': 'void', 'x-component': 'FlowRoute', 'x-uid': PAGE_UID})
    print('Made the menu item "Orders".')


def tidy(site):
    for c in site.all('collections:list'):
        if (c.get('title') or '').startswith(PREFIX) or c['name'].startswith('webship_test'):
            site.call('POST', f'collections:destroy?filterByTk={c["name"]}')
            print('removed collection', c['name'])
    for o in site.all('orders:list'):
        if (o.get('customer') or '').startswith(PREFIX):
            site.call('POST', f'orders:destroy?filterByTk={o["id"]}')
            print('removed order', o['customer'])
    for r in site.all('desktopRoutes:list'):
        if (r.get('title') or '').startswith(PREFIX):
            site.call('POST', f'desktopRoutes:destroy?filterByTk={r["id"]}')
            print('removed menu item', r['title'])


def main():
    if len(sys.argv) != 3 or sys.argv[1] not in ('accounts', 'cancel', 'counts', 'tidy', 'has-page', 'make-page'):
        raise SystemExit(__doc__)
    password = sys.stdin.readline().rstrip('\n') or os.environ.get('ACCOUNT_PASSWORD', '')
    site = Site(sys.argv[2], password)
    site.sign_in()
    {'accounts': accounts, 'cancel': cancel, 'counts': counts, 'tidy': tidy, 'has-page': has_page, 'make-page': make_page}[sys.argv[1]](site)


if __name__ == '__main__':
    main()
