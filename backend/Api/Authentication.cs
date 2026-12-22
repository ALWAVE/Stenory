using Microsoft.AspNetCore.Identity;
using Microsoft.Extensions.Options;
using Microsoft.IdentityModel.JsonWebTokens;
using Microsoft.IdentityModel.Tokens;
using System.Security.Cryptography;
using System.Text;
using Stenory.Application;
using Stenory.Domain;
using Stenory.Infrastructure;

namespace Stenory.Api;

public sealed class Passwords : IPasswords
{
    private readonly PasswordHasher<Account> hasher = new(Options.Create(new PasswordHasherOptions { IterationCount = 220000 }));
    private readonly Account dummy = new() { Email="", Owner="" };
    public Passwords() => dummy.PasswordHash = Hash(dummy, Convert.ToHexString(RandomNumberGenerator.GetBytes(32)));
    public string Hash(Account user,string password) => hasher.HashPassword(user,password);
    public bool Valid(Account? account,string password)
    {
        var user = account ?? dummy;
        return hasher.VerifyHashedPassword(user,user.PasswordHash,password)!=PasswordVerificationResult.Failed && account!=null;
    }
}

public sealed class Sessions(IAccounts store)
{
    // One instance. Restart invalidates access JWTs. Database-backed refresh sessions survive.
    private static readonly SymmetricSecurityKey Key = new(RandomNumberGenerator.GetBytes(64));
    private const string Issuer="stenory-api", Audience="stenory-web", Access="stenory.access", Refresh="stenory.refresh";
    private static readonly JsonWebTokenHandler Jwt = new() { MapInboundClaims=false };
    private static string RandomToken()=>Convert.ToHexString(RandomNumberGenerator.GetBytes(32));
    private static string Hash(string token)=>Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(token)));

    internal static CookieOptions Cookie(HttpContext ctx,string path,DateTime expires) => new(){
        HttpOnly=true, Secure=ctx.Request.IsHttps || !ctx.RequestServices.GetRequiredService<IHostEnvironment>().IsDevelopment() &&
            !ctx.RequestServices.GetRequiredService<IHostEnvironment>().IsEnvironment("Testing"),
        SameSite=SameSiteMode.Strict, Path=path, Expires=expires
    };
    public async Task<Account?> Current(HttpContext ctx)
    {
        if(ctx.Request.Cookies[Access] is not {Length:>0 and <4096} token)return null;
        var check=await Jwt.ValidateTokenAsync(token,new TokenValidationParameters{
            ValidIssuer=Issuer, ValidAudience=Audience, IssuerSigningKey=Key, ValidateIssuerSigningKey=true,
            ValidateIssuer=true, ValidateAudience=true, ValidateLifetime=true, RequireExpirationTime=true,
            RequireSignedTokens=true, ValidAlgorithms=[SecurityAlgorithms.HmacSha256], ClockSkew=TimeSpan.Zero
        });
        if(!check.IsValid || !Guid.TryParse(check.ClaimsIdentity.FindFirst("sub")?.Value,out var user) ||
           !Guid.TryParse(check.ClaimsIdentity.FindFirst("sid")?.Value,out var session))return null;
        return await store.Resolve(session,user);
    }
    private static void Issue(HttpContext ctx, LoginSession session,string raw)
    {
        var expires=DateTime.UtcNow.AddMinutes(10);
        var token=Jwt.CreateToken(new SecurityTokenDescriptor{
            Issuer=Issuer,Audience=Audience,Expires=expires,
            Claims=new Dictionary<string,object>{{"sub",session.AccountId.ToString()},{"sid",session.Id.ToString()},{"jti",Guid.NewGuid().ToString()}},
            SigningCredentials=new SigningCredentials(Key,SecurityAlgorithms.HmacSha256)
        });
        ctx.Response.Cookies.Append(Access,token,Cookie(ctx,"/api",expires));
        ctx.Response.Cookies.Append(Refresh,raw,Cookie(ctx,"/api/auth",session.Expires));
    }
    public async Task Start(HttpContext ctx,Account account)
    {
        await Logout(ctx);
        var raw=RandomToken();
        var session=new LoginSession {AccountId=account.Id, RefreshHash=Hash(raw)};
        await store.AddSession(session);
        Issue(ctx,session,raw);
    }
    public async Task RefreshSession(HttpContext ctx)
    {
        if(ctx.Request.Cookies[Refresh] is not {Length:64} previous)throw new Rule("signedOut",401);
        var raw=RandomToken();
        var session=await store.Rotate(Hash(previous),Hash(raw)) ?? throw new Rule("signedOut",401);
        Issue(ctx,session,raw);
    }
    public async Task Logout(HttpContext ctx)
    {
        if(ctx.Request.Cookies[Refresh] is {Length:64} raw)await store.Revoke(Hash(raw));
        ctx.Response.Cookies.Delete(Access,new CookieOptions{Path="/api"});
        ctx.Response.Cookies.Delete(Refresh,new CookieOptions{Path="/api/auth"});
    }
}

public static class Authentication
{
    public static void MapAccounts(this RouteGroupBuilder api)
    {
        var routes=api.MapGroup("/auth");
        foreach(var register in new[]{true,false})
        {
            routes.MapPost(register?"/register":"/login", async (Credentials data,HttpContext ctx,Accounts accounts,Sessions sessions,Guest guest,Database db)=>{
                await using var tx = register ? await db.Database.BeginTransactionAsync() : null;
                var user=await accounts.Authenticate(data,register);
                var meetingId = register ? await guest.Transfer(ctx,user.Owner,data.GuestMeetingId) : null;
                await sessions.Start(ctx,user);
                if (tx != null) await tx.CommitAsync();
                return meetingId != null ? Results.Ok(new { meetingId }) : Results.NoContent();
            }).RequireRateLimiting("auth");
        }
        routes.MapPost("/refresh",async (HttpContext ctx,Sessions sessions)=>{
            await sessions.RefreshSession(ctx);
            return Results.NoContent();
        }).RequireRateLimiting("refresh");
        routes.MapPost("/logout",async (HttpContext ctx,Sessions sessions)=>{
            await sessions.Logout(ctx);
            return Results.NoContent();
        });
    }
}
