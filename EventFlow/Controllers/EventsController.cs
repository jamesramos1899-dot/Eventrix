using System.Text;
using EventFlow.Data;
using EventFlow.DTOs;
using EventFlow.Models;
using EventFlow.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace EventFlow.Controllers;

[ApiController]
[Route("api/events")]
public class EventsController(AppDbContext db, ActivityLogger log) : ControllerBase
{
    private const string OrganizerOrAdmin = $"{nameof(UserRole.Organizer)},{nameof(UserRole.Admin)}";

    internal static IQueryable<EventSummaryDto> ToSummary(IQueryable<Event> q) => q.Select(e => new EventSummaryDto(
        e.Id, e.Title, e.Venue, e.StartDate, e.EndDate, e.Capacity,
        e.Registrations.Count(r => r.Status == RegistrationStatus.Registered),
        e.Status, e.CategoryId, e.Category.Name, e.OrganizerId, e.Organizer.FullName));

    /// <summary>Browse approved events. Supports search, category and date filters, and paging.</summary>
    [HttpGet]
    public async Task<PagedResult<EventSummaryDto>> Browse(
        [FromQuery] string? search, [FromQuery] int? categoryId,
        [FromQuery] DateTime? from, [FromQuery] DateTime? to,
        [FromQuery] bool includePast = false, [FromQuery] bool onlyAvailable = false,
        [FromQuery] int page = 1, [FromQuery] int pageSize = 12)
    {
        page = Math.Max(1, page);
        pageSize = Math.Clamp(pageSize, 1, 100);
        var q = db.Events.Where(e => e.Status == EventStatus.Approved);

        if (!includePast) q = q.Where(e => e.EndDate >= DateTime.UtcNow);
        if (!string.IsNullOrWhiteSpace(search))
        {
            var s = search.Trim();
            q = q.Where(e => e.Title.Contains(s) || e.Description.Contains(s) || e.Venue.Contains(s));
        }
        if (categoryId is not null) q = q.Where(e => e.CategoryId == categoryId);
        if (from is not null) q = q.Where(e => e.StartDate >= from);
        if (to is not null) q = q.Where(e => e.StartDate < to.Value.Date.AddDays(1));
        if (onlyAvailable) q = q.Where(e => e.Registrations.Count(r => r.Status == RegistrationStatus.Registered) < e.Capacity);

        var total = await q.CountAsync();
        var items = await ToSummary(q.OrderBy(e => e.StartDate)).Skip((page - 1) * pageSize).Take(pageSize).ToListAsync();
        return new PagedResult<EventSummaryDto>(items, total, page, pageSize);
    }

    /// <summary>Event details. Non-approved events are visible only to their organizer and administrators.</summary>
    [HttpGet("{id:int}")]
    public async Task<ActionResult<EventDetailDto>> Get(int id)
    {
        var e = await db.Events.AsNoTracking()
            .Include(x => x.Category).Include(x => x.Organizer).Include(x => x.Sessions)
            .FirstOrDefaultAsync(x => x.Id == id);
        if (e is null) return NotFound();

        int? userId = User.Identity?.IsAuthenticated == true ? User.GetUserId() : null;
        if (e.Status != EventStatus.Approved && !CanManage(e)) return NotFound();

        var registered = await db.Registrations.CountAsync(r => r.EventId == id && r.Status == RegistrationStatus.Registered);
        MyRegistrationInfo? mine = null;
        if (userId is not null)
        {
            mine = await db.Registrations.Where(r => r.EventId == id && r.UserId == userId)
                .Select(r => new MyRegistrationInfo(r.Id, r.Status, r.Attended, r.CertificateCode != null))
                .FirstOrDefaultAsync();
        }

        return new EventDetailDto(e.Id, e.Title, e.Description, e.Venue, e.StartDate, e.EndDate, e.Capacity, registered,
            e.Status, e.ReviewNote, e.CategoryId, e.Category.Name, e.OrganizerId, e.Organizer.FullName, e.CreatedAt,
            e.Sessions.OrderBy(s => s.StartTime).Select(s => new SessionDto(s.Id, s.Title, s.Speaker, s.StartTime, s.EndTime)).ToList(),
            mine);
    }

    /// <summary>Events created by the current organizer (all statuses).</summary>
    [Authorize(Roles = OrganizerOrAdmin)]
    [HttpGet("mine")]
    public async Task<IEnumerable<EventSummaryDto>> Mine()
    {
        var uid = User.GetUserId();
        return await ToSummary(db.Events.Where(e => e.OrganizerId == uid).OrderByDescending(e => e.StartDate)).ToListAsync();
    }

    [Authorize(Roles = OrganizerOrAdmin)]
    [HttpPost]
    public async Task<ActionResult<EventDetailDto>> Create(EventRequest req)
    {
        if (await Validate(req, null) is { } error) return BadRequest(new { message = error });

        var e = new Event
        {
            OrganizerId = User.GetUserId(),
            // Events created by admins are trusted; organizer events wait for approval.
            Status = User.IsInRoleEnum(UserRole.Admin) ? EventStatus.Approved : EventStatus.Pending,
        };
        Apply(e, req);
        db.Events.Add(e);
        await db.SaveChangesAsync();
        log.Log(e.OrganizerId, "Event.Created", e.Title, e.Id);
        await db.SaveChangesAsync();
        return CreatedAtAction(nameof(Get), new { id = e.Id }, (await Get(e.Id)).Value);
    }

    [Authorize(Roles = OrganizerOrAdmin)]
    [HttpPut("{id:int}")]
    public async Task<ActionResult<EventDetailDto>> Update(int id, EventRequest req)
    {
        var e = await db.Events.Include(x => x.Sessions).FirstOrDefaultAsync(x => x.Id == id);
        if (e is null) return NotFound();
        if (!CanManage(e)) return Forbid();
        if (await Validate(req, id) is { } error) return BadRequest(new { message = error });

        db.EventSessions.RemoveRange(e.Sessions);
        e.Sessions.Clear();
        Apply(e, req);
        e.UpdatedAt = DateTime.UtcNow;
        // A rejected event goes back into the review queue once it's been revised.
        if (e.Status == EventStatus.Rejected) e.Status = EventStatus.Pending;

        log.Log(User.GetUserId(), "Event.Updated", e.Title, e.Id);
        await db.SaveChangesAsync();
        return (await Get(e.Id)).Value!;
    }

    [Authorize(Roles = OrganizerOrAdmin)]
    [HttpDelete("{id:int}")]
    public async Task<IActionResult> Delete(int id)
    {
        var e = await db.Events.FindAsync(id);
        if (e is null) return NotFound();
        if (!CanManage(e)) return Forbid();

        db.Events.Remove(e);
        log.Log(User.GetUserId(), "Event.Deleted", e.Title, id);
        await db.SaveChangesAsync();
        return NoContent();
    }

    // ---------------- Participants & attendance ----------------

    [Authorize(Roles = OrganizerOrAdmin)]
    [HttpGet("{id:int}/participants")]
    public async Task<ActionResult<IEnumerable<ParticipantDto>>> Participants(int id)
    {
        var e = await db.Events.FindAsync(id);
        if (e is null) return NotFound();
        if (!CanManage(e)) return Forbid();
        return Ok(await QueryParticipants(id).ToListAsync());
    }

    /// <summary>Download the participant list as CSV.</summary>
    [Authorize(Roles = OrganizerOrAdmin)]
    [HttpGet("{id:int}/participants/export")]
    public async Task<IActionResult> ExportParticipants(int id)
    {
        var e = await db.Events.FindAsync(id);
        if (e is null) return NotFound();
        if (!CanManage(e)) return Forbid();

        var rows = await QueryParticipants(id).ToListAsync();
        var sb = new StringBuilder("Name,Email,Status,Registered At (UTC),Attended,Certificate\n");
        foreach (var p in rows)
            sb.AppendLine(Csv.Row(p.FullName, p.Email, p.Status, p.RegisteredAt.ToString("u"), p.Attended ? "Yes" : "No", p.CertificateCode));
        return File(Encoding.UTF8.GetPreamble().Concat(Encoding.UTF8.GetBytes(sb.ToString())).ToArray(),
            "text/csv", $"participants-event-{id}.csv");
    }

    [Authorize(Roles = OrganizerOrAdmin)]
    [HttpPut("{id:int}/participants/{registrationId:int}/attendance")]
    public async Task<IActionResult> SetAttendance(int id, int registrationId, AttendanceRequest req) =>
        await SetAttendanceCore(id, [registrationId], req.Attended);

    /// <summary>Mark several registrations as attended / absent at once.</summary>
    [Authorize(Roles = OrganizerOrAdmin)]
    [HttpPost("{id:int}/attendance")]
    public async Task<IActionResult> BulkAttendance(int id, BulkAttendanceRequest req) =>
        await SetAttendanceCore(id, req.RegistrationIds, req.Attended);

    /// <summary>Issue participation certificates to every attendee who doesn't have one yet.</summary>
    [Authorize(Roles = OrganizerOrAdmin)]
    [HttpPost("{id:int}/certificates")]
    public async Task<IActionResult> IssueCertificates(int id)
    {
        var e = await db.Events.FindAsync(id);
        if (e is null) return NotFound();
        if (!CanManage(e)) return Forbid();
        if (e.Status != EventStatus.Approved) return BadRequest(new { message = "Certificates can only be issued for approved events." });

        var regs = await db.Registrations
            .Where(r => r.EventId == id && r.Status == RegistrationStatus.Registered && r.Attended && r.CertificateCode == null)
            .ToListAsync();
        var now = DateTime.UtcNow;
        foreach (var r in regs)
        {
            r.CertificateCode = $"EF-{id:D4}-{Guid.NewGuid().ToString("N")[..10].ToUpperInvariant()}";
            r.CertificateIssuedAt = now;
        }
        log.Log(User.GetUserId(), "Certificates.Issued", $"{regs.Count} certificate(s) for {e.Title}", id);
        await db.SaveChangesAsync();
        return Ok(new { issued = regs.Count });
    }

    // ---------------- helpers ----------------

    private bool CanManage(Event e) =>
        User.Identity?.IsAuthenticated == true &&
        (User.IsInRoleEnum(UserRole.Admin) || (User.IsInRoleEnum(UserRole.Organizer) && e.OrganizerId == User.GetUserId()));

    private IQueryable<ParticipantDto> QueryParticipants(int eventId) =>
        db.Registrations.Where(r => r.EventId == eventId)
            .OrderBy(r => r.Status).ThenBy(r => r.User.FullName)
            .Select(r => new ParticipantDto(r.Id, r.UserId, r.User.FullName, r.User.Email, r.Status,
                r.RegisteredAt, r.Attended, r.AttendanceMarkedAt, r.CertificateCode));

    private async Task<IActionResult> SetAttendanceCore(int eventId, List<int> registrationIds, bool attended)
    {
        var e = await db.Events.FindAsync(eventId);
        if (e is null) return NotFound();
        if (!CanManage(e)) return Forbid();

        var regs = await db.Registrations
            .Where(r => r.EventId == eventId && registrationIds.Contains(r.Id) && r.Status == RegistrationStatus.Registered)
            .ToListAsync();
        if (regs.Count == 0) return NotFound(new { message = "No active registrations matched." });

        foreach (var r in regs)
        {
            r.Attended = attended;
            r.AttendanceMarkedAt = DateTime.UtcNow;
        }
        log.Log(User.GetUserId(), "Attendance.Recorded",
            $"{regs.Count} participant(s) marked {(attended ? "present" : "absent")} for {e.Title}", eventId);
        await db.SaveChangesAsync();
        return Ok(new { updated = regs.Count });
    }

    private async Task<string?> Validate(EventRequest req, int? eventId)
    {
        if (req.EndDate <= req.StartDate) return "End date must be after the start date.";
        if (!await db.Categories.AnyAsync(c => c.Id == req.CategoryId)) return "Please choose a valid category.";
        foreach (var s in req.Sessions ?? [])
        {
            if (s.EndTime <= s.StartTime) return $"Schedule item '{s.Title}' must end after it starts.";
            if (s.StartTime < req.StartDate || s.EndTime > req.EndDate) return $"Schedule item '{s.Title}' must fall within the event's dates.";
        }
        if (eventId is not null)
        {
            var active = await db.Registrations.CountAsync(r => r.EventId == eventId && r.Status == RegistrationStatus.Registered);
            if (req.Capacity < active) return $"Capacity cannot be lower than the {active} participants already registered.";
        }
        return null;
    }

    private static void Apply(Event e, EventRequest req)
    {
        e.Title = req.Title.Trim();
        e.Description = req.Description.Trim();
        e.Venue = req.Venue.Trim();
        e.StartDate = DateTime.SpecifyKind(req.StartDate.ToUniversalTime(), DateTimeKind.Utc);
        e.EndDate = DateTime.SpecifyKind(req.EndDate.ToUniversalTime(), DateTimeKind.Utc);
        e.Capacity = req.Capacity;
        e.CategoryId = req.CategoryId;
        foreach (var s in req.Sessions ?? [])
            e.Sessions.Add(new EventSession
            {
                Title = s.Title.Trim(), Speaker = string.IsNullOrWhiteSpace(s.Speaker) ? null : s.Speaker.Trim(),
                StartTime = s.StartTime.ToUniversalTime(), EndTime = s.EndTime.ToUniversalTime(),
            });
    }
}

internal static class Csv
{
    public static string Row(params object?[] values) => string.Join(",", values.Select(Escape));

    private static string Escape(object? v)
    {
        var s = v?.ToString() ?? "";
        // Neutralise spreadsheet formula injection, then quote when needed.
        if (s.Length > 0 && "=+-@".Contains(s[0])) s = "'" + s;
        return s.IndexOfAny([',', '"', '\n', '\r']) >= 0 ? $"\"{s.Replace("\"", "\"\"")}\"" : s;
    }
}
