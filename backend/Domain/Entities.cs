namespace Stenory.Domain;

public sealed class Meeting
{
    public Guid Id { get; init; }
    public required string Owner { get; init; }
    public DateTime CreatedAt { get; init; } = DateTime.UtcNow;
    public string Title { get; set; } = "";
    public string Transcript { get; set; } = "";
    public string Notes { get; set; } = "";
    public string Mode { get; set; } = "Standart";
    public Guid? AudioId { get; init; }
    public bool Favorite { get; set; }
    public string Status { get; private set; } = "Draft";
    public string? Error { get; private set; }
    public string Summary { get; private set; } = "";
    public string[] Speakers { get; private set; } = [];
    public string[] Tags { get; private set; } = [];
    public string[] KeyDecisions { get; private set; } = [];
    public string[] OpenQuestions { get; private set; } = [];
    public void Begin(string text, string mode)
    {
        if (Status is "Analyzing" or "Ready") throw new Rule("conflict", 409);
        Transcript = text; Mode = mode; Status = "Analyzing"; Error = null;
    }
    public void Complete(Report report, bool autoTitle)
    {
        if (Status != "Analyzing") throw new Rule("conflict", 409);
        if (autoTitle) Title = report.Title;
        Summary = report.Summary; Speakers = report.Speakers; Tags = report.Tags;
        KeyDecisions = report.KeyDecisions; OpenQuestions = report.OpenQuestions;
        Status = "Ready";
    }
    public void Fail(string code) { Status = "Failed"; Error = code; }
}
public sealed class WorkItem
{
    public Guid Id { get; init; } = Guid.NewGuid();
    public Guid MeetingId { get; init; }
    public required string Owner { get; init; }
    public string Title { get; set; } = "";
    public string? Assignee { get; set; }
    public DateOnly? DueDate { get; set; }
    public string? DeadlineText { get; set; }
    public bool Confirmed { get; set; }
    public string Status { get; set; } = "todo";
}
public sealed class Attempt
{
    public Guid Id { get; init; } = Guid.NewGuid();
    public required string Owner { get; init; }
    public DateOnly Day { get; init; }
    public decimal Credits { get; init; } = 1m;
    public bool Success { get; set; }
    public int? Tokens { get; set; }
}
public sealed record ActionItem(string Title, string? Assignee, string? DeadlineText, DateOnly? DueDate);
public sealed record Report(string Title, string Summary, string[] Speakers, string[] Tags, string[] KeyDecisions, string[] OpenQuestions, ActionItem[] Tasks);
public sealed class Rule(string code, int status = 400) : Exception(code)
{
    public int Status { get; } = status;
}
