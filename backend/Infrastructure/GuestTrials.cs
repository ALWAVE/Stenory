using System.Text.Json;
using Microsoft.EntityFrameworkCore;
using Stenory.Application;
using Stenory.Domain;

namespace Stenory.Infrastructure;

public record GuestResult(Guid MeetingId, DateTime Started, string Mode, string Transcript, Report Report);
public record TrialState(string Status, decimal Credits, GuestResult[] Results, Guid? LastId = null, string? Error = null);

public sealed class GuestTrials(Database db, IAnalyzer analyzer, IProviderBudget budget)
{
    private DbSet<GuestAnalysis> Trials => db.Set<GuestAnalysis>();

    private static bool Pending(GuestAnalysis row) =>
        !row.Claimed && row.Result == null && row.Error == null && row.Started > DateTime.UtcNow.AddMinutes(-4);

    public async Task<TrialState> Read(string id, string network, int daily)
    {
        var rows = await Trials.AsNoTracking().Where(x => x.Id == id).OrderByDescending(x => x.Started).ToArrayAsync();
        var since = DateTime.UtcNow.AddDays(-1);
        var results = rows.Where(x => !x.Claimed && x.Started > since && x.Result != null)
            .Select(x => new GuestResult(x.MeetingId, x.Started, x.Mode, x.Transcript!, JsonSerializer.Deserialize<Report>(x.Result!)!)).ToArray();
        if (rows.Any(x => x.Claimed || x.Started <= since)) return new("Used", 0, results);
        var remaining = 2m - rows.Sum(x => Workspace.Cost(x.Mode));
        var last = rows.FirstOrDefault();
        if (last != null && Pending(last)) return new("Analyzing", remaining, results, last.MeetingId);
        if (remaining < 1)
            return new(last?.Result == null ? "Failed" : "Used", remaining, results, last?.MeetingId, last?.Error);
        if (await Trials.AnyAsync(x => x.Id != id && x.Network == network && x.Started > since))
            return new("Blocked", remaining, results, Error: "guestLimit");
        if (daily <= 0 || await Trials.CountAsync(x => x.Started >= DateTime.UtcNow.Date) >= daily ||
            await budget.Remaining() < 1)
            return new("Blocked", remaining, results, Error: "dailyBudget");
        return new("Available", remaining, results, last?.MeetingId, last?.Error);
    }

    public async Task<TrialState> Analyze(string id, string network, int daily, string? text, string? language, string mode, Guid? previous)
    {
        if (string.IsNullOrWhiteSpace(text)) throw new Rule("empty");
        if (text.Length > 8000) throw new Rule("paidLength", 422);
        Transcript.Check(text);
        if (!analyzer.Configured) throw new Rule("notConfigured", 503);
        var cost = Workspace.Cost(mode);
        // Serialize only the short reservation, including fresh-cookie requests.
        // Never hold a database lock during the model call.
        GuestAnalysis row;
        await using (var tx = await db.Database.BeginTransactionAsync())
        {
            await db.Database.ExecuteSqlRawAsync("SELECT pg_advisory_xact_lock(73410021)");
            var state = await Read(id, network, daily);
            if (state.Status != "Available" || state.LastId != previous) return state;
            if (cost > state.Credits) throw new Rule("limit", 429);
            row = new GuestAnalysis { Id = id, Network = network, Mode = mode };
            Trials.Add(row);
            await db.SaveChangesAsync();
            await tx.CommitAsync();
        }
        try
        {
            var (report, _) = await analyzer.Analyze(text, mode, language == "en" ? "en" : "ru");
            row.Result = JsonSerializer.Serialize(report);
            row.Transcript = text;
        }
        catch (Rule e) when (e.Message is "dailyBudget" or "paidLength")
        {
            // The common provider budget rejected this call before transmission.
            Trials.Remove(row);
            await db.SaveChangesAsync();
            throw;
        }
        catch (Rule e) { row.Error = e.Message; }
        await db.SaveChangesAsync();
        return await Read(id, network, daily);
    }

    // Called inside the registration transaction. A second registration cannot copy the same report.
    public async Task<Guid?> Transfer(string id, string owner, Guid? expected)
    {
        await db.Database.ExecuteSqlRawAsync("SELECT pg_advisory_xact_lock(73410021)");
        var rows = await Trials.Where(x => x.Id == id && !x.Claimed && x.Started > DateTime.UtcNow.AddDays(-1))
            .OrderByDescending(x => x.Started).ToArrayAsync();
        if (rows.Any(Pending)) throw new Rule("guestBusy", 409);
        var ready = rows.Where(x => x.Result != null).ToArray();
        if (expected != null && !ready.Any(x => x.MeetingId == expected)) throw new Rule("guestExpired", 409);
        foreach (var row in ready)
        {
            var report = JsonSerializer.Deserialize<Report>(row.Result!)!;
            var meeting = new Meeting { Id = row.MeetingId, Owner = owner, CreatedAt = row.Started };
            meeting.Begin(row.Transcript!, row.Mode);
            meeting.Complete(report, true);
            db.Add(meeting);
            foreach (var task in report.Tasks.Distinct())
                db.Add(new WorkItem { Owner = owner, MeetingId = meeting.Id, Confirmed = true,
                    Title = task.Title, Assignee = task.Assignee, DueDate = task.DueDate, DeadlineText = task.DeadlineText });
            row.Claimed = true;
            row.Transcript = row.Result = null;
        }
        await db.SaveChangesAsync();
        return expected ?? ready.FirstOrDefault()?.MeetingId;
    }

    public async Task Sweep()
    {
        var now = DateTime.UtcNow;
        await Trials.Where(x => x.Started <= now.AddDays(-1) && x.Result != null)
            .ExecuteUpdateAsync(s => s.SetProperty(x => x.Transcript, (string?)null).SetProperty(x => x.Result, (string?)null));
        await Trials.Where(x => x.Started <= now.AddDays(-30)).ExecuteDeleteAsync();
    }
}
