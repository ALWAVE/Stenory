namespace Stenory.Api;

// Restrict the local configuration to two fields. Never expose the database
// password or the AI key through a configuration endpoint.
public sealed class LocalAiSettings
{
    public string? Key { get; private set; }
    public string? Model { get; private set; }

    public static LocalAiSettings Read(string file)
    {
        var settings = new LocalAiSettings();
        try
        {
            foreach (var line in File.ReadLines(file))
            {
                var separator = line.IndexOf('=');
                if (separator <= 0) continue;
                var name = line[..separator].Trim();
                if (name is not ("API_KEY" or "AI_MODEL")) continue;
                var value = line[(separator + 1)..].Trim();
                if (value.Length >= 2 && value[0] is '\'' or '"' && value[^1] == value[0])
                    value = value[1..^1].Trim();
                if (name == "API_KEY") settings.Key = value;
                else settings.Model = value;
            }
        }
        catch (IOException) { return new LocalAiSettings(); }
        catch (UnauthorizedAccessException) { return new LocalAiSettings(); }
        return settings;
    }
}
