# GROWND website

The public website, plus the enquiry system behind it: enquiries from parents and schools are saved in MySQL, the team gets an email about each one, and signed-in admins follow them up in a dashboard. ASP.NET Core MVC on .NET 10 with Razor Views, plain CSS and JavaScript. No build step and no paid services.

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
| `Site:ContactName`, `Site:ContactPhone`, `Site:ContactEmail` | Whom visitors ask for, and how to reach them: under "Contact" at the foot of every page. The phone number and the email address are also next to the enquiry forms, on the privacy page and on the error page. Blank ones are hidden. This code is public, so a person's details belong in the local file or in the server's settings, not in here |
| `Site:Instagram` | GROWND's own page on Instagram. Linked at the foot of every page, and named in the facts for search engines. Blank hides it |
| `Site:ReplyTime` | How quickly GROWND usually replies, such as `within two working days`. Shown next to the forms and on the thank-you pages. Blank says nothing about it |
| `Site:CompanyName` | The company's registered name, letter by letter as at Companies House. Stands after the © at the foot of every page, and on the privacy page. Blank says GROWND |
| `Site:CompanyDetails` | What else the law wants on a company's website: where it is registered, its number and its registered office. Follows the name in both places |
| `Site:HideFromSearch` | `true` asks Google and the others not to list the website yet. For before launch day |
| `Enquiries:KeepCompletedForMonths`, `KeepOpenForMonths` | How long an enquiry is kept after it was completed, and after the last change to one that nobody completes. Then it is deleted. The privacy page shows the same numbers |
| `Enquiries:BusyHour`, `MostPerConnection`, `MostPerDay` | The limits against robots (see "Robots and wrong answers"). With that many enquiries in an hour, everyone gets a small question. The other two are the most that one internet connection and the whole website can send in a day |
| `Admins:TwoStepRequired` | `true` means that every admin signs in with a password and a code from an app on their phone. `false` leaves that choice to each admin, which is how it is on your own computer (`appsettings.Development.json`) |
| `Email:Host`, `Port`, `User`, `Password`, `From` | Any email service that offers SMTP. The connection is always encrypted. `dotnet run --project src/Grownd.Web -- email you@example.com` sends a test |
| `Email:AlertInbox` | Optional: one more address that gets every alert, such as a shared inbox |
| `Email:AlertsPerDay` | The most alert emails in 24 hours. Amazon sends 200 a day for a new account, and some of them must be left for password links |
| `KeysFolder` | On a server: a folder that survives updates. Without it, every update signs the admins out, and they have to set up their phones again |

## Tests

    dotnet test --project tests/Grownd.Tests

They start the real website with a new, empty MySQL database and a pretend mailbox, and use it the way visitors and admins do. The database is deleted afterwards. They need the local file from step 2, or a connection string in the environment variable `GROWND_TEST_DATABASE`.

GitHub runs them too, on every push (`.github/workflows/tests.yml`), and shows a tick or a cross next to that version.

## What happens to an enquiry

1. Parents and schools each have a form of their own (`/enquire` and `/enquire/schools`). `EnquiriesController` checks it. `EnquiryService` saves the enquiry together with one pending alert for each admin, so either both are there or neither. A form that arrives twice, for example after a double click, is saved once.
2. Every ten seconds, `AlertService` sends the alerts that are due. One that fails is tried again after 1, 5 and 30 minutes, then every four hours for three days.
3. An admin moves the enquiry from New to Contacted to Completed. Every change is kept with a name and a time. If two admins have the same enquiry open, the second one to save is asked to look at the newer version first.
4. A completed enquiry is deleted when its time is up, with its notes and alerts. So is one that nobody completes, once nobody has touched it for two years.

## Robots and wrong answers

- The forms have a field that people cannot see. Whoever fills it in is a robot. It is told that all went well, and nothing is saved.
- Someone who answers within three seconds, has no scripts or sends a link is asked what two plus three is. So is everyone else while 30 or more enquiries have come in within an hour.
- One internet connection can send 10 enquiries in ten minutes and 40 in a day. The website takes 5,000 a day in all, so that robots can't fill the disk.
- It sends 100 alert emails in 24 hours at most. The last one says so. Every enquiry after that is in the dashboard as always, only without an email.
- An answer that looks like a link stays out of the alert email, because a link in an email from GROWND's own address is easy to believe.
- A name with digits is refused, and so is a phone number or an email address that cannot be right, such as one with a digit missing, 01234 567890, an expensive 09 number or gmial.com. The browser and the server check the same rules. Nobody can tell from the outside whether a number belongs to that person.

Whatever the reason, the form comes back with every word still in it. None of this needs another company.

## Signing in to the dashboard

- **Password:** it needs 12 characters that are hard to guess. Common words, years and rows of keys count for little (`ObviousPasswords.cs`). After five wrong tries, that internet connection waits 15 minutes. The account itself is never paused for this, so a stranger can't keep an admin out.
- **Phone code:** each one works once. Five wrong codes pause the account for 15 minutes, because whoever types them knows the password. A new password ends the pause.
- **How long it lasts:** eight hours without use, and a week at most. Signing out, a new password and being switched off end it on every device at once.
- **Changes to the team:** adding an admin and taking away someone's phone need the password again, and every admin gets an email about any change.
- **Who did what:** the log has a line for every sign-in, every change to the team and every deleted enquiry (`DashboardLog.cs`).

## When something breaks

The visitor sees a friendly page with a number, such as `E-7K4M2QXB`. The log has the same number next to what went wrong (`ErrorNumbers.cs`). It never holds passwords or what someone wrote in an enquiry. `/health` answers 200 while the website and its database work, and 503 when they don't.

## Being found by Google and by AI assistants

- **Every page** has a title and a description of its own (the first lines of its view, and `Title` in the catalogue for the experiences), one main headline, and one address that counts, however someone types it.
- **Every picture** says in its `alt` what it shows, and has its width and height, so that nothing jumps while the page loads.
- **Google draws each page in a window thousands of pixels high.** So whatever fills the screen needs an upper limit, like `.opening` in `site.css`. Without one, Google's picture of the page shows nothing else.
- **The way to a page**, such as Home › Services › STEM Workshops, stands above its headline (`Views/Shared/_Trail.cshtml`).
- **Facts for machines** are in `SearchFacts.cs`, in the words of [schema.org](https://schema.org): who GROWND is, the services, the way to each page, the questions with their answers, and everyone on the team who is there with their own name. They only repeat what the same page says to everyone. Contact details and the page on Instagram appear in them as soon as they are in the settings.
- **`/sitemap.xml`, `/robots.txt` and `/llms.txt`** come from `HomeController.cs`. A new page belongs in the first one. The last one is a short guide to the website for AI assistants. Google makes no use of it.
- **Addresses that people guess**, such as `/services` or `/contact-us`, lead to the right page (the list is in `Program.cs`).

`SearchTests.cs` checks all of this on every page, and that no link is broken. Until launch day, `Site:HideFromSearch` keeps the website out of the results. [`deploy/README.md`](deploy/README.md) says how to tell Google about it.

## Where things are

Everything below is inside `src/Grownd.Web/`, unless it starts with `tools/`.

| To change | Open |
|---|---|
| The menu and the foot of every page | `Views/Shared/_Layout.cshtml` |
| The experiences and their texts | `Features/Experiences/ExperienceCatalogue.cs` |
| Single activities, for "Find an Experience" | `Features/Experiences/Activity.cs` |
| The Services page, with the questions and answers | `Views/Experiences/Index.cshtml` |
| Home, Our Story and Privacy text | `Views/Home/` |
| The page of an experience | `Views/Experiences/`: `Workshops.cshtml` with the eight adventures, `Clubs.cshtml` for After-School STEM Clubs, `Events.cshtml` for Special Science Events, and `Schools.cshtml` with "Partner with GROWND". `Page` in the catalogue says which one it is |
| "Club or workshop?", on the pages of both | `Views/Shared/_ClubOrWorkshop.cshtml` |
| The people on the About page: names, roles, photos, their own words and the facts on their ID cards | `Features/Team/TeamMember.cs`, with the photos in `wwwroot/img/team`. `Views/Home/_Person.cshtml` shows each of them, and `wwwroot/js/team.js` moves the cards |
| The answers about safety, the person responsible for safeguarding and the policies | `Features/Safety/SafetyAnswers.cs`. The page is `Views/Home/Safety.cshtml` |
| Enquiry form fields and error messages | `Features/Enquiries/EnquiryForm.cs`, and their order in `Views/Shared/_EnquiryForm.cshtml` |
| Which phone numbers and email addresses can be right | `Features/Enquiries/ContactDetails.cs` |
| What is saved, and when it is deleted | `Features/Enquiries/Enquiry.cs` and `EnquiryService.cs` |
| The alert email, and when it is tried again | `Features/Notifications/AlertService.cs` and `EmailAlert.cs` |
| The rules for passwords, phone codes and signing in | `Features/Accounts/`, starting with `AccountsSetup.cs` |
| Which scripts the browser may run | `Program.cs`, and `PageScripts.cs` for the line that is written into every page. An attribute such as `onclick` does nothing |
| Dashboard pages | `Areas/Admin/`, with their look in `wwwroot/css/admin.css` |
| Logo | `Views/Shared/_Logo.cshtml`, `wwwroot/img/logo-light.svg` (with its line of text, for the dark footer), `wwwroot/img/logo.png` (the whole logo for search engines) |
| The small icon in browser tabs, in Google's results and on home screens: the G of the logo | `wwwroot/favicon.ico`, and in `wwwroot/img` `favicon.svg`, `apple-touch-icon.png`, `icon-192.png`, `icon-512.png` and `icon-maskable.png` (with room around it, for phones that cut icons to a shape). `wwwroot/site.webmanifest` lists those for Android. Google shows the PNG in its results, days to weeks after it has read the home page again |
| The picture shown when someone shares a link | `wwwroot/img/share.jpg`, 1200 × 630 |
| Colours, type and layout | `wwwroot/css/site.css` (tokens at the top) |
| The city at the top of the home page by day, by night and for phones | `tools/render-stills/city.js` and `hills.js`, then run `node tools/render-stills/server.js` and open http://localhost:5199/city.html?only=city&save. `Views/Home/_City.cshtml` puts every picture in its place, `site.css` moves them, and `wwwroot/js/home.js` lets the day go by while someone scrolls |
| The island of each experience by day, by night, for phones, from afar and from close by, and the other objects on their pages | `tools/render-stills/worlds.js`, then run `node tools/render-stills/server.js` and open http://localhost:5199/city.html?only=worlds&save |
| One object for each workshop adventure and for each step of the clubs, and the jigsaw of a partnership | `tools/render-stills/themes.js`, then open http://localhost:5199/city.html?only=themes&save with the server above running |
| The astronauts that stand in for the team, and the pegs and the clip of the ID cards | `tools/render-stills/crew.js`, then open http://localhost:5199/city.html?only=team&save with the server above running |
| 3D objects on the other pages | `tools/render-stills/objects.js`, then open http://localhost:5199 with the server above running |
| Small floating objects | `tools/render-stills/props.js`, then open http://localhost:5199/?only=props with the server above running. Pages place them with `Views/Shared/_Prop.cshtml` |

An entry in `ExperienceCatalogue` is a page, a card on the home page, an island on the Services page, and a choice in the forms. A new one needs a page in `Views/Experiences` and its pictures in `wwwroot/img/worlds`, and the sky on the Services page is laid out for four islands (`.islands` in `site.css`). The website copies the names to the `Services` table each time it starts, and keeps the names of old ones for the enquiries that came in about them.

Only put in what GROWND offers now. Anything that is still being planned stays off the website until GROWND has confirmed it. Age groups, lengths, dates and prices are not on the website yet, and neither are the names of partner schools. Every page asks people to get in touch about them, and nothing is booked or paid for online.

"Find an Experience", with its filters for age, type, category and location, appears on the Services page as soon as the list in `Activity.cs` has its first activity. Each activity gets a page of its own. Add one only when GROWND has confirmed its age group, duration and location.

The About page is about the three people who lead GROWND and nothing else. GROWND's story, mission and values are on a page of their own, `/about/our-story`. Each of the three says hello beside an ID card, which visitors can turn over, push and pull about. Their line in `TeamMember.cs` takes a photo, up to about 150 words in the first person (or a longer letter, such as the founder's), and up to four short facts for the back of the card. What is missing is left out: a little astronaut stands in for a photo, and the logo's line for the facts. Use real photos only, and only with that person's permission: square, about 1000 pixels wide, with the face in the middle.

The Safety page is hidden until `SafetyAnswers.cs` has its first answer. From then on `/safety` opens it, and it is in the menu and in the sitemap. Before that, `/safety` leads to the questions on the page Our Story. Put in only what is already in place, in GROWND's own words.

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

- These wait for GROWND: the ages, dates and areas of the experiences, the first activities, five of the eleven answers under Questions and answers (the ones that are `null` stay off the page), and for the About page one whole name and the facts for the backs of the three ID cards. Until then the logo's line stands there.
- The privacy page is written, and GROWND has to read and approve it. It says "Draft" until `Site:CompanyName`, `Site:CompanyDetails` and `Site:ContactEmail` are filled in.
- The Safety page waits for GROWND's answers about checks, safeguarding, first aid and insurance.

## Licences

Lexend and Atkinson Hyperlegible Next: SIL Open Font License 1.1, hosted with the site. MailKit, QRCoder, Entity Framework Core and Microting.EntityFrameworkCore.MySql: MIT. xUnit.net, used only by the tests: Apache 2.0. three.js: MIT, used only by the drawing tool in `tools/render-stills`.
