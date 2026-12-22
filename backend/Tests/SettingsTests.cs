using Stenory.Api;
using Xunit;

namespace Stenory.Tests;

public class SettingsTests
{
    [Fact]
    public void ReadsCurrentKeyAndModelWithoutRestart()
    {
        var path = Path.GetTempFileName();
        try
        {
            File.WriteAllText(path, "POSTGRES_PASSWORD=test\nAPI_KEY=\nAI_MODEL=deepseek-v4-flash");
            Assert.Equal("", LocalAiSettings.Read(path).Key);
            File.WriteAllText(path, "# API_KEY=ignore\nAPI_KEY = \"fake=only\"\nAI_MODEL=deepseek-v4-flash");
            var settings = LocalAiSettings.Read(path);
            Assert.Equal("fake=only", settings.Key);
            Assert.Equal("deepseek-v4-flash", settings.Model);
            File.WriteAllText(path, "API_KEY=changed");
            Assert.Equal("changed", LocalAiSettings.Read(path).Key);
        }
        finally { File.Delete(path); }
    }
}
