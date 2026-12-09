using System.Data;
using EventFlow.Data;
using EventFlow.DTOs;
using EventFlow.Models;
using EventFlow.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace EventFlow.Controllers;

[ApiController]
[Authorize]
[Route("api/registrations")]
public class RegistrationsController(AppDbContext db, ActivityLogger log, CertificateService certificates) : ControllerBase
{
    /// <summary>Register the current participant for an event.</summary>
    [Authorize(Roles = nameof(UserRole.Participant))]
    [HttpPost("events/{eventId:int}")]
    public async Task<IActionResult> Register(int eventId)
    {
        var userId = User.GetUserId();
        // Serializable so two simultaneous sign-ups can't both take the last seat.
        await using var tx = await db.Database.BeginTransactionAsync(IsolationLevel.Serializable);

        var e = await db.Events.FirstOrDefaultAsync(x => x.Id == eventId);
        if (e is null || e.Status != EventStatus.Approved) return NotFound(new { message = "Event not found." });
        if (e.StartDate <= DateTime.UtcNow) return BadRequest(new { message = "Registration is closed: this event has already started." });

        var existing = await db.Registrations.FirstOrDefaultAsync(r => r.EventId == eventId && r.UserId == userId);
        if (existing?.Status == RegistrationStatus.Registered)
            return Conflict(new { message = "You are already registered for this event." });

        var active = await db.Registrations.CountAsync(r => r.EventId == eventId && r.Status == RegistrationStatus.Registered);
        if (active >= e.Capacity) return Conflict(new { message = "Sorry, this event is full." });

        if (existing is null)
        {
            existing = new Registration { EventId = eventId, UserId = userId };
            db.Registrations.Add(existing);
        }
        else
        {
            // Re-registering after a cancellation re-activates the old row.
            existing.Status = RegistrationStatus.Registered;
            existing.RegisteredAt = DateTime.UtcNow;
            existing.CancelledAt = null;
        }
        log.Log(userId, "Registration.Created", e.Title, eventId);
        await db.SaveChangesAsync();
        await tx.CommitAsync();
        return Ok(new { registrationId = existing.Id });
    }

    /// <summary>Cancel one of the current user's registrations (only before the event starts).</summary>
    [HttpPost("{id:int}/cancel")]
    public async Task<IActionResult> Cancel(int id)
    {
        var r = await db.Registrations.Include(x => x.Event).FirstOrDefaultAsync(x => x.Id == id);
        if (r is null || r.UserId != User.GetUserId()) return NotFound();
        if (r.Status == RegistrationStatus.Cancelled) return BadRequest(new { message = "This registration is already cancelled." });
        if (r.Event.StartDate <= DateTime.UtcNow) return BadRequest(new { message = "You can't cancel after the event has started." });

        r.Status = RegistrationStatus.Cancelled;
        r.CancelledAt = DateTime.UtcNow;
        log.Log(r.UserId, "Registration.Cancelled", r.Event.Title, r.EventId);
        await db.SaveChangesAsync();
        return NoContent();
    }

    /// <summary>The current user's registration history.</summary>
    [HttpGet("mine")]
    public async Task<IEnumerable<RegistrationHistoryDto>> Mine()
    {
        var uid = User.GetUserId();
        return await db.Registrations.Where(r => r.UserId == uid)
            .OrderByDescending(r => r.Event.StartDate)
            .Select(r => new RegistrationHistoryDto(r.Id, r.EventId, r.Event.Title, r.Event.Venue, r.Event.StartDate, r.Event.EndDate,
                r.Event.Status, r.Status, r.RegisteredAt, r.CancelledAt, r.Attended, r.CertificateCode != null))
            .ToListAsync();
    }

    /// <summary>Download a participation certificate (PDF). Available to the participant, the event's organizer and admins.</summary>
    [HttpGet("{id:int}/certificate")]
    public async Task<IActionResult> Certificate(int id)
    {
        var r = await db.Registrations.Include(x => x.User).Include(x => x.Event).ThenInclude(e => e.Organizer)
            .FirstOrDefaultAsync(x => x.Id == id);
        if (r is null) return NotFound();

        var uid = User.GetUserId();
        var allowed = r.UserId == uid || r.Event.OrganizerId == uid || User.IsInRoleEnum(UserRole.Admin);
        if (!allowed) return NotFound();
        if (r.CertificateCode is null || r.CertificateIssuedAt is null)
            return BadRequest(new { message = "No certificate has been issued for this registration yet." });

        var pdf = certificates.Generate(new CertificateData(r.User.FullName, r.Event.Title, r.Event.Venue,
            r.Event.StartDate, r.Event.EndDate, r.Event.Organizer.FullName, r.CertificateCode, r.CertificateIssuedAt.Value));
        return File(pdf, "application/pdf", $"certificate-{r.CertificateCode}.pdf");
    }
}
