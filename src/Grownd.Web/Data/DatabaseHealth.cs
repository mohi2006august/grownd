using Microsoft.Extensions.Diagnostics.HealthChecks;

namespace Grownd.Web.Data;

/// <summary>Part of /health: the website is only well when its database is up to date and answers.</summary>
public class DatabaseHealth(DatabaseUpdater updater, AppDbContext db) : IHealthCheck
{
    public async Task<HealthCheckResult> CheckHealthAsync(HealthCheckContext context, CancellationToken stop = default) =>
        updater.Ready.IsCompletedSuccessfully && await db.Database.CanConnectAsync(stop) ? HealthCheckResult.Healthy() : HealthCheckResult.Unhealthy("The database does not answer, or is still being updated.");
}
