using Grownd.Web.Modules.Accounts;
using Grownd.Web.Modules.Enquiries;
using Grownd.Web.Modules.Notifications;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Identity.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Design;

namespace Grownd.Web.Data;

/// <summary>
/// The link to MySQL. Each DbSet is a table, and ASP.NET Core Identity adds the ones for admin accounts.
/// After changing a saved class, run "dotnet ef migrations add WhatChanged" in this project. The site updates its database when it starts.
/// </summary>
public class AppDbContext(DbContextOptions<AppDbContext> options) : IdentityUserContext<AdminUser>(options)
{
    public static readonly MySqlServerVersion Version = new(new Version(8, 4, 0));

    public DbSet<Enquiry> Enquiries => Set<Enquiry>();
    public DbSet<StatusChange> StatusChanges => Set<StatusChange>();
    public DbSet<EmailAlert> EmailAlerts => Set<EmailAlert>();
    public DbSet<ProtectionKey> ProtectionKeys => Set<ProtectionKey>();

    protected override void OnModelCreating(ModelBuilder model)
    {
        base.OnModelCreating(model);
        model.Entity<AdminUser>().ToTable("Admins");
        model.Entity<IdentityUserClaim<string>>().ToTable("AdminClaims");
        model.Entity<IdentityUserLogin<string>>().ToTable("AdminLogins");
        model.Entity<IdentityUserToken<string>>().ToTable("AdminTokens");

        model.Entity<Enquiry>().HasIndex(e => e.Reference).IsUnique();
        model.Entity<Enquiry>().HasIndex(e => e.ReceivedAt);
        model.Entity<Enquiry>().HasIndex(e => e.DeleteOn);
        model.Entity<EmailAlert>().HasIndex(a => new { a.State, a.NextTryAt });

        // An admin can be switched off but not deleted, so the history of an enquiry always has a name in it.
        model.Entity<StatusChange>().HasOne(c => c.ChangedBy).WithMany().HasForeignKey(c => c.ChangedById).OnDelete(DeleteBehavior.Restrict);
    }

    protected override void ConfigureConventions(ModelConfigurationBuilder conventions)
    {
        base.ConfigureConventions(conventions);
        // Saved as words. A number would change its meaning if someone reordered the list in the code.
        conventions.Properties<EnquiryStatus>().HaveConversion<string>().HaveMaxLength(20);
        conventions.Properties<AlertState>().HaveConversion<string>().HaveMaxLength(20);
    }
}

/// <summary>Lets "dotnet ef" write a migration without a database running.</summary>
public class DesignTimeDbContextFactory : IDesignTimeDbContextFactory<AppDbContext>
{
    public AppDbContext CreateDbContext(string[] args) =>
        new(new DbContextOptionsBuilder<AppDbContext>().UseMySql("Server=localhost", AppDbContext.Version).Options);
}
