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
[Authorize(Roles = nameof(UserRole.Admin))]
[Route("api/admin")]
public class AdminController(AppDbContext db, ActivityLogger log) : ControllerBase
{
    // ---------------- Users ----------------

    [HttpGet("users")]
    public async Task<PagedResult<UserDto>> Users([FromQuery] string? search, [FromQuery] UserRole? role,
        [FromQuery] int page = 1, [FromQuery] int pageSize = 20)
    {
        page = Math.Max(1, page);
        pageSize = Math.Clamp(pageSize, 1, 100);
        var q = db.Users.AsQueryable();
        if (!string.IsNullOrWhiteSpace(search)) q = q.Where(u => u.FullName.Contains(search) || u.Email.Contains(search));
        if (role is not null) q = q.Where(u => u.Role == role);

        var total = await q.CountAsync();
        var items = await q.OrderBy(u => u.FullName).Skip((page - 1) * pageSize).Take(pageSize)
            .Select(u => new UserDto(u.Id, u.FullName, u.Email, u.Role, u.IsActive, u.CreatedAt)).ToListAsync();
        return new PagedResult<UserDto>(items, total, page, pageSize);
    }

    /// <summary>Change a user's role and/or activate / deactivate the account.</summary>
    [HttpPut("users/{id:int}")]
    public async Task<ActionResult<UserDto>> UpdateUser(int id, UpdateUserRequest req)
    {
        var user = await db.Users.FindAsync(id);
        if (user is null) return NotFound();
        if (id == User.GetUserId() && (req.IsActive == false || (req.Role is not null && req.Role != UserRole.Admin)))
            return BadRequest(new { message = "You can't deactivate or demote your own account." });

        var changes = new List<string>();
        if (req.Role is { } role && role != user.Role) { changes.Add($"role {user.Role} → {role}"); user.Role = role; }
        if (req.IsActive is { } active && active != user.IsActive) { changes.Add(active ? "activated" : "deactivated"); user.IsActive = active; }

        if (changes.Count > 0)
        {
            log.Log(User.GetUserId(), "User.Updated", $"{user.Email}: {string.Join(", ", changes)}");
            await db.SaveChangesAsync();
        }
        return user.ToDto();
    }

    /// <summary>Delete a user that has no events or registrations. Otherwise deactivate them instead.</summary>
    [HttpDelete("users/{id:int}")]
    public async Task<IActionResult> DeleteUser(int id)
    {
        var user = await db.Users.FindAsync(id);
        if (user is null) return NotFound();
        if (id == User.GetUserId()) return BadRequest(new { message = "You can't delete your own account." });
        if (await db.Events.AnyAsync(e => e.OrganizerId == id) || await db.Registrations.AnyAsync(r => r.UserId == id))
            return Conflict(new { message = "This user has events or registrations. Deactivate the account instead." });

        db.Users.Remove(user);
        log.Log(User.GetUserId(), "User.Deleted", user.Email);
        await db.SaveChangesAsync();
        return NoContent();
    }

    // ---------------- Event moderation ----------------

    /// <summary>All events in any status, for moderation.</summary>
    [HttpGet("events")]
    public async Task<PagedResult<EventSummaryDto>> Events([FromQuery] EventStatus? status, [FromQuery] string? search,
        [FromQuery] int page = 1, [FromQuery] int pageSize = 20)
    {
        page = Math.Max(1, page);
        pageSize = Math.Clamp(pageSize, 1, 100);
        var q = db.Events.AsQueryable();
        if (status is not null) q = q.Where(e => e.Status == status);
        if (!string.IsNullOrWhiteSpace(search)) q = q.Where(e => e.Title.Contains(search) || e.Organizer.FullName.Contains(search));

        var total = await q.CountAsync();
        var items = await EventsController.ToSummary(q.OrderByDescending(e => e.CreatedAt))
            .Skip((page - 1) * pageSize).Take(pageSize).ToListAsync();
        return new PagedResult<EventSummaryDto>(items, total, page, pageSize);
    }

    [HttpPost("events/{id:int}/review")]
    public async Task<IActionResult> Review(int id, ReviewRequest req)
    {
        var e = await db.Events.FindAsync(id);
        if (e is null) return NotFound();
        if (!req.Approve && string.IsNullOrWhiteSpace(req.Note))
            return BadRequest(new { message = "Please give a reason when rejecting an event." });

        e.Status = req.Approve ? EventStatus.Approved : EventStatus.Rejected;
        e.ReviewNote = string.IsNullOrWhiteSpace(req.Note) ? null : req.Note.Trim();
        log.Log(User.GetUserId(), req.Approve ? "Event.Approved" : "Event.Rejected",
            e.ReviewNote is null ? e.Title : $"{e.Title}: {e.ReviewNote}", id);
        await db.SaveChangesAsync();
        return NoContent();
    }

    // ---------------- Monitoring ----------------

    [HttpGet("activity")]
    public async Task<PagedResult<ActivityDto>> Activity([FromQuery] string? action, [FromQuery] int? eventId,
        [FromQuery] int page = 1, [FromQuery] int pageSize = 30)
    {
        page = Math.Max(1, page);
        pageSize = Math.Clamp(pageSize, 1, 200);
        var q = db.ActivityLogs.AsQueryable();
        if (!string.IsNullOrWhiteSpace(action)) q = q.Where(a => a.Action.StartsWith(action));
        if (eventId is not null) q = q.Where(a => a.EventId == eventId);

        var total = await q.CountAsync();
        var items = await q.OrderByDescending(a => a.Id).Skip((page - 1) * pageSize).Take(pageSize)
            .Select(a => new ActivityDto(a.Id, a.Action, a.Details, a.EventId, a.UserId, a.User != null ? a.User.FullName : null, a.CreatedAt))
            .ToListAsync();
        return new PagedResult<ActivityDto>(items, total, page, pageSize);
    }

    [HttpGet("stats")]
    public async Task<DashboardStats> Stats()
    {
        var now = DateTime.UtcNow;
        var roles = await db.Users.GroupBy(u => u.Role).Select(g => new { g.Key, Count = g.Count() }).ToListAsync();
        int RoleCount(UserRole r) => roles.FirstOrDefault(x => x.Key == r)?.Count ?? 0;

        var statuses = await db.Events.GroupBy(e => e.Status).Select(g => new { g.Key, Count = g.Count() }).ToListAsync();
        int StatusCount(EventStatus s) => statuses.FirstOrDefault(x => x.Key == s)?.Count ?? 0;

        var totalRegs = await db.Registrations.CountAsync();
        var activeRegs = await db.Registrations.CountAsync(r => r.Status == RegistrationStatus.Registered);
        var attended = await db.Registrations.CountAsync(r => r.Status == RegistrationStatus.Registered && r.Attended);
        // Attendance rate is measured only for events that have already started.
        var pastActive = await db.Registrations.CountAsync(r => r.Status == RegistrationStatus.Registered && r.Event.StartDate <= now);
        var pastAttended = await db.Registrations.CountAsync(r => r.Status == RegistrationStatus.Registered && r.Attended && r.Event.StartDate <= now);

        var byCategory = await db.Categories.OrderBy(c => c.Name)
            .Select(c => new CountByLabel(c.Name, c.Events.Count)).ToListAsync();

        var since = new DateTime(now.Year, now.Month, 1, 0, 0, 0, DateTimeKind.Utc).AddMonths(-5);
        var regDates = await db.Registrations.Where(r => r.RegisteredAt >= since).Select(r => r.RegisteredAt).ToListAsync();
        var byMonth = Enumerable.Range(0, 6).Select(i => since.AddMonths(i))
            .Select(m => new CountByLabel(m.ToString("MMM yyyy"), regDates.Count(d => d.Year == m.Year && d.Month == m.Month)))
            .ToList();

        var top = (await BuildReport(null, null)).OrderByDescending(r => r.Registered).Take(5).ToList();

        return new DashboardStats(
            roles.Sum(r => r.Count), RoleCount(UserRole.Participant), RoleCount(UserRole.Organizer), RoleCount(UserRole.Admin),
            statuses.Sum(s => s.Count), StatusCount(EventStatus.Pending), StatusCount(EventStatus.Approved),
            await db.Events.CountAsync(e => e.Status == EventStatus.Approved && e.StartDate > now),
            totalRegs, activeRegs, attended, pastActive == 0 ? 0 : Math.Round(100.0 * pastAttended / pastActive, 1),
            await db.Registrations.CountAsync(r => r.CertificateCode != null),
            byCategory,
            Enum.GetValues<EventStatus>().Select(s => new CountByLabel(s.ToString(), StatusCount(s))).ToList(),
            byMonth, top);
    }

    // ---------------- Reports ----------------

    /// <summary>Per-event registration and attendance report. Use format=csv to download.</summary>
    [HttpGet("reports/events")]
    public async Task<IActionResult> EventReport([FromQuery] DateTime? from, [FromQuery] DateTime? to, [FromQuery] string format = "json")
    {
        var rows = await BuildReport(from, to);
        log.Log(User.GetUserId(), "Report.Generated", $"Event report ({rows.Count} events, {format})");
        await db.SaveChangesAsync();

        if (!format.Equals("csv", StringComparison.OrdinalIgnoreCase)) return Ok(rows);

        var sb = new StringBuilder("Event ID,Title,Category,Organizer,Start (UTC),Status,Capacity,Registered,Cancelled,Attended,Fill Rate %,Attendance Rate %\n");
        foreach (var r in rows)
            sb.AppendLine(Csv.Row(r.EventId, r.Title, r.Category, r.Organizer, r.StartDate.ToString("u"), r.Status,
                r.Capacity, r.Registered, r.Cancelled, r.Attended, r.FillRate, r.AttendanceRate));
        var bytes = Encoding.UTF8.GetPreamble().Concat(Encoding.UTF8.GetBytes(sb.ToString())).ToArray();
        return File(bytes, "text/csv", $"eventflow-report-{DateTime.UtcNow:yyyyMMdd}.csv");
    }

    private async Task<List<EventReportRow>> BuildReport(DateTime? from, DateTime? to)
    {
        var q = db.Events.AsQueryable();
        if (from is not null) q = q.Where(e => e.StartDate >= from);
        if (to is not null) q = q.Where(e => e.StartDate < to.Value.Date.AddDays(1));

        var raw = await q.OrderBy(e => e.StartDate).Select(e => new
        {
            e.Id, e.Title, Category = e.Category.Name, Organizer = e.Organizer.FullName, e.StartDate, e.Status, e.Capacity,
            Registered = e.Registrations.Count(r => r.Status == RegistrationStatus.Registered),
            Cancelled = e.Registrations.Count(r => r.Status == RegistrationStatus.Cancelled),
            Attended = e.Registrations.Count(r => r.Status == RegistrationStatus.Registered && r.Attended),
        }).ToListAsync();

        return raw.Select(e => new EventReportRow(e.Id, e.Title, e.Category, e.Organizer, e.StartDate, e.Status, e.Capacity,
            e.Registered, e.Cancelled, e.Attended,
            e.Capacity == 0 ? 0 : Math.Round(100.0 * e.Registered / e.Capacity, 1),
            e.Registered == 0 ? 0 : Math.Round(100.0 * e.Attended / e.Registered, 1))).ToList();
    }
}
