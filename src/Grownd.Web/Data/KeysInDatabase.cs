using System.Xml.Linq;
using Microsoft.AspNetCore.DataProtection.Repositories;
using Microsoft.EntityFrameworkCore;

namespace Grownd.Web.Data;

/// <summary>A key that protects forms and sign-ins. The framework makes a new one every three months.</summary>
public class ProtectionKey
{
    public int Id { get; set; }
    public required string Xml { get; set; }
}

/// <summary>Keeps those keys in the database, for a host without a folder that lasts.</summary>
public class KeysInDatabase(IServiceScopeFactory scopes) : IXmlRepository
{
    public IReadOnlyCollection<XElement> GetAllElements()
    {
        using var scope = scopes.CreateScope();
        return scope.ServiceProvider.GetRequiredService<AppDbContext>().ProtectionKeys.AsNoTracking().Select(key => key.Xml).ToList().ConvertAll(XElement.Parse);
    }

    public void StoreElement(XElement element, string friendlyName)
    {
        using var scope = scopes.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
        db.ProtectionKeys.Add(new ProtectionKey { Xml = element.ToString() });
        db.SaveChanges();
    }
}
