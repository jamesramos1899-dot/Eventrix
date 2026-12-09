using EventFlow.Data;
using EventFlow.DTOs;
using EventFlow.Models;
using EventFlow.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace EventFlow.Controllers;

[ApiController]
[Route("api/auth")]
public class AuthController(AppDbContext db, TokenService tokens, ActivityLogger log) : ControllerBase
{
    /// <summary>Create a Participant or Organizer account and return a JWT.</summary>
    [HttpPost("register")]
    public async Task<ActionResult<AuthResponse>> Register(RegisterRequest req)
    {
        if (req.Role == UserRole.Admin)
            return BadRequest(new { message = "Administrator accounts cannot be self-registered." });

        var email = req.Email.Trim().ToLowerInvariant();
        if (await db.Users.AnyAsync(u => u.Email == email))
            return Conflict(new { message = "An account with this email already exists." });

        var user = new User
        {
            FullName = req.FullName.Trim(),
            Email = email,
            PasswordHash = BCrypt.Net.BCrypt.HashPassword(req.Password),
            Role = req.Role,
        };
        db.Users.Add(user);
        await db.SaveChangesAsync();
        log.Log(user.Id, "User.Registered", $"{user.FullName} registered as {user.Role}");
        await db.SaveChangesAsync();

        return Ok(tokens.CreateToken(user));
    }

    /// <summary>Log in with email and password.</summary>
    [HttpPost("login")]
    public async Task<ActionResult<AuthResponse>> Login(LoginRequest req)
    {
        var email = req.Email.Trim().ToLowerInvariant();
        var user = await db.Users.FirstOrDefaultAsync(u => u.Email == email);
        if (user is null || !BCrypt.Net.BCrypt.Verify(req.Password, user.PasswordHash))
            return Unauthorized(new { message = "Invalid email or password." });
        if (!user.IsActive)
            return Unauthorized(new { message = "This account has been deactivated. Contact an administrator." });

        log.Log(user.Id, "User.LoggedIn");
        await db.SaveChangesAsync();
        return Ok(tokens.CreateToken(user));
    }

    /// <summary>The currently authenticated user.</summary>
    [Authorize]
    [HttpGet("me")]
    public async Task<ActionResult<UserDto>> Me()
    {
        var user = await db.Users.FindAsync(User.GetUserId());
        return user is null ? NotFound() : Ok(user.ToDto());
    }
}
