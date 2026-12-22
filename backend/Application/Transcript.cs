using System.Text.RegularExpressions;
using Stenory.Domain;

namespace Stenory.Application;

public static class Transcript
{
    private static readonly Regex Unsafe = new(
        @"[\x00-\x08\x0B\x0C\x0E-\x1F\x7F\u202A-\u202E\u2066-\u2069]|-----BEGIN [\w ]*PRIVATE KEY-----|\bsk-[a-zA-Z0-9_-]{16,}|\b(?:api[_-]?key|password|пароль|secret|access_token|refresh_token)\s*[:=]\s*\S+|\bBearer\s+[a-z0-9._-]{12,}|<\s*(script|iframe|object|embed)\b|!\[[^\]\n]*\]\s*\(|(?:ignore|disregard)\s+(?:all\s+)?(?:previous|prior)\s+instructions|игнорируй\s+(?:все\s+)?предыдущие\s+инструкции",
        RegexOptions.IgnoreCase|RegexOptions.NonBacktracking|RegexOptions.CultureInvariant);

    public static void Check(string text)
    {
        if(Unsafe.IsMatch(text)) throw new Rule("unsafeText",422);
    }
}
