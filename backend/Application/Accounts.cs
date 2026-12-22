using System.Net.Mail;
using Stenory.Domain;
namespace Stenory.Application;

public record Credentials(string Email, string Password, Guid? GuestMeetingId = null);
public record ProfileInput(string Name);
public interface IAccounts
{
    Task<Account?> Find(string email);
    Task Register(Account account);
    Task SaveName(string owner,string name);
    Task AddSession(LoginSession session);
    Task<LoginSession?> Rotate(string previous, string replacement);
    Task<Account?> Resolve(Guid sessionId, Guid accountId);
    Task Revoke(string tokenHash);
}
public interface IPasswords
{
    string Hash(Account account, string password);
    bool Valid(Account? account, string password);
}
public sealed class Accounts(IAccounts store, IPasswords passwords)
{
    public async Task<string> Rename(string owner, ProfileInput input)
    {
        var name = input.Name?.Trim();
        if (name is not {Length: > 0 and <= 48} || name.Any(char.IsControl) ||
            !name.Any(char.IsLetter) || name.Any(c=>c is >= '\u202A' and <= '\u202E' or >= '\u2066' and <= '\u2069'))
            throw new Rule("invalidName");
        await store.SaveName(owner,name);
        return name;
    }
    public async Task<Account> Authenticate(Credentials input, bool register)
    {
        var email = input.Email?.Trim().ToLowerInvariant();
        if (email is not {Length: > 3 and <= 254} || !MailAddress.TryCreate(email, out var address) ||
            address.Address != email || !address.Host.Contains('.') ||
            input.Password is not {Length: >= 12 and <= 128} || string.IsNullOrWhiteSpace(input.Password))
            throw new Rule("accountInput");
        var existing = await store.Find(email);
        if (!register)
        {
            if (!passwords.Valid(existing, input.Password) || existing == null) throw new Rule("loginFailed",401);
            return existing;
        }
        var account = new Account { Email = email, Owner = Guid.NewGuid().ToString("N") };
        account.PasswordHash = passwords.Hash(account,input.Password);
        if (existing != null) throw new Rule("registrationFailed",409);
        await store.Register(account);
        return account;
    }
}
public interface IProviderBudget
{
    Task Reserve(int calls);
    Task<int> Remaining();
    int PerMeeting { get; }
}
