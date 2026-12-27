# GROWND website

The public website, plus the enquiry system behind it: enquiries are saved in MySQL, the team gets an email about each one, and signed-in admins follow them up in a dashboard. ASP.NET Core MVC on .NET 10 with Razor Views, plain CSS and JavaScript. No build step and no paid services.

## Run it

You need the [.NET 10 SDK](https://dotnet.microsoft.com/download).

    dotnet run --project src/Grownd.Web

Then open http://localhost:5080. Without a database this is a preview: every public page works, the form says that it does not send yet, and there is no dashboard.

## Run it with enquiries and the dashboard

1. Install [MySQL Community 8.4](https://dev.mysql.com/downloads/mysql/), then make a database and a user for the site. The second `GRANT` is for the automatic tests.

       CREATE DATABASE grownd;
       CREATE USER 'grownd'@'localhost' IDENTIFIED BY 'choose-a-password';
       GRANT ALL ON grownd.* TO 'grownd'@'localhost';
       GRANT ALL ON `grownd\_test\_%`.* TO 'grownd'@'localhost';

2. Create `src/Grownd.Web/appsettings.Development.local.json`. Git ignores this file, so the password stays on your computer.

       {
         "ConnectionStrings": { "Grownd": "Server=localhost;Database=grownd;User=grownd;Password=choose-a-password" }
       }

3. Start the site as above. It creates its own tables.
4. Make the first admin. This prints a link for choosing a password. After that, admins add each other under Team.

       dotnet run --project src/Grownd.Web -- admin you@example.com "Your Name"

Alert emails need an email service (see Settings). Without one the enquiries are still saved, and the dashboard says that their alerts are late.

## Settings

They live in `src/Grownd.Web/appsettings.json`. Passwords never go in there: on your computer they go in the local file above, and on a server in environment variables, with two underscores for each step, such as `Email__Password`.

| Setting | What it does |
|---|---|
| `ConnectionStrings:Grownd` | The MySQL database. Blank means a preview without enquiries |
| `Site:Url` | The address of the website, such as `https://www.example.co.uk`. Links in emails start with it, so the site does not start without it once there is a database |
| `Site:ContactEmail`, `Site:ContactPhone` | Shown in the footer, and next to the form when an enquiry cannot be saved. Blank ones are hidden |
| `Site:ReplyTime` | How quickly GROWND usually replies, such as `within two working days`. Shown next to the form and on the thank-you page. Blank says nothing about it |
| `Site:CompanyDetails` | The company's registered name and number, where it is registered, and its registered office, which the law wants on a company's website. Shown in the footer and on the privacy page |
| `Site:HideFromSearch` | `true` asks Google and the others not to list the website yet. For before launch day |
| `Enquiries:KeepCompletedForMonths` | How long a completed enquiry is kept before it is deleted. The privacy page shows the same number |
| `Email:Host`, `Port`, `User`, `Password`, `From` | Any email service that offers SMTP. The connection is always encrypted. `dotnet run --project src/Grownd.Web -- email you@example.com` sends a test |
| `Email:AlertInbox` | Optional: one more address that gets every alert, such as a shared inbox |
| `KeysFolder` | On a server: a folder that survives updates. Without it, every update signs the admins out |

## Tests

    dotnet test --project tests/Grownd.Tests

They start the real website with a new, empty MySQL database and a pretend mailbox, and use it the way visitors and admins do. The database is deleted afterwards. They need the local file from step 2, or a connection string in the environment variable `GROWND_TEST_DATABASE`.

GitHub runs them too, on every push (`.github/workflows/tests.yml`), and shows a tick or a cross next to that version.

## What happens to an enquiry

1. `EnquiriesController` checks the form. `EnquiryService` saves the enquiry together with one waiting alert for each admin.
2. Every ten seconds, `AlertService` sends the alerts that are due. One that fails is tried again after 1, 5 and 30 minutes, then every four hours for three days.
3. An admin moves the enquiry from New to Contacted to Completed. Every change is kept with a name and a time.
4. A completed enquiry is deleted when its time is up, with its notes and alerts.

## Where things are

Everything below is inside `src/Grownd.Web/`, unless it starts with `tools/`.

| To change | Open |
|---|---|
| Workshops, clubs, parties and schools text | `Modules/Experiences/ExperienceCatalogue.cs` |
| Home, About and Privacy text | `Views/Home/` |
| Enquiry form fields and error messages | `Modules/Enquiries/EnquiryForm.cs` and `Views/Shared/_EnquiryForm.cshtml` |
| What is saved, and when it is deleted | `Modules/Enquiries/Enquiry.cs` and `EnquiryService.cs` |
| The alert email, and when it is tried again | `Modules/Notifications/AlertService.cs` and `EmailAlert.cs` |
| The rules for passwords and signing in | `Modules/Accounts/AccountsSetup.cs` |
| Dashboard pages | `Areas/Admin/`, with their look in `wwwroot/css/admin.css` |
| Logo | `Views/Shared/_Logo.cshtml`, `wwwroot/img/favicon.svg`, `wwwroot/favicon.ico` and `wwwroot/img/apple-touch-icon.png` |
| The picture shown when someone shares a link | `wwwroot/img/share.jpg`, 1200 × 630 |
| Colours, type and layout | `wwwroot/css/site.css` (tokens at the top) |
| The opening city: where things stand | `Views/Home/_City.cshtml` |
| The opening city: camera and story | `wwwroot/js/home.js` (tables near the top) |
| The opening city: the pictures | `tools/render-stills/city.js`, then run `node tools/render-stills/server.js` and open http://localhost:5199/city.html?save |
| 3D objects on the other pages | `tools/render-stills/objects.js`, then open http://localhost:5199 with the server above running |
| Small floating objects | `tools/render-stills/props.js`, then open http://localhost:5199/?only=props with the server above running. Pages place them with `Views/Shared/_Prop.cshtml` |

Adding an entry to `ExperienceCatalogue` creates its page, navigation link, home page panel and enquiry option. That is how Phase 2 categories join.

To change what the database keeps, change the class, then write a migration. The site applies it the next time it starts.

    dotnet tool restore
    dotnet ef migrations add WhatChanged --project src/Grownd.Web

## Put it online (one server)

`deploy/` turns one Ubuntu server into everything the website needs: HTTPS, the database, updates and backups. [`deploy/README.md`](deploy/README.md) has the steps for Amazon Lightsail.

## Put the preview online (Vercel)

Vercel builds the `Dockerfile` (`vercel.json` selects the container preset). No settings are needed: import the repository at https://vercel.com/new and press Deploy. After that, every push to `main` updates the preview. Container support on Vercel is in beta.

It has no database, so it never takes enquiries. The `vercel.app` address is hidden from search engines. A custom domain is not.

The same container runs on any other host. It trusts the proxy in front of it to pass on each visitor's address, so nothing else should be able to reach it.

## Not finished yet

- The privacy page is written, and GROWND has to read and approve it. It says "Draft" until `Site:CompanyDetails` and `Site:ContactEmail` are filled in.
- The safety answers on the About page wait for GROWND's facts.

## Licences

Lexend and Atkinson Hyperlegible Next: SIL Open Font License 1.1, hosted with the site. MailKit, Entity Framework Core and Microting.EntityFrameworkCore.MySql: MIT. xUnit.net, used only by the tests: Apache 2.0. three.js: MIT, used only by the drawing tool in `tools/render-stills`.
