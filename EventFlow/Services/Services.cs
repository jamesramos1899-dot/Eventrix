using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;
using System.Text;
using EventFlow.Data;
using EventFlow.DTOs;
using EventFlow.Models;
using Microsoft.IdentityModel.Tokens;

namespace EventFlow.Services;

public class JwtOptions
{
    public string Key { get; set; } = "";
    public string Issuer { get; set; } = "EventFlow";
    public string Audience { get; set; } = "EventFlowClient";
    public int ExpiryMinutes { get; set; } = 480;
}

public class TokenService(Microsoft.Extensions.Options.IOptions<JwtOptions> options)
{
    private readonly JwtOptions _opt = options.Value;

    public AuthResponse CreateToken(User user)
    {
        var expires = DateTime.UtcNow.AddMinutes(_opt.ExpiryMinutes);
        var claims = new[]
        {
            new Claim(JwtRegisteredClaimNames.Sub, user.Id.ToString()),
            new Claim(ClaimTypes.NameIdentifier, user.Id.ToString()),
            new Claim(ClaimTypes.Name, user.FullName),
            new Claim(ClaimTypes.Email, user.Email),
            new Claim(ClaimTypes.Role, user.Role.ToString()),
        };
        var creds = new SigningCredentials(new SymmetricSecurityKey(Encoding.UTF8.GetBytes(_opt.Key)), SecurityAlgorithms.HmacSha256);
        var token = new JwtSecurityToken(_opt.Issuer, _opt.Audience, claims, expires: expires, signingCredentials: creds);
        return new AuthResponse(new JwtSecurityTokenHandler().WriteToken(token), expires, user.ToDto());
    }
}

public class ActivityLogger(AppDbContext db)
{
    /// <summary>Adds a log entry to the context; it is saved with the caller's next SaveChanges.</summary>
    public void Log(int? userId, string action, string? details = null, int? eventId = null) =>
        db.ActivityLogs.Add(new ActivityLog { UserId = userId, Action = action, Details = details, EventId = eventId });
}

public static class Mapping
{
    public static UserDto ToDto(this User u) => new(u.Id, u.FullName, u.Email, u.Role, u.IsActive, u.CreatedAt);

    public static int GetUserId(this ClaimsPrincipal p) =>
        int.Parse(p.FindFirstValue(ClaimTypes.NameIdentifier) ?? throw new UnauthorizedAccessException());

    public static bool IsInRoleEnum(this ClaimsPrincipal p, UserRole role) => p.IsInRole(role.ToString());
}
