using System.Net;
using System.Security.Cryptography;
using Microsoft.AspNetCore.DataProtection;
using Stenory.Domain;
using Stenory.Infrastructure;

namespace Stenory.Api;

public sealed class Guest(IDataProtectionProvider protection, GuestTrials trials, IConfiguration config)
{
    private const string Cookie = "stonary.guest";
    private readonly IDataProtector protector = protection.CreateProtector("Stonary.Guest.v1");
    private readonly int daily = config.GetValue("Limits:GuestCallsPerDay", 2);

    private string? Id(HttpContext ctx)
    {
        if (ctx.Request.Cookies[Cookie] is not { Length: >0 and <1024 } raw) return null;
        try { return protector.Unprotect(raw); }
        catch (CryptographicException) { return null; }
    }

    private static string Network(HttpContext ctx)
    {
        // Use the effective connection address only, never arbitrary client headers.
        var ip = ctx.Connection.RemoteIpAddress ?? IPAddress.Loopback;
        if (ip.IsIPv4MappedToIPv6) ip = ip.MapToIPv4();
        var bytes = ip.GetAddressBytes();
        if (bytes.Length == 16) Array.Clear(bytes, 8, 8);
        return Convert.ToHexString(SHA256.HashData(bytes));
    }

    public async Task<TrialState> Open(HttpContext ctx)
    {
        var id = Id(ctx);
        if (id == null)
        {
            id = Convert.ToHexString(RandomNumberGenerator.GetBytes(32));
            ctx.Response.Cookies.Append(Cookie, protector.Protect(id),
                Sessions.Cookie(ctx, "/api/auth", DateTime.UtcNow.AddDays(30)));
        }
        return await trials.Read(id, Network(ctx), daily);
    }

    public Task<TrialState> Analyze(HttpContext ctx, GuestText input) =>
        trials.Analyze(Id(ctx) ?? throw new Rule("guestCookie", 403), Network(ctx), daily, input.Transcript, input.Language, input.Mode ?? "Standart", input.Previous);

    public Task<Guid?> Transfer(HttpContext ctx, string owner, Guid? expected) =>
        Id(ctx) is { } id ? trials.Transfer(id, owner, expected) :
        expected != null ? throw new Rule("guestExpired", 409) : Task.FromResult<Guid?>(null);
}

public record GuestText(string? Transcript, string? Language, string? Mode, Guid? Previous);

public sealed class GuestCleanup(IServiceScopeFactory scopes, ILogger<GuestCleanup> logger) : BackgroundService
{
    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        using var timer = new PeriodicTimer(TimeSpan.FromMinutes(15));
        do
        {
            try
            {
                await using var scope = scopes.CreateAsyncScope();
                await scope.ServiceProvider.GetRequiredService<GuestTrials>().Sweep();
            }
            catch (Exception e) { logger.LogError("Guest cleanup failed: {Type}", e.GetType().Name); }
        } while (await timer.WaitForNextTickAsync(stoppingToken));
    }
}
