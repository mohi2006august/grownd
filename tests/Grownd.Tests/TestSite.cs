using System.Collections.Concurrent;
using System.Text.Json;
using Grownd.Web;
using Grownd.Web.Data;
using Grownd.Web.Features.Accounts;
using Grownd.Web.Features.Enquiries;
using Grownd.Web.Features.Notifications;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Hosting;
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
    public TestLog Log { get; } = new();
    public CountingHasher Hasher { get; } = new();
    public WebApplication App { get; private set; } = null!;
    public Uri Address { get; private set; } = null!;

    /// <summary>Null means a website without a database, like the preview.</summary>
    protected virtual string? ConnectionString { get; } = NewDatabase();
    protected virtual bool WaitForDatabase => ConnectionString is not null;
    protected virtual string Url => "http://grownd.test";
    protected virtual bool HideFromSearch => false;
    protected virtual bool TwoStepRequired => false;

    /// <summary>The tests in a class send more in an hour than the real website expects, and to more admins.</summary>
    protected virtual string[] Limits => ["--Enquiries:BusyHour=1000", "--Email:AlertsPerDay=1000"];

    /// <summary>Swaps a part of the website for a pretend one.</summary>
    protected virtual void Change(IServiceCollection services) { }

    /// <summary>What GROWND fills in before launch day.</summary>
    protected virtual string[] Details =>
    [
        "--Site:ContactName=Sam Example", "--Site:ContactPhone=020 7946 0000", "--Site:ContactEmail=hello@grownd.test", "--Site:ReplyTime=within two working days",
        "--Site:Instagram=https://www.instagram.com/example/",
        "--Site:CompanyName=Example Ltd", "--Site:CompanyDetails=Registered in England and Wales, number 01234567. Registered office: 1 Example Street, London SE1 1AA.",
    ];

    public virtual async ValueTask InitializeAsync()
    {
        App = Program.Build(
            [
                "--environment=Testing", "--applicationName=Grownd.Web", $"--contentRoot={WebsiteFolder}", "--urls=http://127.0.0.1:0", "--ForwardedHeaders_Enabled=true",
                $"--ConnectionStrings:Grownd={ConnectionString}", $"--Site:Url={Url}", $"--Site:HideFromSearch={HideFromSearch}", .. Details, .. Limits,
                "--Email:Host=127.0.0.1", $"--Email:Port={Mailbox.Port}", "--Email:Security=None", "--Email:From=website@grownd.test", $"--Admins:TwoStepRequired={TwoStepRequired}",
                "--ReloadStaticAssetsAtRuntime=false", // hand out files the way the server does, instead of reading each one again for whoever is changing it
            ],
            builder =>
            {
                builder.Logging.ClearProviders().AddProvider(Log);
                builder.Services.AddSingleton<TimeProvider>(Clock);
                builder.Services.AddSingleton<IPasswordHasher<AdminUser>>(Hasher);
                builder.Services.AddSingleton<IStartupFilter, PageThatBreaks>();
                foreach (var job in builder.Services.Where(s => s.ImplementationType == typeof(AlertWorker) || s.ImplementationType == typeof(OldEnquiryCleaner)).ToList())
                    builder.Services.Remove(job);
                Change(builder.Services);
            });
        await App.StartAsync();
        Address = new Uri(App.Urls.Single());
        if (WaitForDatabase)
            await App.Services.GetRequiredService<DatabaseUpdater>().Ready.WaitAsync(TimeSpan.FromSeconds(30));
    }

    public async ValueTask DisposeAsync()
    {
        if (WaitForDatabase)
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

    /// <summary>Does what the background job does every ten seconds, as often as it takes: it sends 20 at a time.</summary>
    public Task SendDueAlertsAsync() => With<AppDbContext>(async db =>
    {
        var now = Clock.GetUtcNow().UtcDateTime;
        do
            await With<AlertService>(alerts => alerts.SendDueAsync());
        while (await db.EmailAlerts.AnyAsync(alert => alert.State == AlertState.Pending && alert.NextTryAt <= now));
    });

    /// <summary>Asks the website itself which pages it has, so a new page is tested without anyone having to think of it.</summary>
    public List<RouteEndpoint> Pages(bool inDashboard) => ((IEndpointRouteBuilder)App).DataSources.SelectMany(source => source.Endpoints).OfType<RouteEndpoint>()
        .Where(page => page.Metadata.GetMetadata<ControllerActionDescriptor>() is { } action && (action.RouteValues.TryGetValue("area", out var area) && area == "Admin") == inDashboard)
        .ToList();

    public Visitor NewVisitor() => new(this);

    /// <summary>Sends the form for parents with everything filled in. Give other answers to change some of them.</summary>
    public Task<string> SendEnquiryAsync(params (string Name, string Value)[] otherAnswers) => SendAsync("/enquire", Answers(otherAnswers));

    /// <summary>The same with the form for schools.</summary>
    public Task<string> SendSchoolEnquiryAsync(params (string Name, string Value)[] otherAnswers) => SendAsync("/enquire/schools", SchoolAnswers(otherAnswers));

    private async Task<string> SendAsync(string form, (string Name, string Value)[] answers)
    {
        using var visitor = NewVisitor();
        var page = await visitor.SendAsync(form, form, answers);
        return page.Reference ?? throw new InvalidOperationException($"The enquiry was not accepted: {page.Text}");
    }

    public static (string Name, string Value)[] Answers(params (string Name, string Value)[] otherAnswers) => Replace(new()
    {
        ["Experience"] = "stem-workshops", ["Name"] = "Robin Example", ["Email"] = "robin@visitor.example", ["Phone"] = "020 7946 0123", ["Ages"] = "6 to 8",
        ["GroupSize"] = "15", ["When"] = "March", ["Area"] = "SE15", ["Message"] = "Something with volcanoes, please.", ["Seconds"] = "30",
    }, otherAnswers);

    public static (string Name, string Value)[] SchoolAnswers(params (string Name, string Value)[] otherAnswers) => Replace(new()
    {
        ["Experience"] = "schools", ["Name"] = "Pat Teacher", ["Organisation"] = "Riverside School", ["Email"] = "pat@school.example", ["Phone"] = "020 7946 0999",
        ["GroupSize"] = "60", ["When"] = "Spring term", ["Message"] = "A day for two classes, please.", ["Seconds"] = "30",
    }, otherAnswers);

    private static (string, string)[] Replace(Dictionary<string, string> answers, (string Name, string Value)[] otherAnswers)
    {
        foreach (var (name, value) in otherAnswers)
            answers[name] = value;
        return [.. answers.Select(a => (a.Key, a.Value))];
    }

    /// <summary>Adds an admin who has already chosen the password above.</summary>
    public async Task<AdminUser> AddAdminAsync(string name = "Sam Admin", bool getsAlerts = true, bool hasPassword = true)
    {
        var email = $"{Guid.NewGuid():N}@team.example";
        var admin = new AdminUser { Name = name, UserName = email, Email = email, EmailConfirmed = hasPassword, GetsAlerts = getsAlerts };
        await With<UserManager<AdminUser>>(async users =>
        {
            Assert.True((hasPassword ? await users.CreateAsync(admin, Password) : await users.CreateAsync(admin)).Succeeded);
            Assert.True((await users.AddToRoleAsync(admin, AdminUser.Role)).Succeeded);
        });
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

/// <summary>Everything that the website writes to its log.</summary>
public sealed class TestLog : ILoggerProvider, ILogger
{
    private readonly ConcurrentQueue<string> _lines = new();

    public string Text => string.Join('\n', _lines);

    public ILogger CreateLogger(string category) => this;
    public bool IsEnabled(LogLevel level) => true;
    public IDisposable? BeginScope<TState>(TState state) where TState : notnull => null;
    public void Log<TState>(LogLevel level, EventId id, TState state, Exception? error, Func<TState, Exception?, string> words) => _lines.Enqueue($"{level}: {words(state, error)} {error}");
    public void Dispose() { }
}

/// <summary>Scrambles and checks passwords like the real one, and counts how often. That is the slow part of signing in.</summary>
public class CountingHasher : PasswordHasher<AdminUser>
{
    public int Count { get; private set; }

    public override string HashPassword(AdminUser user, string password)
    {
        Count++;
        return base.HashPassword(user, password);
    }

    public override PasswordVerificationResult VerifyHashedPassword(AdminUser user, string hashedPassword, string providedPassword)
    {
        Count++;
        return base.VerifyHashedPassword(user, hashedPassword, providedPassword);
    }
}

/// <summary>Adds /breaks, a page that always fails, to see what a visitor gets when something unexpected happens.</summary>
public class PageThatBreaks : IStartupFilter
{
    public Action<IApplicationBuilder> Configure(Action<IApplicationBuilder> website) => app =>
    {
        website(app);
        app.Map("/breaks", page => page.Run(_ => throw new InvalidOperationException("A technical detail")));
    };
}

/// <summary>A clock that stands still until a test moves it. Whatever waits for a certain time waits for that.</summary>
public class TestClock : TimeProvider
{
    private readonly List<Alarm> _alarms = [];
    private DateTimeOffset _now = DateTimeOffset.UtcNow;

    public override DateTimeOffset GetUtcNow() => _now;
    public void MoveOn(TimeSpan time) => MoveTo(_now + time);

    public void MoveTo(DateTimeOffset time)
    {
        _now = time;
        List<Alarm> due;
        lock (_alarms)
            due = _alarms.Where(alarm => alarm.At <= time).ToList();
        due.ForEach(alarm => alarm.Ring());
    }

    public override ITimer CreateTimer(TimerCallback ring, object? state, TimeSpan dueTime, TimeSpan period)
    {
        var alarm = new Alarm(this, () => ring(state));
        alarm.Change(dueTime, period);
        return alarm;
    }

    /// <summary>Rings once. Nothing in the website needs one that repeats.</summary>
    private sealed class Alarm(TestClock clock, Action ring) : ITimer
    {
        public DateTimeOffset At { get; private set; }

        public bool Change(TimeSpan dueTime, TimeSpan period)
        {
            Dispose();
            if (dueTime == Timeout.InfiniteTimeSpan)
                return true;
            At = clock._now + dueTime;
            lock (clock._alarms)
                clock._alarms.Add(this);
            return true;
        }

        public void Ring() { Dispose(); ring(); }
        public void Dispose() { lock (clock._alarms) clock._alarms.Remove(this); }
        public ValueTask DisposeAsync() { Dispose(); return ValueTask.CompletedTask; }
    }
}
