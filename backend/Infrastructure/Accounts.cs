using Microsoft.EntityFrameworkCore;
using Npgsql;
using Stenory.Application;
using Stenory.Domain;
namespace Stenory.Infrastructure;

public sealed class AccountStore(Database db) : IAccounts
{
    public Task<Account?> Find(string email) => db.Set<Account>().SingleOrDefaultAsync(x=>x.Email==email);
    public async Task SaveName(string owner,string name)
    {
        if(await db.Set<Account>().Where(x=>x.Owner==owner).ExecuteUpdateAsync(s=>s.SetProperty(a=>a.DisplayName,name))!=1)
            throw new Rule("missing",404);
    }
    public async Task Register(Account account)
    {
        db.Add(account);
        try { await db.SaveChangesAsync(); }
        catch(DbUpdateException e) when(e.InnerException is PostgresException {SqlState:"23505"})
        { throw new Rule("registrationFailed",409); }
    }
    public async Task AddSession(LoginSession session)
    {
        await db.Set<LoginSession>().Where(s=>s.Expires<=DateTime.UtcNow).ExecuteDeleteAsync();
        db.Add(session);
        await db.SaveChangesAsync();
    }
    public async Task<LoginSession?> Rotate(string previous,string replacement)
    {
        var changed = await db.Set<LoginSession>().Where(s=>s.RefreshHash==previous && s.Expires>DateTime.UtcNow)
            .ExecuteUpdateAsync(set=>set.SetProperty(s=>s.RefreshHash,replacement));
        return changed == 1 ? await db.Set<LoginSession>().SingleOrDefaultAsync(s=>s.RefreshHash==replacement) : null;
    }
    public Task<Account?> Resolve(Guid sessionId,Guid accountId) =>
        db.Set<Account>().SingleOrDefaultAsync(a=>a.Id==accountId && db.Set<LoginSession>()
            .Any(s=>s.AccountId==a.Id && s.Id==sessionId && s.Expires>DateTime.UtcNow));
    public async Task Revoke(string tokenHash) =>
        await db.Set<LoginSession>().Where(s=>s.RefreshHash==tokenHash).ExecuteDeleteAsync();
}

public sealed class ProviderBudget(Database db, int daily, int perMeeting):IProviderBudget
{
    public int PerMeeting => perMeeting;
    public async Task<int> Remaining()
    {
        var day=DateOnly.FromDateTime(DateTime.UtcNow);
        return Math.Max(0,daily - await db.Set<ProviderDay>().Where(x=>x.Day==day).Select(x=>x.Calls).SingleOrDefaultAsync());
    }
    public async Task Reserve(int calls)
    {
        if(calls<1 || calls>perMeeting)throw new Rule("paidLength",422);
        if(calls>daily)throw new Rule("dailyBudget",429);
        var day=DateOnly.FromDateTime(DateTime.UtcNow);
        var changed=await db.Database.ExecuteSqlInterpolatedAsync($"""
            INSERT INTO "ProviderDay" ("Day","Calls") VALUES ({day},{calls})
            ON CONFLICT ("Day") DO UPDATE SET "Calls"="ProviderDay"."Calls"+EXCLUDED."Calls"
            WHERE "ProviderDay"."Calls"+EXCLUDED."Calls"<={daily}
            """);
        if(changed!=1)throw new Rule("dailyBudget",429);
    }
}
