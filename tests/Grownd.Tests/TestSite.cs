using System.Collections.Concurrent;
using System.Text.Json;
using Grownd.Web;
using Grownd.Web.Data;
using Grownd.Web.Modules.Accounts;
using Grownd.Web.Modules.Enquiries;
using Grownd.Web.Modules.Notifications;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc.Controllers;
using Microsoft.AspNetCore.Routing;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging;
using MySqlConnector;
using Xunit;

namespace Grownd.Tests;

/// <summary>
/// The real website, running on this computer with an empty database of its own, a pretend mailbox and a clock that the tests can move.
/// The background jobs are off, so that each test decides when they run.
/// The tests in a class share one website and run in any order. A test that needs a certain time moves the clock before anyone signs in.
/// </summary>
public class TestSite : IAsyncLifetime
{
    public const string Password = "copper-kettle-lantern";

    public TestClock Clock { get; } = new();
    public TestMailbox Mailbox { get; } = new();
    public WebApplication App { get; private set; } = null!;
    public Uri Address { get; private set; } = null!;

    /// <summary>Null means a website without a database, like the preview.</summary>
    public virtual string? ConnectionString { get; } = NewDatabase();
    protected virtual bool WaitForDatabase => ConnectionString is not null;
    protected virtual bool DeletesDatabase => WaitForDatabase;
    protected virtual string Url => "http://grownd.test";
    protected virtual string[] MoreSettings => [];

    /// <summary>What the website wrote in its log.</summary>
    public ConcurrentQueue<string> Log { get; } = new();

    public virtual async ValueTask InitializeAsync()
    {
        App = Program.Build(
            [
                "--environment=Testing", "--applicationName=Grownd.Web", $"--contentRoot={WebsiteFolder}", "--urls=http://127.0.0.1:0", "--ForwardedHeaders_Enabled=true",
                $"--ConnectionStrings:Grownd={ConnectionString}", $"--Site:Url={Url}", "--Site:ContactPhone=020 7946 0000", "--Site:ContactEmail=hello@grownd.test",
                "--Email:Host=127.0.0.1", $"--Email:Port={Mailbox.Port}", "--Email:Security=None", "--Email:From=website@grownd.test",
                .. MoreSettings,
            ],
            builder =>
            {
                builder.Logging.ClearProviders().AddProvider(new TestLog(Log));
                builder.Services.AddSingleton<TimeProvider>(Clock);
                foreach (var job in builder.Services.Where(s => s.ImplementationType == typeof(AlertWorker) || s.ImplementationType == typeof(OldEnquiryCleaner)).ToList())
                    builder.Services.Remove(job);
            });
        await App.StartAsync();
        Address = new Uri(App.Urls.Single());
        if (WaitForDatabase)
            await App.Services.GetRequiredService<DatabaseUpdater>().Ready.WaitAsync(TimeSpan.FromSeconds(30));
    }

    public async ValueTask DisposeAsync()
    {
        if (DeletesDatabase)
            await With<AppDbContext>(db => db.Database.EnsureDeletedAsync());
        await App.StopAsync();
        await App.DisposeAsync();
        Mailbox.Dispose();
        GC.SuppressFinalize(this);
    }

    /// <summary>Uses a part of the website directly, for example to look in the database.</summary>
    public async Task<TResult> With<TService, TResult>(Func<TService, Task<TResult>> use) where TService : notnull
    {
        await using var scope = App.Services.CreateAsyncScope();
        return await use(scope.ServiceProvider.GetRequiredService<TService>());
    }

    public Task With<TService>(Func<TService, Task> use) where TService : notnull =>
        With<TService, bool>(async service => { await use(service); return true; });

    /// <summary>Looks in the database for an enquiry, with its history and alerts. Null when it is not there.</summary>
    public Task<Enquiry?> FindAsync(string reference) => With<AppDbContext, Enquiry?>(db =>
        db.Enquiries.AsNoTracking().Include(e => e.Alerts).Include(e => e.History).SingleOrDefaultAsync(e => e.Reference == reference));

    public Task<int> CountEnquiriesAsync() => With<AppDbContext, int>(db => db.Enquiries.CountAsync());

    /// <summary>Does what the background job does every ten seconds.</summary>
    public Task SendDueAlertsAsync() => With<AlertService>(alerts => alerts.SendDueAsync());

    /// <summary>Asks the website itself which pages it has, so a new page is tested without anyone having to think of it.</summary>
    public List<RouteEndpoint> Pages(bool inDashboard) => ((IEndpointRouteBuilder)App).DataSources.SelectMany(source => source.Endpoints).OfType<RouteEndpoint>()
        .Where(page => page.Metadata.GetMetadata<ControllerActionDescriptor>() is { } action && (action.RouteValues.TryGetValue("area", out var area) && area == "Admin") == inDashboard)
        .ToList();

    public Visitor NewVisitor() => new(this);

    /// <summary>Sends the public form with everything filled in. Give other answers to change some of them.</summary>
    public async Task<string> SendEnquiryAsync(params (string Name, string Value)[] otherAnswers)
    {
        using var visitor = NewVisitor();
        var page = await visitor.SendAsync("/enquire", "/enquire", Answers(otherAnswers));
        return page.Reference ?? throw new InvalidOperationException($"The enquiry was not accepted: {page.Text}");
    }

    public static (string Name, string Value)[] Answers(params (string Name, string Value)[] otherAnswers)
    {
        var answers = new Dictionary<string, string>
        {
            ["Experience"] = "birthday-parties", ["Name"] = "Robin Example", ["Email"] = "robin@visitor.example", ["Phone"] = "020 7946 0123", ["Ages"] = "6 to 8",
            ["GroupSize"] = "15", ["When"] = "March", ["Area"] = "SE15", ["Message"] = "A party about volcanoes, please.",
        };
        foreach (var (name, value) in otherAnswers)
            answers[name] = value;
        return answers.Select(a => (a.Key, a.Value)).ToArray();
    }

    /// <summary>Adds an admin who has already chosen the password above.</summary>
    public async Task<AdminUser> AddAdminAsync(string name = "Sam Admin", bool getsAlerts = true, bool hasPassword = true)
    {
        var email = $"{Guid.NewGuid():N}@team.example";
        var admin = new AdminUser { Name = name, UserName = email, Email = email, EmailConfirmed = hasPassword, GetsAlerts = getsAlerts };
        await With<UserManager<AdminUser>>(async users =>
            Assert.True((hasPassword ? await users.CreateAsync(admin, Password) : await users.CreateAsync(admin)).Succeeded));
        return admin;
    }

    public async Task<Visitor> SignInAsync(AdminUser admin, string password = Password)
    {
        var visitor = NewVisitor();
        var page = await visitor.SendAsync("/admin/sign-in", "/admin/sign-in", ("Email", admin.Email!), ("Password", password));
        Assert.Equal("/admin", page.Path);
        return visitor;
    }

    private static string WebsiteFolder
    {
        get
        {
            var folder = new DirectoryInfo(AppContext.BaseDirectory);
            while (!Directory.Exists(Path.Combine(folder.FullName, "src", "Grownd.Web")))
                folder = folder.Parent ?? throw new DirectoryNotFoundException("The tests need the website's source folder.");
            return Path.Combine(folder.FullName, "src", "Grownd.Web");
        }
    }

    /// <summary>The MySQL server to use: GROWND_TEST_DATABASE, or else the one in appsettings.Development.local.json. Every run makes a new database there and deletes it afterwards.</summary>
    private static string NewDatabase()
    {
        var server = Environment.GetEnvironmentVariable("GROWND_TEST_DATABASE");
        var settings = Path.Combine(WebsiteFolder, "appsettings.Development.local.json");
        if (server is null && File.Exists(settings))
            server = JsonDocument.Parse(File.ReadAllText(settings)).RootElement.GetProperty("ConnectionStrings").GetProperty("Grownd").GetString();
        if (server is null)
            throw new InvalidOperationException("The tests need a MySQL server. See README.md.");
        return new MySqlConnectionStringBuilder(server) { Database = $"grownd_test_{Guid.NewGuid():N}" }.ConnectionString;
    }
}

/// <summary>Remembers what the website writes in its log, so a test can read it.</summary>
public sealed class TestLog(ConcurrentQueue<string> lines) : ILoggerProvider, ILogger
{
    public ILogger CreateLogger(string about) => this;
    public IDisposable? BeginScope<TState>(TState state) where TState : notnull => null;
    public bool IsEnabled(LogLevel level) => level >= LogLevel.Warning;
    public void Dispose() { }

    public void Log<TState>(LogLevel level, EventId id, TState state, Exception? problem, Func<TState, Exception?, string> text)
    {
        if (IsEnabled(level))
            lines.Enqueue(text(state, problem));
    }
}

public class TestClock : TimeProvider
{
    private DateTimeOffset _now = DateTimeOffset.UtcNow;

    public override DateTimeOffset GetUtcNow() => _now;
    public void MoveOn(TimeSpan time) => _now += time;
    public void MoveTo(DateTimeOffset time) => _now = time;
}
