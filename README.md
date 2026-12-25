# GROWND website

Phase 1 public website: ASP.NET Core MVC with Razor Views, plain CSS and JavaScript. No build step and no paid services.

## Run it

    dotnet run --project src/Grownd.Web

Then open http://localhost:5080.

## Put it online (Vercel)

Vercel builds the `Dockerfile` with .NET 10 (`vercel.json` selects the container preset). No settings are needed: import the repository at https://vercel.com/new and press Deploy. After that, every push to `main` updates the site. Container support on Vercel is in beta.

- The form shows a note that it does not send enquiries yet.
- The `vercel.app` address is hidden from search engines. A custom domain is not.
- The app's files are not permanent there. When the backend is built, use a hosted MySQL database and store the ASP.NET Data Protection keys in it, or forms left open can be rejected.

## Where things are

| To change | Open |
|---|---|
| Workshops, clubs, parties and schools text | `src/Grownd.Web/Content/ExperienceCatalogue.cs` |
| Home, About and Privacy text | `src/Grownd.Web/Views/Home/` |
| Enquiry form fields and error messages | `src/Grownd.Web/Models/EnquiryForm.cs` and `Views/Shared/_EnquiryForm.cshtml` |
| Contact email and phone in the footer | `Site` in `src/Grownd.Web/appsettings.json` (blank values are hidden) |
| Logo | `src/Grownd.Web/Views/Shared/_Logo.cshtml`, and `src/Grownd.Web/wwwroot/img/favicon.svg` for the browser tab |
| Colours, type and layout | `src/Grownd.Web/wwwroot/css/site.css` (tokens at the top) |
| The opening city: where things stand | `src/Grownd.Web/Views/Home/_City.cshtml` |
| The opening city: camera and story | `src/Grownd.Web/wwwroot/js/home.js` (tables near the top) |
| The opening city: the pictures | `tools/render-stills/city.js`, then run `node tools/render-stills/server.js` and open http://localhost:5199/city.html?save |
| 3D objects on the other pages | `tools/render-stills/objects.js`, then open http://localhost:5199 with the server above running |
| Small floating objects | `tools/render-stills/props.js`, then open http://localhost:5199/?only=props with the server above running. Pages place them with `Views/Shared/_Prop.cshtml` |

Adding an entry to `ExperienceCatalogue` creates its page, navigation link, home page panel and enquiry option. That is how Phase 2 categories join.

## Not built yet

Database, saving enquiries, email notifications, admin sign-in and dashboard. In Development the form shows the thank-you page marked as a preview. Anywhere else it says the message was not sent, so no real enquiry is lost silently.

## .NET version

The brief asks for .NET 10 LTS. The live site is built with it. Local builds use .NET 9 because only SDK 9 was installed when the project was created. Install the .NET 10 SDK and change `SiteFramework` in `Grownd.Web.csproj` to `net10.0`.

## Licences

Lexend and Atkinson Hyperlegible Next: SIL Open Font License 1.1, hosted with the site. three.js: MIT, used only by the drawing tool in `tools/render-stills`.
