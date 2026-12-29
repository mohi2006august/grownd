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

1. In the [Lightsail console](https://lightsail.aws.amazon.com/), press **Create instance**. Choose London, **Linux operating system**, **Ubuntu 24.04** and the plan with **2 GB** of memory. Switch on **automatic snapshots**. A new Amazon account can only use the region that belongs to its address, so open it with a UK address.
2. Open **Advanced settings**, and paste this as the launch script:

       curl -fsSL https://raw.githubusercontent.com/mohi2006august/grownd/main/deploy/setup.sh | bash

3. Create the instance. In the firewall on its **Networking** tab, add **HTTPS**, keep **HTTP**, and limit **SSH** to the Lightsail browser.
4. Open the server's terminal (the `>_` button) and wait for the set-up, which takes about three minutes:

       cloud-init status --wait

5. When it says "done", attach a **static IP** on the **Networking** tab. Doing this earlier can cut off the downloads. Then open the terminal again and give the server its fixed address:

       sudo grownd address

   If the terminal says "System restart required", run `sudo reboot`. The website is back within a minute.
6. Make the first admin. This prints a link for choosing a password:

       sudo grownd admin you@example.com "Your Name"

   At the first sign-in, the website asks for a phone with an authenticator app, such as Google Authenticator or Microsoft Authenticator. Then it shows eight spare codes. Keep them somewhere other than on that phone.

7. Fill in the contact and company details:

       sudo grownd settings

8. Ask Amazon to send an email when the server fails. On the server's **Metrics** tab, choose **Status check failures** and create an alarm: greater than **0**, **2** times in **10 minutes** (with 1 time, a normal restart can set it off), and tick **Email**. Amazon then emails a link that has to be opened once. This alarm watches the server, not the website. If the website stops, the server starts it again, and step 9 tells you when that did not help.

9. Let someone outside the server watch the website. Any uptime monitor will do. [UptimeRobot](https://uptimerobot.com) has a free plan that looks every five minutes and sends an email. Give it the address `https://www.example.co.uk/health`, which answers only while both the website and its database work.

If something looks wrong, `/var/log/cloud-init-output.log` shows what the set-up did.

## Give it the real web address

1. Where the domain is managed, add an `A` record for `www` and one for the bare name, both with the server's static IP. In Cloudflare, set both to **DNS only** (the grey cloud). With the orange cloud every visitor would seem to come from the same few addresses, and the limit against spam would soon stop real enquiries.
2. On the server:

       sudo grownd address www.example.co.uk example.co.uk

The first name is the one that visitors see. The others lead to it. Caddy gets the certificates by itself, and renews them.

## Switch on the emails

[Brevo](https://www.brevo.com) sends them. Its free plan has room for 300 a day. It wants to see the web address first and then switches on each new account by hand, so **begin at least three working days before launch**. Until it works no enquiry is lost: the website saves them all, and the dashboard shows which alerts are late.

1. **Show that the web address is yours.** In Brevo, open the company name at the top right, then **Settings**, **Senders, domains, IPs**, **Domains**, **Add a domain**, and choose to do it yourself. Copy each record that Brevo shows to the place where the domain is managed. In Cloudflare, set them to **DNS only**. It can take up to two days until Brevo sees them.
2. **Ask Brevo to switch on sending**, on the same day. Press the question mark, then **Support and tickets**, and say: which website it is for, that it sends transactional emails and no marketing, that they only go to GROWND's own team when an enquiry arrives, and that it will be fewer than 50 a day. The answer usually takes one or two working days.
3. Open **SMTP & API** and make an **SMTP key**. An API key does not work here.
4. On the server, run `sudo grownd settings`. `Email__User` is the login that Brevo shows next to the key, `Email__Password` is the key, and `Email__From` is any address at your own domain, such as `website@example.co.uk`.
5. Send a test to yourself. If it fails, this shows Brevo's reason:

       sudo grownd email you@example.com

| Brevo's reason | What to do |
|---|---|
| The SMTP account is not yet activated | Step 2 is still waiting for an answer |
| Authentication failed | Copy the login and the key once more, or make a new key |
| Unauthorized IP address | In Brevo, open the company name, **Security**, **Authorized IPs**, and add the server's static IP |

## Launch day

1. `sudo grownd status` should say that everything is well and that nothing is still blank.
2. Rehearse the worst day: `sudo grownd backup`, then `sudo grownd restore` with the file it names. Sign in and check that everything is still there.
3. Send one real enquiry from a phone. The alert should arrive within a minute, and its link should open the enquiry. Delete the enquiry afterwards.
4. Run `sudo grownd settings` and change `Site__HideFromSearch` to `false`.

## Look after it

- **A new version:** push it to `main` and wait for the tick on GitHub, which means that the automatic tests passed. Then run `sudo grownd update`. It copies the database, builds the new version, and checks that the website and its database answer. If they don't, the old version comes back by itself. If the new version had already changed the tables, the copy of the database comes back too.
- **Go back by hand:** `sudo grownd back` returns to the version before. If the newer version changed the tables, the command says so and asks for a copy from before the update, like this: `sudo grownd back FILE`. Enquiries that arrived after that copy are not lost: the command first makes one more copy, with them in it.
- **Security updates** install themselves every day: Ubuntu, MySQL, .NET and Caddy. When one needs a restart, that happens at 04:30.
- **Backups:** the database is copied every night at 02:30 and kept for seven days, on the server itself. Amazon's daily snapshots copy the whole server, for when the server itself is lost.
- **Bring a copy back:** `sudo grownd restore FILE`. Without a file name it lists the copies.
- **Is all well?** `sudo grownd status`
- **What went wrong?** `sudo grownd log` shows the problems of the last 30 days. When a visitor reports a number from an error page, `sudo grownd log E-7K4M2QXB` finds it. The logs are kept for two months. They hold no passwords and nothing that people wrote in an enquiry.
- **Someone lost their phone:** they can sign in with a spare code and set up the new phone under **My account**. Without a spare code, another admin opens **Team** and presses **New phone** next to their name. If nobody can sign in, run `sudo grownd admin` again with their email address and name.

### The bill stays the same

The plan has a fixed price, with 3 TB of traffic a month in it. More traffic than that is the one thing robots could make you pay for. So the server never sends more than 2 TB in a month: 190 MB go out at full speed, and once they are used up, 6 megabits a second. That is still 6,000 first visits an hour. `sudo grownd status` shows whether this limit is on, and `limit_traffic` in the `grownd` command has the numbers.

The forms have limits of their own (see "Robots and wrong answers" in the main README). If a campaign brings more than 300 real enquiries in a day, add the line `Enquiries__MostPerDay=1000` with `sudo grownd settings`.

### Once a month

1. `sudo grownd status`, then `sudo grownd log`. Look into anything that keeps coming back.
2. See whether the website's own parts have updates: `dotnet list package --outdated` and `dotnet list package --vulnerable --include-transitive` on your computer. Push them, wait for the tick, then run `sudo grownd update`.
3. Open the server's **Snapshots** tab in Lightsail. The newest one should be from today or yesterday.

### Try things out first

A second server, set up in the same way, is a safe place to try each new version before the real one gets it. Leave `Site__HideFromSearch=true` there, use made-up enquiries only, and leave the email settings blank or send to yourself.

## Who can reach what

- Only Caddy is open to the internet. The website listens to Caddy alone, and MySQL has no network connection at all.
- There is no database password. MySQL lets in the Linux user `grownd`, which only the website uses. That user can write in one folder, `/var/lib/grownd`.
- New versions are built by another user, `grownd-build`, which can reach neither the database nor the settings.
- The key of the email service is in `/etc/grownd/settings`, which only an administrator of the server can read.
