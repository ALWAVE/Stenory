using Stenory.Domain;
namespace Stenory.Application;

public interface IStore
{
    string Owner { get; }
    Task<Meeting[]> Meetings();
    Task<Meeting?> FindMeeting(Guid id);
    Task<WorkItem[]> Tasks(Guid? meetingId = null);
    Task<WorkItem?> FindTask(Guid id);
    Task<Attempt[]> Attempts();
    void Add<T>(T entity) where T : class;
    void Remove<T>(T entity) where T : class;
    Task Save();
}
public interface IAnalyzer
{
    bool Configured { get; }
    string Model { get; }
    Task<(Report Report, int? Tokens)> Analyze(string text, string mode, string language);
}
public record Limits(int MaxChars, int Monthly);
public record Input(Guid Id, string? Transcript, string? Title, string? Notes, string? Mode, string? Language, Guid? AudioId);
public record Changes(string? Title, string? Notes, bool? Favorite, string? Transcript);
public record ItemInput(Guid Id, string Title, string? Assignee, DateOnly? DueDate, string? DeadlineText, string Status, bool Confirmed);
public record MeetingView(Guid Id, string Title, DateTime CreatedAt, string Transcript, string Summary, string Status, string[] Speakers, string[] Tags, string[] KeyDecisions, string[] OpenQuestions, bool Favorite, string Notes, string Mode, string? Error, Guid? AudioId)
{
    public static MeetingView From(Meeting m) => new(m.Id, m.Title, m.CreatedAt, m.Transcript, m.Summary, m.Status, m.Speakers, m.Tags, m.KeyDecisions, m.OpenQuestions, m.Favorite, m.Notes, m.Mode, m.Error, m.AudioId);
}
public record TaskView(Guid Id, Guid MeetingId, string Title, string? Assignee, DateOnly? DueDate, string? DeadlineText, string Status, bool Confirmed)
{
    public static TaskView From(WorkItem x) => new(x.Id, x.MeetingId, x.Title, x.Assignee, x.DueDate, x.DeadlineText, x.Status, x.Confirmed);
}
public record UsageView(DateOnly[] Requests, int Processed, long? Tokens, int Limit, decimal MonthUsed);
public record Snapshot(MeetingView[] Meetings, TaskView[] Tasks, DateOnly[] Requests, int Processed, long? Tokens, int Limit, string Session, bool AiReady, string Model, string? Email=null, int CallsLeft=0,int CallLimit=1, string? DisplayName=null, decimal MonthUsed=0);
