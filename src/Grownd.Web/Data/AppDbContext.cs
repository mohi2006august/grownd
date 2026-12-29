using Grownd.Web.Features.Accounts;
using Grownd.Web.Features.Enquiries;
using Grownd.Web.Features.Experiences;
using Grownd.Web.Features.Notifications;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Identity.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Design;

namespace Grownd.Web.Data;

/// <summary>
/// The link to MySQL. Each DbSet is a table, and ASP.NET Core Identity adds the ones for admin accounts and their roles.
/// After changing a saved class, run "dotnet ef migrations add WhatChanged" in this project. The site updates its database when it starts.
/// </summary>
public class AppDbContext(DbContextOptions<AppDbContext> options) : IdentityDbContext<AdminUser, IdentityRole, string>(options)
{
    public static readonly MySqlServerVersion Version = new(new Version(8, 4, 0));

    public DbSet<Service> Services => Set<Service>();
    public DbSet<Enquiry> Enquiries => Set<Enquiry>();
    public DbSet<StatusChange> StatusChanges => Set<StatusChange>();
    public DbSet<EmailAlert> EmailAlerts => Set<EmailAlert>();

    protected override void OnModelCreating(ModelBuilder model)
    {
        base.OnModelCreating(model);
        model.Entity<AdminUser>().ToTable("Admins");
        model.Entity<IdentityUserClaim<string>>().ToTable("AdminClaims");
        model.Entity<IdentityUserLogin<string>>().ToTable("AdminLogins");
        model.Entity<IdentityUserToken<string>>().ToTable("AdminTokens");
        model.Entity<IdentityUserRole<string>>().ToTable("AdminRoles");
        model.Entity<IdentityRoleClaim<string>>().ToTable("RoleClaims");
        model.Entity<IdentityRole>().ToTable("Roles")
            .HasData(new IdentityRole { Id = "administrator", Name = AdminUser.Role, NormalizedName = AdminUser.Role.ToUpperInvariant(), ConcurrencyStamp = "1" });

        model.Entity<StatusChange>().ToTable("EnquiryStatusHistory");
        model.Entity<EmailAlert>().ToTable("EmailOutbox").HasIndex(a => new { a.State, a.NextTryAt });

        model.Entity<Enquiry>().HasIndex(e => e.Reference).IsUnique();
        model.Entity<Enquiry>().HasIndex(e => e.SubmissionId).IsUnique();
        model.Entity<Enquiry>().HasIndex(e => e.ReceivedAt);
        model.Entity<Enquiry>().HasIndex(e => new { e.Status, e.ReceivedAt });
        model.Entity<Enquiry>().HasIndex(e => e.DeleteOn);
        model.Entity<Enquiry>().HasOne(e => e.Service).WithMany().HasForeignKey(e => e.Experience).OnDelete(DeleteBehavior.Restrict);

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
