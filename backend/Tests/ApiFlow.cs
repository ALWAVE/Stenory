using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.AspNetCore.Hosting;
using Microsoft.Extensions.DependencyInjection;
using Stenory.Application;
using Stenory.Infrastructure;
using System.Net;
using System.Net.Http.Json;
using Xunit;

namespace Stenory.Tests;

public class ApiFlow
{
    private sealed class Provider : HttpMessageHandler
    {
        public int Calls;
        protected override Task<HttpResponseMessage> SendAsync(HttpRequestMessage req, CancellationToken ct)
        {
            Assert.Equal("https://ai.reg.cloud/v1/chat/completions", req.RequestUri!.AbsoluteUri);
            Assert.Equal("test-only", req.Headers.Authorization?.Parameter);
            var valid = """{"title":"Релиз","summary":"Релиз в пятницу","speakers":["Анна"],"tags":[],"keyDecisions":["Выпустить релиз"],"openQuestions":[],"tasks":[{"title":"Проверить сборку","assignee":"Анна","deadlineText":"в пятницу","dueDate":null}]}""";
            var content = Interlocked.Increment(ref Calls) == 1 ? "{invalid" : valid;
            return Task.FromResult(new HttpResponseMessage(HttpStatusCode.OK)
            {
                Content = JsonContent.Create(new { choices = new[] { new { message = new { content } } }, usage = new { total_tokens = 78 } })
            });
        }
    }

    private sealed class PostgreSqlFactAttribute : FactAttribute
    {
        public PostgreSqlFactAttribute()
        {
            if (string.IsNullOrEmpty(Environment.GetEnvironmentVariable("STENORY_TEST_DB")))
                Skip = "Run backend/Test.ps1 to provision an isolated test database.";
        }
    }
    [PostgreSqlFact]
    public async Task AnalyzeRetryConfirmAndDelete()
    {
        var url = Environment.GetEnvironmentVariable("STENORY_TEST_DB");
        Assert.False(string.IsNullOrEmpty(url), "Use backend/Test.ps1 to run the API test with an isolated PostgreSQL container.");
        await using var app = new WebApplicationFactory<Program>().WithWebHostBuilder(b =>
        {
            b.UseEnvironment("Testing");
            b.UseSetting("ConnectionStrings:Stenory", url);
            b.UseSetting("Ai:ApiKey", "test-only");
            b.UseSetting("Ai:Model", "test");
            b.UseSetting("Limits:CallsPerMinute","30");
            b.ConfigureServices(s => s.AddHttpClient("reg").ConfigurePrimaryHttpMessageHandler(() => new Provider()));
        });
        using var c = app.CreateClient();
        c.DefaultRequestHeaders.Add("X-Stenory", "1");
        Assert.Equal(HttpStatusCode.Unauthorized,(await c.GetAsync("/api/workspace")).StatusCode);
        var credentials = new { email = "test@example.org", password = Guid.NewGuid().ToString() };
        (await c.PostAsJsonAsync("/api/auth/register",credentials)).EnsureSuccessStatusCode();
        var initial = await c.GetFromJsonAsync<Snapshot>("/api/workspace");
        Assert.True(initial!.AiReady);
        Assert.Equal(5,initial.Limit);
        Assert.Null(initial.DisplayName);
        Assert.Equal(HttpStatusCode.BadRequest,(await c.PatchAsJsonAsync("/api/profile",new{name="  "})).StatusCode);
        (await c.PatchAsJsonAsync("/api/profile",new{name=" Анна "})).EnsureSuccessStatusCode();
        using var other=app.CreateClient();
        other.DefaultRequestHeaders.Add("X-Stenory","1");
        (await other.PostAsJsonAsync("/api/auth/register",new {email="other@example.org", credentials.password})).EnsureSuccessStatusCode();
        var id = Guid.NewGuid();
        var input = new { id, transcript = "Анна проверит сборку в пятницу.", mode = "Max", language = "ru" };
        var first = await c.PostAsJsonAsync("/api/meetings/analyze", input);
        first.EnsureSuccessStatusCode();
        Assert.Equal("invalid", (await first.Content.ReadFromJsonAsync<MeetingView>())!.Error);
        Assert.Empty((await c.GetFromJsonAsync<Snapshot>("/api/workspace"))!.Requests);
        Assert.Empty((await c.GetFromJsonAsync<TaskView[]>("/api/tasks"))!);
        var retry = await c.PostAsJsonAsync($"/api/meetings/{id}/retry", input);
        retry.EnsureSuccessStatusCode();
        var m = await retry.Content.ReadFromJsonAsync<MeetingView>();
        Assert.Equal("Ready", m!.Status);
        Assert.Equal("Релиз", m.Title);
        Assert.Equal(HttpStatusCode.NotFound,(await other.GetAsync($"/api/meetings/{id}")).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound,(await other.DeleteAsync($"/api/meetings/{id}")).StatusCode);
        Assert.Equal(3,(await c.GetFromJsonAsync<Snapshot>("/api/workspace"))!.CallsLeft);
        Assert.Equal(HttpStatusCode.Conflict, (await c.PostAsJsonAsync($"/api/meetings/{id}/retry", input)).StatusCode);
        var snapshot = await c.GetFromJsonAsync<Snapshot>("/api/workspace");
        Assert.Single(snapshot!.Meetings);
        Assert.True(Assert.Single(snapshot.Tasks).Confirmed);
        Assert.Equal(78, snapshot.Tokens);
        Assert.Single(snapshot.Requests);
        Assert.Equal(1, snapshot.Processed);
        Assert.Equal("Анна",snapshot.DisplayName);
        Assert.Null((await other.GetFromJsonAsync<Snapshot>("/api/workspace"))!.DisplayName);
        Assert.Equal(2m,snapshot.MonthUsed);
        Assert.True(Assert.Single((await c.GetFromJsonAsync<TaskView[]>("/api/tasks"))!).Confirmed);
        (await c.PostAsync("/api/auth/refresh",null)).EnsureSuccessStatusCode();
        (await c.PostAsync("/api/auth/logout",null)).EnsureSuccessStatusCode();
        Assert.Equal(HttpStatusCode.Unauthorized,(await c.GetAsync("/api/workspace")).StatusCode);
        (await c.PostAsJsonAsync("/api/auth/login", credentials)).EnsureSuccessStatusCode();
        (await c.DeleteAsync($"/api/meetings/{id}")).EnsureSuccessStatusCode();
        Assert.Empty((await c.GetFromJsonAsync<TaskView[]>("/api/tasks"))!);
        async Task<MeetingView> Analyze(string text,string mode="Fast")
        {
            var response=await c.PostAsJsonAsync("/api/meetings/analyze",new{transcript=text,mode});
            return (await response.Content.ReadFromJsonAsync<MeetingView>())!;
        }
        var local=await c.PostAsJsonAsync("/api/meetings/analyze",new{transcript="Тест",mode="Local"});
        Assert.Equal(HttpStatusCode.BadRequest,local.StatusCode);
        Assert.Equal("paidLength",(await Analyze(new string('a',8100))).Error);
        var blocked=await c.PostAsJsonAsync("/api/meetings/analyze",new{transcript="API_KEY=test-placeholder",mode="Fast"});
        Assert.Equal(HttpStatusCode.UnprocessableEntity,blocked.StatusCode);
        Assert.Equal(3,(await c.GetFromJsonAsync<Snapshot>("/api/workspace"))!.CallsLeft);
        Assert.Equal("Ready",(await Analyze("Test 1","Hight")).Status);
        Assert.Equal(3.5m,(await c.GetFromJsonAsync<Snapshot>("/api/workspace"))!.MonthUsed);
        Assert.Equal(HttpStatusCode.TooManyRequests,(await c.PostAsJsonAsync("/api/meetings/analyze",new{transcript="Max",mode="Max"})).StatusCode);
        Assert.Equal("Ready",(await Analyze("Test 2","Hight")).Status);
        Assert.Equal(5m,(await c.GetFromJsonAsync<Snapshot>("/api/workspace"))!.MonthUsed);
        Assert.Equal(1,(await other.GetFromJsonAsync<Snapshot>("/api/workspace"))!.CallsLeft);
        (await other.PostAsJsonAsync("/api/meetings/analyze",new{transcript="Test 3",mode="Standart"})).EnsureSuccessStatusCode();
        Assert.Equal(1m,(await other.GetFromJsonAsync<Snapshot>("/api/workspace"))!.MonthUsed);
        var over=await other.PostAsJsonAsync("/api/meetings/analyze",new{transcript="Over",mode="Fast"});
        Assert.Equal("dailyBudget",(await over.Content.ReadFromJsonAsync<MeetingView>())!.Error);
        Assert.Equal(0,(await other.GetFromJsonAsync<Snapshot>("/api/workspace"))!.CallsLeft);
        await VerifyGuest(url!);
    }

    private static async Task VerifyGuest(string url)
    {
        var provider = new Provider { Calls = 1 };
        await using var app = new WebApplicationFactory<Program>().WithWebHostBuilder(b =>
        {
            b.UseEnvironment("Testing");
            b.UseSetting("ConnectionStrings:Stenory", url);
            b.UseSetting("Ai:ApiKey", "test-only");
            b.UseSetting("Ai:Model", "test");
            b.UseSetting("Limits:CallsPerMinute","30");
            b.UseSetting("Limits:ProviderCallsPerDay","10");
            b.ConfigureServices(s => s.AddHttpClient("reg").ConfigurePrimaryHttpMessageHandler(() => provider));
        });
        using var a = app.CreateClient();
        using var b = app.CreateClient();
        foreach (var client in new[] {a,b}) client.DefaultRequestHeaders.Add("X-Stenory","1");
        b.DefaultRequestHeaders.Add("X-Real-IP","203.0.113.1");
        const string path = "/api/auth/demo";
        async Task<TrialState> Open(HttpClient client) =>
            (await (await client.PostAsync(path,null)).Content.ReadFromJsonAsync<TrialState>())!;
        Task<HttpResponseMessage> Send(HttpClient client, string text = "Анна проверит сборку.") =>
            client.PostAsJsonAsync(path+"/analyze", new { transcript=text, mode="Fast", language="ru" });
        Assert.Equal(HttpStatusCode.Forbidden,(await Send(a)).StatusCode);
        Assert.Equal(2,(await Open(a)).Credits);
        Assert.Equal(2,(await Open(b)).Credits);
        Assert.Equal(HttpStatusCode.BadRequest,(await Send(a,"  ")).StatusCode);
        Assert.Equal(HttpStatusCode.UnprocessableEntity,(await Send(a,new string('x',8001))).StatusCode);
        Assert.Equal(1,provider.Calls);
        await Task.WhenAll(Send(a), Send(a));
        Assert.Equal(2,provider.Calls);
        var ready = await Open(a);
        Assert.Equal("Available",ready.Status);
        Assert.Equal(1,ready.Credits);
        Assert.Single(ready.Results);
        Assert.Equal(HttpStatusCode.TooManyRequests,(await a.PostAsJsonAsync(path+"/analyze",
            new { transcript="Ещё текст", mode="Max", previous=ready.LastId })).StatusCode);
        Assert.Equal("Blocked",(await Open(b)).Status);
        Assert.Empty((await (await Send(b)).Content.ReadFromJsonAsync<TrialState>())!.Results);
        Assert.Equal(2,provider.Calls);
        Assert.Equal(HttpStatusCode.Unauthorized,(await a.GetAsync("/api/workspace")).StatusCode);
        var data = new { email="guest@example.org",password=Guid.NewGuid().ToString(),guestMeetingId=ready.LastId };
        Assert.Equal(HttpStatusCode.Conflict,(await b.PostAsJsonAsync("/api/auth/register",data)).StatusCode);
        Assert.Equal(HttpStatusCode.Conflict,(await a.PostAsJsonAsync("/api/auth/register",new {email="test@example.org", data.password})).StatusCode);
        (await a.PostAsJsonAsync(path+"/analyze",new {transcript="Обсудили отчёт",mode="Fast",previous=ready.LastId})).EnsureSuccessStatusCode();
        var used=await Open(a);
        Assert.Equal(0,used.Credits);
        Assert.Equal(2,used.Results.Length);
        await a.PostAsJsonAsync(path+"/analyze",new {transcript="Ещё",mode="Fast",previous=used.LastId});
        Assert.Equal(3,provider.Calls);
        (await a.PostAsJsonAsync("/api/auth/register",data)).EnsureSuccessStatusCode();
        var result = (await a.GetFromJsonAsync<Snapshot>("/api/workspace"))!;
        Assert.Equal(2,result.Meetings.Length);
        Assert.Equal(2,result.Tasks.Length);
        foreach (var saved in result.Meetings)
        {
            var original=used.Results.Single(x=>x.MeetingId==saved.Id);
            Assert.Equal("Fast", saved.Mode);
            Assert.Equal(original.Transcript,saved.Transcript);
            Assert.Equal(original.Report.Summary,saved.Summary);
            Assert.Single(result.Tasks,x=>x.MeetingId==saved.Id);
        }
        Assert.Equal(0,result.MonthUsed);
        Assert.Equal("Used",(await Open(a)).Status);
        Assert.Empty((await Open(a)).Results);
        Assert.Equal(3,provider.Calls);
    }
}
