using System.ComponentModel.DataAnnotations;
using Grownd.Web.Data;
using Microsoft.EntityFrameworkCore;

namespace Grownd.Web.Features.Experiences;

/// <summary>
/// Something people can ask about, as the database knows it. The rows are copied from <see cref="ExperienceCatalogue"/> every time the site
/// starts, and never deleted: an old enquiry keeps the name of something that GROWND no longer offers.
/// </summary>
public class Service
{
    [Key, MaxLength(60)] public required string Slug { get; set; }
    [MaxLength(100)] public required string Name { get; set; }
    [MaxLength(60)] public required string Category { get; set; }

    public static async Task CopyFromCatalogueAsync(AppDbContext db, CancellationToken stop = default)
    {
        var saved = await db.Services.ToDictionaryAsync(s => s.Slug, stop);
        foreach (var (slug, name, category) in ExperienceCatalogue.Choices)
        {
            if (saved.TryGetValue(slug, out var service))
                (service.Name, service.Category) = (name, category);
            else
                db.Services.Add(new Service { Slug = slug, Name = name, Category = category });
        }
        await db.SaveChangesAsync(stop);
    }
}
