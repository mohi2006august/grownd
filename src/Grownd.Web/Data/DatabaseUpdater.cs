using Grownd.Web.Features.Experiences;
using Microsoft.EntityFrameworkCore;

namespace Grownd.Web.Data;

/// <summary>
/// Brings the database up to date when the site starts. If MySQL is not answering, the public pages still open and this keeps trying.
/// The jobs that run in the background wait for <see cref="Ready"/>.
/// </summary>
public class DatabaseUpdater(IServiceScopeFactory scopes, ILogger<DatabaseUpdater> log) : BackgroundService
{
    private readonly TaskCompletionSource _ready = new(TaskCreationOptions.RunContinuationsAsynchronously);

    public Task Ready => _ready.Task;

    protected override async Task ExecuteAsync(CancellationToken stop)
    {
        while (!_ready.Task.IsCompleted)
        {
            try
            {
                await using var scope = scopes.CreateAsyncScope();
                var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
                await db.Database.MigrateAsync(stop);
                await Service.CopyFromCatalogueAsync(db, stop);
                _ready.SetResult();
            }
            catch (Exception e) when (!stop.IsCancellationRequested)
            {
                log.LogError(e, "The database is not ready. Trying again in ten seconds.");
                await Task.Delay(TimeSpan.FromSeconds(10), stop);
            }
        }
    }
}
