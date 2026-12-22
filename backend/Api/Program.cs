using System.Security.Cryptography;
using Stenory.Api;
using System.Threading.RateLimiting;
using Microsoft.AspNetCore.RateLimiting;
using Microsoft.EntityFrameworkCore;
using Stenory.Application;
using Stenory.Domain;
using Stenory.Infrastructure;

var builder = WebApplication.CreateBuilder(args);
var cfg = builder.Configuration;
builder.WebHost.ConfigureKestrel(o => o.Limits.MaxRequestBodySize = 1_000_000);
builder.Services.AddScoped<WorkspaceOwner>();
builder.Services.AddScoped<IAccounts,AccountStore>();
builder.Services.AddSingleton<IPasswords,Passwords>();
builder.Services.AddScoped<Accounts>();
builder.Services.AddScoped<Sessions>();
builder.Services.AddDataProtection();
builder.Services.AddScoped<GuestTrials>();
builder.Services.AddScoped<Guest>();
builder.Services.AddHostedService<GuestCleanup>();
builder.Services.AddScoped<IProviderBudget>(p=>new ProviderBudget(p.GetRequiredService<Database>(),
    cfg.GetValue("Limits:ProviderCallsPerDay",5),cfg.GetValue("Limits:ProviderCallsPerMeeting",1)));
builder.Services.AddDbContext<Database>(o => o.UseNpgsql(cfg.GetConnectionString("Stenory") ?? "Host=127.0.0.1;Port=15487;Database=stenory;Username=stenory"));
builder.Services.AddScoped<IStore>(p => p.GetRequiredService<Database>());
builder.Services.AddScoped<Workspace>();
builder.Services.AddSingleton(new Limits(cfg.GetValue("Limits:MaxChars", 40000), cfg.GetValue("Limits:Monthly", 5)));
builder.Services.AddHttpClient("reg", c =>
{
    c.BaseAddress = new Uri("https://ai.reg.cloud/v1/");
    c.Timeout = TimeSpan.FromSeconds(cfg.GetValue("Ai:TimeoutSeconds", 75));
    c.MaxResponseContentBufferSize = 1_000_000;
}).ConfigurePrimaryHttpMessageHandler(() => new HttpClientHandler { AllowAutoRedirect = false });
builder.Services.AddScoped<IAnalyzer>(p =>
{
    var local = builder.Environment.IsDevelopment()
        ? Stenory.Api.LocalAiSettings.Read(Path.GetFullPath("../../.env", builder.Environment.ContentRootPath))
        : null;
    var key = local?.Key ?? cfg["Ai:ApiKey"];
    var model = local?.Model ?? cfg["Ai:Model"];
    return new RegAnalyzer(p.GetRequiredService<IHttpClientFactory>().CreateClient("reg"), key, model ?? "", p.GetRequiredService<IProviderBudget>());
});
builder.Services.AddRateLimiter(o =>
{
    foreach (var name in new[]{"auth","refresh"})
        o.AddPolicy(name, ctx=>RateLimitPartition.GetFixedWindowLimiter(ctx.Connection.RemoteIpAddress?.ToString()??"local",
            _=>new FixedWindowRateLimiterOptions {PermitLimit=name=="auth"?10:60, Window=TimeSpan.FromMinutes(1), QueueLimit=0}));
    o.RejectionStatusCode = 429;
    o.AddFixedWindowLimiter("ai", x => { x.PermitLimit = cfg.GetValue("Limits:CallsPerMinute", 5); x.Window = TimeSpan.FromMinutes(1); x.QueueLimit = 0; });
});
var app = builder.Build();
if (!EF.IsDesignTime)
{
    await using var scope = app.Services.CreateAsyncScope();
    var db = scope.ServiceProvider.GetRequiredService<Database>();
    await db.Database.MigrateAsync();
    await db.Recover();
}
app.MapGet("/health", () => new { status = "ok" });
// Opt in only behind a proxy that OVERWRITES X-Real-IP and isolates the API.
if (System.Net.IPAddress.TryParse(cfg["Guest:TrustedProxy"], out var proxy))
{
    var forwarded = new ForwardedHeadersOptions {
        ForwardedHeaders = Microsoft.AspNetCore.HttpOverrides.ForwardedHeaders.XForwardedFor,
        ForwardedForHeaderName = "X-Real-IP", ForwardLimit = 1
    };
    forwarded.KnownIPNetworks.Clear();
    forwarded.KnownProxies.Clear();
    forwarded.KnownProxies.Add(proxy);
    app.UseForwardedHeaders(forwarded);
}
app.UseRateLimiter();
// This MVP runs one API instance. Serialize writes per account, including quota reservations.
var gates = Enumerable.Range(0, 128).Select(_ => new SemaphoreSlim(1, 1)).ToArray();
app.Use(async (ctx, next) =>
{
    if (!ctx.Request.Path.StartsWithSegments("/api")) { await next(); return; }
    ctx.Response.Headers.CacheControl = "no-store";
    if (ctx.Request.Headers["X-Stenory"] != "1") { ctx.Response.StatusCode = 403; return; }
    if (ctx.Request.Headers["Sec-Fetch-Site"] is var site && site.Count>0 && site!="same-origin" && site!="none")
    { ctx.Response.StatusCode=403; return; }
    SemaphoreSlim? gate=null;
    try
    {
        if(!ctx.Request.Path.StartsWithSegments("/api/auth"))
        {
            var account=await ctx.RequestServices.GetRequiredService<Sessions>().Current(ctx) ?? throw new Rule("signedOut",401);
            ctx.RequestServices.GetRequiredService<WorkspaceOwner>().Id=account.Owner;
            if(ctx.Request.Headers.TryGetValue("X-Profile",out var profile) && profile!=account.Owner[..12])
                throw new Rule("signedOut",401);
            ctx.Items["email"]=account.Email;
            ctx.Items["displayName"]=account.DisplayName;
            if(!HttpMethods.IsGet(ctx.Request.Method))
            {
                var selected=gates[account.Id.ToByteArray()[0]%gates.Length];
                await selected.WaitAsync(ctx.RequestAborted);
                gate=selected;
            }
        }
        await next();
    }
    catch (Rule e) { ctx.Response.StatusCode = e.Status; await ctx.Response.WriteAsJsonAsync(new { error = e.Message }); }
    catch (Exception e) when (!ctx.Response.HasStarted)
    {
        app.Logger.LogError("Request failed: {ErrorType}", e.GetType().Name);
        ctx.Response.StatusCode = 500; await ctx.Response.WriteAsJsonAsync(new { error = "unavailable" });
    }
    finally { gate?.Release(); }
});
var api = app.MapGroup("/api");
api.MapAccounts();
api.MapPost("/auth/demo", (HttpContext ctx, Guest guest) => guest.Open(ctx)).RequireRateLimiting("refresh");
api.MapPost("/auth/demo/analyze", (GuestText input, HttpContext ctx, Guest guest) =>
    guest.Analyze(ctx, input)).RequireRateLimiting("ai");
api.MapPatch("/profile", async (ProfileInput input, Accounts accounts, IStore store) =>
    new { displayName=await accounts.Rename(store.Owner,input) });
api.MapGet("/workspace", async (Workspace w,HttpContext ctx,IProviderBudget budget) =>
    (await w.Read()) with { Email=(string?)ctx.Items["email"], DisplayName=(string?)ctx.Items["displayName"], CallsLeft=await budget.Remaining(), CallLimit=budget.PerMeeting });
api.MapGet("/usage", (Workspace w) => w.Usage());
api.MapGet("/meetings", async (IStore s) => (await s.Meetings()).Select(MeetingView.From));
api.MapGet("/meetings/{id:guid}", async (Guid id, Workspace w) => MeetingView.From(await w.Meeting(id)));
api.MapPost("/meetings", (Input input, Workspace w) => w.Record(input));
api.MapPost("/meetings/analyze", (Input input, Workspace w) => w.Analyze(input)).RequireRateLimiting("ai");
api.MapPost("/meetings/{id:guid}/retry", (Guid id, Input input, Workspace w) => w.Analyze(input, id)).RequireRateLimiting("ai");
api.MapPatch("/meetings/{id:guid}", (Guid id, Changes patch, Workspace w) => w.Change(id, patch));
api.MapDelete("/meetings/{id:guid}", async (Guid id, Workspace w) => { await w.DeleteMeeting(id); return Results.NoContent(); });
api.MapGet("/tasks", async (IStore s) => (await s.Tasks()).Select(TaskView.From));
api.MapPost("/meetings/{id:guid}/tasks", (Guid id, ItemInput item, Workspace w) => w.SaveItem(item, meetingId: id));
api.MapPost("/meetings/{id:guid}/tasks/confirm", async (Guid id, Workspace w) => { await w.Confirm(id); return Results.NoContent(); });
api.MapPatch("/tasks/{id:guid}", (Guid id, ItemInput item, Workspace w) => w.SaveItem(item, id: id));
api.MapDelete("/tasks/{id:guid}", async (Guid id, Workspace w) => { await w.DeleteTask(id); return Results.NoContent(); });
app.Run();
public partial class Program { }
