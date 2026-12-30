#!/bin/bash
# Turns a new Ubuntu 24.04 server into the GROWND server: the website, its MySQL database, HTTPS and a backup every night.
# deploy/README.md says how to start it. Running it again is safe: it repairs what is missing and keeps the enquiries.
set -euo pipefail

repository=${GROWND_REPOSITORY:-https://github.com/mohi2006august/grownd.git}
address=${GROWND_ADDRESS:-} # blank: this server's own number, until there is a real web address
own=/usr/local/src/grownd # the server's own copy of the code
build=/var/lib/grownd-build

packages() { apt-get -q -y -o DPkg::Lock::Timeout=600 "$@"; }
# A new server may be busy with an update of its own. Fetching the list does not wait for that, so this tries again for five minutes.
fetch_list() { for _ in {1..20}; do packages update && return; sleep 15; done; return 1; }

main() {
    [ "$(id -u)" = 0 ] || { echo "Start this with sudo."; exit 1; }
    grep -q '^VERSION_ID="24.04"' /etc/os-release || { echo "This needs Ubuntu 24.04."; exit 1; }
    export DEBIAN_FRONTEND=noninteractive NEEDRESTART_SUSPEND=1
    cd /
    timedatectl set-timezone Europe/London

    # Room on the disk that works as extra memory, for when a new version is being built.
    if [ ! -e /swapfile ] && ! systemd-detect-virt --quiet --container; then
        fallocate -l 2G /swapfile
        chmod 600 /swapfile
        mkswap /swapfile
        swapon /swapfile
        echo '/swapfile none swap sw 0 0' >>/etc/fstab
    fi

    # Caddy comes from its makers, because Ubuntu 24.04 only has a version from 2022. Everything else is Ubuntu's own.
    fetch_list
    packages install --no-install-recommends ca-certificates curl
    curl -fsSL --retry 5 -o /usr/share/keyrings/caddy.asc https://dl.cloudsmith.io/public/caddy/stable/gpg.key
    echo 'deb [signed-by=/usr/share/keyrings/caddy.asc] https://dl.cloudsmith.io/public/caddy/stable/deb/debian any-version main' >/etc/apt/sources.list.d/caddy.list
    fetch_list
    packages upgrade
    packages install --no-install-recommends caddy cron dotnet-sdk-10.0 git mysql-server nano tzdata unattended-upgrades

    # Security updates install themselves, and the server restarts at night when one needs it.
    cat >/etc/apt/apt.conf.d/52grownd <<'END'
APT::Periodic::Update-Package-Lists "1";
APT::Periodic::Unattended-Upgrade "1";
Unattended-Upgrade::Origins-Pattern { "origin=cloudsmith/caddy/stable"; };
Unattended-Upgrade::Automatic-Reboot "true";
Unattended-Upgrade::Automatic-Reboot-Time "04:30";
END

    # The log of everything on this server, the website included: a new file every week, gone after about two months. The privacy page says the same.
    install -d /etc/systemd/journald.conf.d
    printf '[Journal]\nStorage=persistent\nMaxFileSec=1week\nMaxRetentionSec=60day\nSystemMaxUse=500M\n' >/etc/systemd/journald.conf.d/grownd.conf
    systemctl restart systemd-journald

    # Caddy's makers leave this off: if it ever crashes, it starts again.
    install -d /etc/systemd/system/caddy.service.d
    printf '[Service]\nRestart=always\nRestartSec=3\n' >/etc/systemd/system/caddy.service.d/grownd.conf
    systemctl daemon-reload
    systemctl restart caddy

    cat >/etc/mysql/mysql.conf.d/zz-grownd.cnf <<'END'
[mysqld]
# No network at all: only programs on this server can reach the database.
skip-networking
mysqlx = OFF
# MySQL would also keep a diary of every change, and with it the enquiries that the website has deleted. The nightly backup is enough.
skip-log-bin
# Measurements that nobody reads here. Without them MySQL needs far less memory.
performance_schema = OFF
END
    systemctl restart mysql

    # The website has no database password that could leak: MySQL lets in the Linux user "grownd" and asks nothing.
    id -u grownd &>/dev/null || useradd --system --home-dir /var/lib/grownd --shell /usr/sbin/nologin grownd
    id -u grownd-build &>/dev/null || useradd --system --create-home --home-dir "$build" --shell /usr/sbin/nologin grownd-build
    chmod 700 "$build"
    mysql <<'END'
CREATE DATABASE IF NOT EXISTS grownd;
CREATE USER IF NOT EXISTS 'grownd'@'localhost' IDENTIFIED WITH auth_socket;
GRANT ALL ON grownd.* TO 'grownd'@'localhost';
END

    # Only root can change this copy. The builder gets one of its own, so nothing that runs while the website is built can reach these scripts.
    rm -rf "$own" # so that running this again starts with the newest version
    git clone --quiet --depth 1 --branch main "$repository" "$own"
    install -d -m 700 /etc/grownd
    [ -e /etc/grownd/settings ] || install -m 600 "$own/deploy/settings" /etc/grownd/settings
    install -d -m 700 /var/backups/grownd # one copy of the database for each of the last seven nights
    echo '30 2 * * * root /usr/local/bin/grownd backup >/dev/null && find /var/backups/grownd -type f -mtime +6 -delete' >/etc/cron.d/grownd

    if [ -n "$address" ] || ! grep -q '^Site__Url=.' /etc/grownd/settings; then
        # shellcheck disable=SC2086 # several addresses may be given
        bash "$own/deploy/grownd" address $address
    fi
    GROWND_REPOSITORY=$repository bash "$own/deploy/grownd" update
    echo
    echo 'Next, make the first admin:  sudo grownd admin you@example.com "Your Name"'
}

main # last, so that nothing starts before the whole file has arrived
