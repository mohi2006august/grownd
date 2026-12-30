using System.Collections.Concurrent;
using System.Net;
using System.Net.Sockets;
using MimeKit;

namespace Grownd.Tests;

public record ReceivedEmail(string To, string Subject, string Text);

/// <summary>A pretend mail server on this computer. It keeps what it is sent and passes nothing on. Close it to see what happens when email is broken.</summary>
public sealed class TestMailbox : IDisposable
{
    private readonly TcpListener _listener = new(IPAddress.Loopback, 0);
    private volatile bool _open = true;
    private volatile string? _refused;

    public TestMailbox()
    {
        _listener.Start();
        Port = ((IPEndPoint)_listener.LocalEndpoint).Port;
        _ = Task.Run(async () =>
        {
            while (true)
            {
                var caller = await _listener.AcceptTcpClientAsync();
                _ = Task.Run(() => TalkAsync(caller));
            }
        });
    }

    public int Port { get; }
    public ConcurrentQueue<ReceivedEmail> Received { get; } = new();

    public void Close() => _open = false;
    public void Open() => _open = true;

    /// <summary>Answers the way Amazon does for someone who has not confirmed their address yet.</summary>
    public void Refuse(string to) => _refused = to;

    public async Task<ReceivedEmail> WaitForAsync(string to)
    {
        for (var i = 0; i < 100; i++, await Task.Delay(50))
            if (Received.LastOrDefault(e => e.To == to) is { } email)
                return email;
        throw new TimeoutException($"No email arrived for {to}.");
    }

    private async Task TalkAsync(TcpClient caller)
    {
        using var _ = caller;
        if (!_open)
            return; // hangs up at once

        using var reader = new StreamReader(caller.GetStream());
        await using var writer = new StreamWriter(caller.GetStream()) { NewLine = "\r\n", AutoFlush = true };
        await writer.WriteLineAsync("220 pretend mailbox");
        while (await reader.ReadLineAsync() is { } line)
        {
            if (line == "DATA")
            {
                await writer.WriteLineAsync("354 go on");
                using var raw = new MemoryStream();
                var copy = new StreamWriter(raw) { NewLine = "\r\n", AutoFlush = true };
                while (await reader.ReadLineAsync() is { } text && text != ".")
                    await copy.WriteLineAsync(text.StartsWith("..") ? text[1..] : text);
                raw.Position = 0;
                var message = await MimeMessage.LoadAsync(raw);
                var to = message.To.Mailboxes.Single().Address;
                if (to == _refused)
                {
                    await writer.WriteLineAsync($"554 Message rejected: Email address is not verified. The following identities failed the check in region EU-WEST-2: {to}");
                    continue;
                }
                Received.Enqueue(new(to, message.Subject!, message.TextBody!));
            }
            await writer.WriteLineAsync(line == "QUIT" ? "221 bye" : "250 fine");
            if (line == "QUIT")
                return;
        }
    }

    public void Dispose() => _listener.Stop();
}
