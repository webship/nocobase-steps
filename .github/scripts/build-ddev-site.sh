#!/usr/bin/env bash
# Builds the site the suite runs against, in a DDEV project: the app builder's Community Edition from its official
# image (its server and its admin, with the web server of the image), and PostgreSQL from its official image, as two
# services of the project, behind the project's web server:
#
#   - https://<project>.ddev.site/              the site: sign in, the pages of the app, the data sources, the users
#   - https://<project>.ddev.site/admin/...      the app's pages, and the settings of the plugins
#
# The site keeps its files and its database in volumes of the project (removed with the project). The site's service
# is capped at SITE_MEMORY (it uses about 600 MB), its database at 512 MB.
#
# Settings (environment variables, all optional):
#   PROJECT_NAME      the DDEV project name                                          (default nocobasesteps)
#   SITE_DIR          the project folder                                             (default a new temporary folder)
#   NOCOBASE_VERSION  the release of the official image, a tag such as 2.2.62         (default 2.2.62)
#   ACCOUNT_PASSWORD  the password of the accounts below                            (default dD.123123ddd)
#   SITE_MEMORY       the memory cap of the site's container                        (default 1536m)
#   ACCOUNTS_ONLY     1: build nothing, put the accounts and the test data of the site in SITE_DIR back
#   COUNTS_ONLY       1: build nothing, print what the site of SITE_DIR holds (users, roles, collections, records, pages)
#   TIDY_ONLY         1: build nothing, remove what a stopped run of the suite may leave (records, collections, pages
#                     and menu items named "Webship test ...")
#   START_LOCK        a lock file to hold (flock) around the start of the project, on a machine where other builds
#                     start projects too                                             (default none)
#
# The accounts are configuration: this script makes them, through the site's own API (the first account gets its
# password there too: no password is written into the project's files), and cucumber.js names them; the
# features never create or delete one. Each signs in with its username or its email address.
#   administrator  (administrator@example.com)  the first account of the install, role Root
#   manager        (manager@example.com)        role Admin
#   member         (member@example.com)         role Member
#
# No hosted service, no account anywhere, nothing that is not in the free Community Edition: no licence key, and no
# commercial plugin.
set -euo pipefail

PROJECT_NAME="${PROJECT_NAME:-nocobasesteps}"
NOCOBASE_VERSION="${NOCOBASE_VERSION:-2.2.62}"
ACCOUNT_PASSWORD="${ACCOUNT_PASSWORD:-dD.123123ddd}"
SITE_MEMORY="${SITE_MEMORY:-1536m}"
SITE_DIR="${SITE_DIR:-$(mktemp -d)}"
PACK_SITE="$(cd "$(dirname "${BASH_SOURCE[0]}")/../../site" && pwd)"
HOST="${PROJECT_NAME}.ddev.site"
APP_URL="https://${HOST}"

case "$NOCOBASE_VERSION" in [0-9]*.[0-9]*.[0-9]*) ;; *) echo "NOCOBASE_VERSION is an image tag such as 2.2.62, not ${NOCOBASE_VERSION}." >&2; exit 1 ;; esac

# The site's own API, through the project's address; the password on standard input.
site_api() {
  printf '%s\n' "$ACCOUNT_PASSWORD" | python3 "${PACK_SITE}/nocobase-site.py" "$1" "$APP_URL"
}

# The page "Orders" of the menu (a table of the collection "Orders" with its popups): when the menu has no such page, its
# menu item through the site's API (which gives the roles their access), then its blocks as the site's UI editor stored
# them, from site/orders-page.sql.
restore_page() {
  if ! site_api has-page; then
    site_api make-page
    docker exec -i "ddev-${PROJECT_NAME}-nocobase-db" psql -q -v ON_ERROR_STOP=1 -U nocobase nocobase \
      < "${PACK_SITE}/orders-page.sql" > /dev/null
    echo "Restored the page \"Orders\" of the menu."
  fi
}

# Wait until the site answers its health check and its API answers (its database ready and its plugins loaded), from
# inside the web container.
wait_for_site() {
  local attempt
  for attempt in $(seq 1 200); do
    if ddev exec "curl -fsS http://nocobase/api/__health_check" < /dev/null 2>/dev/null | grep -q 'ok' \
      && ddev exec "curl -fsS -o /dev/null http://nocobase/api/app:getInfo" < /dev/null > /dev/null 2>&1; then
      return 0
    fi
    sleep 3
  done
  echo "The site did not come up; the end of its log:" >&2
  ddev logs -s nocobase --tail 80 < /dev/null >&2 || true
  return 1
}

mkdir -p "$SITE_DIR"
cd "$SITE_DIR"

if [ "${COUNTS_ONLY:-}" = "1" ]; then
  site_api counts
  exit 0
fi

if [ "${TIDY_ONLY:-}" = "1" ]; then
  site_api tidy
  exit 0
fi

if [ "${ACCOUNTS_ONLY:-}" = "1" ]; then
  site_api accounts
  restore_page
  exit 0
fi

# A project of this name from an earlier build goes first, with its containers and volumes.
if ddev describe "$PROJECT_NAME" > /dev/null 2>&1; then
  ddev delete -Oy "$PROJECT_NAME" < /dev/null
fi
rm -rf .ddev public

# A generic project whose web server sends every request to the site's container: no database container of the
# container tool's own (the site's database is a service of the project below), Node.js 24 for a test suite run in the
# web container.
mkdir -p public
ddev config --project-type=generic --webserver-type=nginx-fpm --docroot=public --project-name="$PROJECT_NAME" \
  --omit-containers=db --nodejs-version=24 < /dev/null

# A key of the site's own, new for each build (it signs the sessions).
APP_KEY="$(head -c 32 /dev/urandom | od -An -tx1 | tr -d ' \n')"
cat > .ddev/docker-compose.nocobase.yaml <<YAMLEOF
## The app builder of this project (its Community Edition, ${NOCOBASE_VERSION}) and its database, as services. The
## project's web server sends every request to it (.ddev/nginx_full/nginx-site.conf). Its files and its database are in
## volumes of the project. Written by the build script; build again rather than editing by hand.
services:
  nocobase:
    container_name: ddev-\${DDEV_SITENAME}-nocobase
    image: nocobase/nocobase:${NOCOBASE_VERSION}
    restart: "no"
    mem_limit: ${SITE_MEMORY}
    labels:
      com.ddev.site-name: \${DDEV_SITENAME}
      com.ddev.approot: \${DDEV_APPROOT}
    depends_on:
      - nocobase-db
    environment:
      - APP_KEY=${APP_KEY}
      - APP_ENV=production
      - DB_DIALECT=postgres
      - DB_HOST=nocobase-db
      - DB_PORT=5432
      - DB_DATABASE=nocobase
      - DB_USER=nocobase
      - DB_PASSWORD=nocobase
      - DB_UNDERSCORED=false
      - TZ=UTC
      - INIT_APP_LANG=en-US
      - INIT_ROOT_USERNAME=administrator
      - INIT_ROOT_NICKNAME=administrator
      - INIT_ROOT_EMAIL=administrator@example.com
    expose:
      - "80"
    volumes:
      - nocobase-storage:/app/nocobase/storage
  nocobase-db:
    container_name: ddev-\${DDEV_SITENAME}-nocobase-db
    image: postgres:16
    restart: "no"
    mem_limit: 512m
    labels:
      com.ddev.site-name: \${DDEV_SITENAME}
      com.ddev.approot: \${DDEV_APPROOT}
    environment:
      - POSTGRES_USER=nocobase
      - POSTGRES_PASSWORD=nocobase
      - POSTGRES_DB=nocobase
    volumes:
      - nocobase-db:/var/lib/postgresql/data
volumes:
  nocobase-storage:
    name: ddev-\${DDEV_SITENAME}-nocobase-storage
  nocobase-db:
    name: ddev-\${DDEV_SITENAME}-nocobase-db
YAMLEOF

mkdir -p .ddev/nginx_full
cat > .ddev/nginx_full/nginx-site.conf <<'NGINXEOF'
# The whole site is the app builder's container (the nocobase service); the web server only passes requests on, with
# the upgrade its live connection (a websocket) needs. Written by the build script of the step pack.
map $http_upgrade $connection_upgrade {
    default upgrade;
    '' close;
}
server {
    listen 80 default_server;
    listen 443 ssl default_server;
    ssl_certificate /etc/ssl/certs/master.crt;
    ssl_certificate_key /etc/ssl/certs/master.key;
    client_max_body_size 150m;
    location / {
        proxy_pass http://nocobase:80;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection $connection_upgrade;
        proxy_set_header X-Forwarded-Host $host;
        proxy_set_header X-Forwarded-Proto $http_x_forwarded_proto;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_read_timeout 300s;
        proxy_buffering off;
    }
}
NGINXEOF

if [ -n "${START_LOCK:-}" ]; then
  flock -x "$START_LOCK" ddev start -y < /dev/null
else
  ddev start -y < /dev/null
fi
echo "Waiting for the site (${NOCOBASE_VERSION}): it installs itself in its database on the first start."
wait_for_site

echo "Making the accounts and the test data through the site's own API, and the page \"Orders\"."
site_api accounts
restore_page

if [ -n "${GITHUB_ENV:-}" ]; then
  echo "LAUNCH_URL=$APP_URL" >> "$GITHUB_ENV"
fi
VERSION="$(ddev exec "curl -fsS http://nocobase/api/app:getInfo" < /dev/null 2>/dev/null | python3 -c 'import json,sys; print(json.load(sys.stdin)["data"]["version"])' 2>/dev/null || true)"
echo "Built the app builder ${VERSION:-${NOCOBASE_VERSION}} at ${APP_URL}"
