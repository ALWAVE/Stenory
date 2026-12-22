namespace Stenory.Domain;

public sealed class Account
{
    public Guid Id { get; init; } = Guid.NewGuid();
    public required string Owner { get; init; }
    public required string Email { get; init; }
    public string? DisplayName {get;set;}
    public string PasswordHash { get; set; } = "";
}

public sealed class LoginSession
{
    public Guid Id { get; init; } = Guid.NewGuid();
    public required Guid AccountId { get; init; }
    public required string RefreshHash { get; set; }
    public DateTime Expires { get; init; } = DateTime.UtcNow.AddDays(30);
}

public sealed class ProviderDay
{
    public DateOnly Day { get; init; }
    public int Calls { get; set; }
}

// The browser holds only a random capability. Retain the quota marker after transfer.
public sealed class GuestAnalysis
{
    public required string Id { get; init; }
    public string Mode { get; init; } = "Max";
    public required string Network { get; init; }
    public DateTime Started { get; init; } = DateTime.UtcNow;
    public Guid MeetingId { get; init; } = Guid.NewGuid();
    public string? Transcript { get; set; }
    public string? Result { get; set; }
    public string? Error { get; set; }
    public bool Claimed { get; set; }
}
