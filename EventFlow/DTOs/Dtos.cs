using System.ComponentModel.DataAnnotations;
using EventFlow.Models;

namespace EventFlow.DTOs;

// ---------- Auth ----------
public record RegisterRequest(
    [Required, StringLength(150, MinimumLength = 2)] string FullName,
    [Required, EmailAddress] string Email,
    [Required, StringLength(100, MinimumLength = 6)] string Password,
    // Participant or Organizer. Admin accounts cannot self-register.
    UserRole Role = UserRole.Participant);

public record LoginRequest([Required, EmailAddress] string Email, [Required] string Password);

public record UserDto(int Id, string FullName, string Email, UserRole Role, bool IsActive, DateTime CreatedAt);

public record AuthResponse(string Token, DateTime ExpiresAt, UserDto User);

// ---------- Categories ----------
public record CategoryDto(int Id, string Name, string? Description, int EventCount);

public record CategoryRequest([Required, StringLength(100, MinimumLength = 2)] string Name, [StringLength(500)] string? Description);

// ---------- Events ----------
public record SessionDto(int Id, string Title, string? Speaker, DateTime StartTime, DateTime EndTime);

public record SessionRequest([Required, StringLength(200)] string Title, [StringLength(150)] string? Speaker, DateTime StartTime, DateTime EndTime);

public record EventSummaryDto(
    int Id, string Title, string Venue, DateTime StartDate, DateTime EndDate,
    int Capacity, int RegisteredCount, EventStatus Status,
    int CategoryId, string CategoryName, int OrganizerId, string OrganizerName);

public record EventDetailDto(
    int Id, string Title, string Description, string Venue, DateTime StartDate, DateTime EndDate,
    int Capacity, int RegisteredCount, EventStatus Status, string? ReviewNote,
    int CategoryId, string CategoryName, int OrganizerId, string OrganizerName,
    DateTime CreatedAt, IReadOnlyList<SessionDto> Sessions,
    // Registration status of the calling user, if any.
    MyRegistrationInfo? MyRegistration);

public record MyRegistrationInfo(int Id, RegistrationStatus Status, bool Attended, bool CertificateAvailable);

public record EventRequest(
    [Required, StringLength(200, MinimumLength = 3)] string Title,
    [Required] string Description,
    [Required, StringLength(200)] string Venue,
    DateTime StartDate,
    DateTime EndDate,
    [Range(1, 100000)] int Capacity,
    int CategoryId,
    List<SessionRequest>? Sessions);

public record PagedResult<T>(IReadOnlyList<T> Items, int Total, int Page, int PageSize);

// ---------- Registrations ----------
public record RegistrationHistoryDto(
    int Id, int EventId, string EventTitle, string Venue, DateTime StartDate, DateTime EndDate,
    EventStatus EventStatus, RegistrationStatus Status, DateTime RegisteredAt, DateTime? CancelledAt,
    bool Attended, bool CertificateAvailable);

public record ParticipantDto(
    int RegistrationId, int UserId, string FullName, string Email, RegistrationStatus Status,
    DateTime RegisteredAt, bool Attended, DateTime? AttendanceMarkedAt, string? CertificateCode);

public record AttendanceRequest(bool Attended);

public record BulkAttendanceRequest([Required] List<int> RegistrationIds, bool Attended);

// ---------- Admin ----------
public record ReviewRequest(bool Approve, [StringLength(500)] string? Note);

public record UpdateUserRequest(UserRole? Role, bool? IsActive);

public record ActivityDto(long Id, string Action, string? Details, int? EventId, int? UserId, string? UserName, DateTime CreatedAt);

public record CountByLabel(string Label, int Count);

public record DashboardStats(
    int TotalUsers, int Participants, int Organizers, int Admins,
    int TotalEvents, int PendingEvents, int ApprovedEvents, int UpcomingEvents,
    int TotalRegistrations, int ActiveRegistrations, int TotalAttended, double AttendanceRate,
    int CertificatesIssued,
    IReadOnlyList<CountByLabel> EventsByCategory,
    IReadOnlyList<CountByLabel> EventsByStatus,
    IReadOnlyList<CountByLabel> RegistrationsByMonth,
    IReadOnlyList<EventReportRow> TopEvents);

public record EventReportRow(
    int EventId, string Title, string Category, string Organizer, DateTime StartDate, EventStatus Status,
    int Capacity, int Registered, int Cancelled, int Attended, double FillRate, double AttendanceRate);
