using System.Net;
using System.Text.RegularExpressions;

namespace Grownd.Tests;

public record Page(HttpStatusCode Status, string Path, string Html, HttpResponseMessage Response)
{
    /// <summary>What a person would read: the words without the code around them.</summary>
    public string Text => Regex.Replace(WebUtility.HtmlDecode(Regex.Replace(Html, "<[^>]+>", " ")), @"\s+", " ");
    public string? SearchRule => Response.Headers.TryGetValues("X-Robots-Tag", out var rules) ? string.Join(", ", rules) : null;
    public string? Reference => Regex.Match(Html, "GR-[B-Z2-9]{6}") is { Success: true } found && Path.StartsWith("/enquire/thank-you") ? found.Value : null;
}

/// <summary>One person's browser: it keeps cookies, follows redirects and has its own internet address.</summary>
public sealed class Visitor : IDisposable
{
    private static int _visitors;
    private readonly HttpClient _client;

    public Visitor(TestSite site)
    {
        _client = new HttpClient(new HttpClientHandler { CookieContainer = new CookieContainer() }) { BaseAddress = site.Address };
        var number = Interlocked.Increment(ref _visitors);
        _client.DefaultRequestHeaders.Add("X-Forwarded-For", $"198.51.{number / 250}.{number % 250 + 1}");
    }

    public async Task<Page> OpenAsync(string path) => await ReadAsync(await _client.GetAsync(path));
    public async Task<Page> AskForHeadersAsync(string path) => await ReadAsync(await _client.SendAsync(new HttpRequestMessage(HttpMethod.Head, path)));

    /// <summary>Opens a page, fills in its form and sends it. The security token comes from the page, exactly as in a browser.</summary>
    public async Task<Page> SendAsync(string page, string to, params (string Name, string Value)[] answers)
    {
        var token = Regex.Match((await OpenAsync(page)).Html, "name=\"__RequestVerificationToken\" type=\"hidden\" value=\"([^\"]+)\"").Groups[1].Value;
        return await PostAsync(to, [.. answers, ("__RequestVerificationToken", token)]);
    }

    public async Task<Page> PostAsync(string to, params (string Name, string Value)[] answers) =>
        await ReadAsync(await _client.PostAsync(to, new FormUrlEncodedContent(answers.Select(a => KeyValuePair.Create(a.Name, a.Value)))));

    private static async Task<Page> ReadAsync(HttpResponseMessage response) =>
        new(response.StatusCode, response.RequestMessage!.RequestUri!.PathAndQuery, await response.Content.ReadAsStringAsync(), response);

    public void Dispose() => _client.Dispose();
}
