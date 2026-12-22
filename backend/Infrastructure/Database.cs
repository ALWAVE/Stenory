using Microsoft.EntityFrameworkCore;
using Stenory.Application;
using Stenory.Domain;
namespace Stenory.Infrastructure;

public sealed class WorkspaceOwner { public string Id { get; set; } = ""; }

public sealed class Database(DbContextOptions<Database> options, WorkspaceOwner identity) : DbContext(options), IStore
{
    public string Owner => identity.Id;
    protected override void OnModelCreating(ModelBuilder builder)
    {
        builder.Entity<Account>().HasIndex(x=>x.Email).IsUnique();
        builder.Entity<Account>().HasIndex(x=>x.Owner).IsUnique();
        builder.Entity<LoginSession>().HasIndex(x=>x.RefreshHash).IsUnique();
        builder.Entity<LoginSession>().HasOne<Account>().WithMany().HasForeignKey(x=>x.AccountId);
        builder.Entity<ProviderDay>().HasKey(x=>x.Day);
        builder.Entity<GuestAnalysis>().HasKey(x=>new { x.Id, x.MeetingId });
        builder.Entity<GuestAnalysis>().Property(x=>x.Mode).HasDefaultValue("Max");
        builder.Entity<GuestAnalysis>().HasIndex(x=>x.Started);
        var meetings = builder.Entity<Meeting>();
        meetings.HasKey(m => new { m.Owner, m.Id });
        meetings.HasQueryFilter(m => m.Owner == Owner);
        meetings.HasIndex(m => new { m.Owner, m.CreatedAt });
        var tasks = builder.Entity<WorkItem>();
        tasks.HasKey(x => new { x.Owner, x.Id });
        tasks.HasQueryFilter(x => x.Owner == Owner);
        tasks.HasOne<Meeting>().WithMany().HasForeignKey(x => new { x.Owner, x.MeetingId }).OnDelete(DeleteBehavior.Cascade);
        var attempts = builder.Entity<Attempt>();
        attempts.Property(x=>x.Credits).HasDefaultValue(1m).HasPrecision(4,1);
        attempts.HasKey(x => x.Id);
        attempts.HasQueryFilter(x => x.Owner == Owner);
        attempts.HasIndex(x => new { x.Owner, x.Day });
    }
    public Task<Meeting[]> Meetings() => Set<Meeting>().OrderByDescending(x => x.CreatedAt).ToArrayAsync();
    public Task<Meeting?> FindMeeting(Guid id) => Set<Meeting>().SingleOrDefaultAsync(m => m.Id == id);
    public Task<WorkItem[]> Tasks(Guid? meetingId = null) => Set<WorkItem>().Where(x => meetingId == null || x.MeetingId == meetingId).ToArrayAsync();
    public Task<WorkItem?> FindTask(Guid id) => Set<WorkItem>().SingleOrDefaultAsync(x => x.Id == id);
    public Task<Attempt[]> Attempts() => Set<Attempt>().OrderBy(x => x.Day).ToArrayAsync();
    void IStore.Add<T>(T entity) => Add(entity);
    void IStore.Remove<T>(T entity) => Remove(entity);
    public Task Save() => SaveChangesAsync();
    public Task Recover() => Set<Meeting>().IgnoreQueryFilters().Where(m => m.Status == "Analyzing")
        .ExecuteUpdateAsync(s => s.SetProperty(m => m.Status, "Failed").SetProperty(m => m.Error, "interrupted"));
}

