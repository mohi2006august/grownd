# The GROWND server

One Ubuntu server holds everything: the website, its MySQL database and Caddy, which looks after HTTPS. These files set it up and look after it.

| File | What it is |
|---|---|
| `setup.sh` | Turns a new server into the GROWND server. It runs once |
| `grownd` | The command for looking after the server. `sudo grownd` lists what it can do |
| `grownd.service` | The website as a service, and what it may touch |
| `server.env` | Settings that belong to this kind of server |
| `settings` | Settings that people change. On the server they are in `/etc/grownd/settings` |

## Set up the server

This uses Amazon Lightsail. Any other host with Ubuntu 24.04 and 2 GB of memory works too.

1. In the [Lightsail console](https://lightsail.aws.amazon.com/), press **Create instance**. Choose London, Linux, "OS Only", **Ubuntu 24.04** and the plan with **2 GB** of memory. Switch on **automatic snapshots**.
2. Press **Add launch script**, and paste this:

       curl -fsSL https://raw.githubusercontent.com/mohi2006august/grownd/main/deploy/setup.sh | bash

3. Create the instance. On its **Networking** tab, attach a **static IP**. In the firewall, add **HTTPS**, keep **HTTP**, and limit **SSH** to the Lightsail browser.
4. The set-up takes about ten minutes. Then open the server's terminal ("Connect using SSH") and give it its fixed address:

       sudo grownd address

5. Make the first admin. This prints a link for choosing a password:

       sudo grownd admin you@example.com "Your Name"

6. Fill in the contact details and the email service:

       sudo grownd settings

7. Ask Amazon to send an email when the server fails. On the server's **Metrics** tab, choose **Status check failures** and create an alarm: greater than **0**, **2** times in **10 minutes** (with 1 time, a normal restart can set it off), and tick **Email**. Amazon then emails a link that has to be opened once. This alarm watches the server, not the website. If the website stops, the server starts it again.

If something looks wrong, `/var/log/cloud-init-output.log` shows what the set-up did.

## Give it the real web address

1. Where the domain is managed, add an `A` record for `www` and one for the bare name, both with the server's static IP.
2. On the server:

       sudo grownd address www.example.co.uk example.co.uk

The first name is the one that visitors see. The others lead to it. Caddy gets the certificates by itself, and renews them.

## Launch day

Run `sudo grownd settings` and change `Site__HideFromSearch` to `false`.

## Look after it

- **A new version:** push it to `main`, then run `sudo grownd update`. It copies the database, builds the new version, and checks that the website and its database answer. If they don't, the old version comes back. `sudo grownd back` goes back by hand.
- **Security updates** install themselves every day: Ubuntu, MySQL, .NET and Caddy. When one needs a restart, that happens at 04:30.
- **Backups:** the database is copied every night at 02:30 and kept for seven days, on the server itself. Amazon's daily snapshots copy the whole server, for when the server itself is lost.
- **Bring a copy back:** `sudo grownd restore FILE`. Without a file name it lists the copies.
- **Is all well?** `sudo grownd status`

## Who can reach what

- Only Caddy is open to the internet. The website listens to Caddy alone, and MySQL has no network connection at all.
- There is no database password. MySQL lets in the Linux user `grownd`, which only the website uses. That user can write in one folder, `/var/lib/grownd`.
- New versions are built by another user, `grownd-build`, which can reach neither the database nor the settings.
- The key of the email service is in `/etc/grownd/settings`, which only an administrator of the server can read.
