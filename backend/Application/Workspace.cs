using Stenory.Domain;
namespace Stenory.Application;

public sealed class Workspace(IStore store, IAnalyzer analyzer, Limits limits)
{
    private static decimal Used(Attempt[] attempts,DateOnly today) =>
        attempts.Where(x=>x.Success && x.Day.Year==today.Year && x.Day.Month==today.Month).Sum(x=>x.Credits);

    public async Task<UsageView> Usage()
    {
        var rows = await store.Attempts();
        return new(rows.Where(x => x.Success).Select(x => x.Day).ToArray(), rows.Count(x => x.Success),
            rows.Any(x => x.Tokens != null) ? rows.Sum(x => (long)(x.Tokens ?? 0)) : null, limits.Monthly,Used(rows,DateOnly.FromDateTime(DateTime.UtcNow)));
    }
    public async Task<Snapshot> Read()
    {
        var usage = await Usage();
        return new((await store.Meetings()).Select(MeetingView.From).ToArray(),
            (await store.Tasks()).Select(TaskView.From).ToArray(), usage.Requests, usage.Processed, usage.Tokens, usage.Limit,
            store.Owner[..12], analyzer.Configured, analyzer.Model, MonthUsed:usage.MonthUsed);
    }
    public async Task<Meeting> Meeting(Guid id) => await store.FindMeeting(id) ?? throw new Rule("missing", 404);
    private static string Field(string? s, int max, bool required = false)
    {
        if (required && string.IsNullOrWhiteSpace(s)) throw new Rule("empty");
        if (s?.Length > max) throw new Rule("long");
        if (s?.Contains('\0') == true) throw new Rule("invalid");
        return s ?? "";
    }
    private async Task<Meeting> New(Input input)
    {
        Transcript.Check(input.Transcript??string.Empty);
        var id = input.Id == Guid.Empty ? Guid.NewGuid() : input.Id;
        if (input.AudioId != null && input.AudioId != id) throw new Rule("invalid");
        if (await store.FindMeeting(id) != null) throw new Rule("conflict", 409);
        var m = new Meeting
        {
            Id = id,
            Owner = store.Owner,
            AudioId = input.AudioId,
            Notes = Field(input.Notes, 100000),
            Title = string.IsNullOrWhiteSpace(input.Title) ? "Встреча" : Field(input.Title, 150),
            Transcript = Field(input.Transcript, 100000)
        };
        store.Add(m);
        return m;
    }
    public async Task<MeetingView> Record(Input input)
    {
        var m = await New(input);
        await store.Save();
        return MeetingView.From(m);
    }
    public static decimal Cost(string mode) => mode switch {
            "Fast" or "Standart" => 1m,
            "Hight" => 1.5m,
            "Max" => 2m,
            _ => throw new Rule("invalid")
        };

    public async Task<MeetingView> Analyze(Input input, Guid? retry = null)
    {
        if (!analyzer.Configured) throw new Rule("notConfigured", 503);
        var mode = input.Mode ?? "Standart";
        var credits = Cost(mode);
        var text = Field(input.Transcript, limits.MaxChars, true);
        Transcript.Check(text);
        var day = DateOnly.FromDateTime(DateTime.UtcNow);
        if (Used(await store.Attempts(),day)+credits>limits.Monthly) throw new Rule("limit",429);
        var m = retry.HasValue ? await Meeting(retry.Value) : await New(input);
        m.Begin(text, mode);
        var attempt = new Attempt { Owner = store.Owner, Day = day, Credits=credits };
        store.Add(attempt);
        await store.Save();
        try
        {
            var (report, tokens) = await analyzer.Analyze(text, mode, input.Language ?? "ru");
            m.Complete(report, string.IsNullOrWhiteSpace(input.Title) && m.AudioId == null);
            foreach (var x in report.Tasks.Distinct())
                store.Add(new WorkItem { Owner = store.Owner, MeetingId = m.Id, Confirmed = true, Title = x.Title, Assignee = x.Assignee, DueDate = x.DueDate, DeadlineText = x.DeadlineText });
            attempt.Success = true;
            attempt.Tokens = tokens;
        }
        catch (Rule e) { m.Fail(e.Message); }
        await store.Save();
        return MeetingView.From(m);
    }
    public async Task<MeetingView> Change(Guid id, Changes patch)
    {
        var m = await Meeting(id);
        if (patch.Transcript != null)
        {
            if (m.Status != "Draft") throw new Rule("conflict", 409);
            Transcript.Check(patch.Transcript);
            m.Transcript = Field(patch.Transcript, 100000);
        }
        if (patch.Title != null) m.Title = Field(patch.Title, 150, true);
        if (patch.Notes != null) m.Notes = Field(patch.Notes, 100000);
        if (patch.Favorite.HasValue) m.Favorite = patch.Favorite.Value;
        await store.Save(); return MeetingView.From(m);
    }
    public async Task DeleteMeeting(Guid id)
    {
        var m = await Meeting(id);
        if (m.Status == "Analyzing") throw new Rule("conflict", 409);
        store.Remove(m); await store.Save();
    }
    public async Task Confirm(Guid id)
    {
        await Meeting(id);
        foreach (var x in await store.Tasks(id)) x.Confirmed = true;
        await store.Save();
    }
    public async Task<TaskView> SaveItem(ItemInput input, Guid? meetingId = null, Guid? id = null)
    {
        WorkItem x;
        if (meetingId.HasValue)
        {
            await Meeting(meetingId.Value);
            x = new WorkItem { Id = input.Id == Guid.Empty ? Guid.NewGuid() : input.Id, MeetingId = meetingId.Value, Owner = store.Owner };
            if (await store.FindTask(x.Id) != null) throw new Rule("conflict", 409);
            store.Add(x);
        }
        else x = await store.FindTask(id!.Value) ?? throw new Rule("missing", 404);
        x.Title = Field(input.Title, 500, true);
        x.Assignee = input.Assignee == null ? null : Field(input.Assignee, 150);
        x.DeadlineText = input.DeadlineText == null ? null : Field(input.DeadlineText, 250);
        x.Status = input.Status is "todo" or "progress" or "done" ? input.Status : throw new Rule("invalid");
        x.DueDate = input.DueDate; x.Confirmed = true;
        await store.Save(); return TaskView.From(x);
    }
    public async Task DeleteTask(Guid id)
    {
        store.Remove(await store.FindTask(id) ?? throw new Rule("missing", 404)); await store.Save();
    }
}
