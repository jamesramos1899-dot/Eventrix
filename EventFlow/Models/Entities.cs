namespace EventFlow.Models;

public enum UserRole { Participant = 0, Organizer = 1, Admin = 2 }

public enum EventStatus { Pending = 0, Approved = 1, Rejected = 2, Cancelled = 3 }

public enum RegistrationStatus { Registered = 0, Cancelled = 1 }

public class User
{
    public int Id { get; set; }
    public string FullName { get; set; } = "";
    public string Email { get; set; } = "";
    public string PasswordHash { get; set; } = "";
    public UserRole Role { get; set; } = UserRole.Participant;
    public bool IsActive { get; set; } = true;
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;

    public ICollection<Event> OrganizedEvents { get; set; } = new List<Event>();
    public ICollection<Registration> Registrations { get; set; } = new List<Registration>();
}

public class Category
{
    public int Id { get; set; }
    public string Name { get; set; } = "";
    public string? Description { get; set; }

    public ICollection<Event> Events { get; set; } = new List<Event>();
}

public class Event
{
    public int Id { get; set; }
    public string Title { get; set; } = "";
    public string Description { get; set; } = "";
    public string Venue { get; set; } = "";
    public DateTime StartDate { get; set; }
    public DateTime EndDate { get; set; }
    /// <summary>Maximum number of active registrations allowed.</summary>
    public int Capacity { get; set; }
    public EventStatus Status { get; set; } = EventStatus.Pending;
    public string? ReviewNote { get; set; }
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public DateTime? UpdatedAt { get; set; }

    public int CategoryId { get; set; }
    public Category Category { get; set; } = null!;
    public int OrganizerId { get; set; }
    public User Organizer { get; set; } = null!;

    public ICollection<EventSession> Sessions { get; set; } = new List<EventSession>();
    public ICollection<Registration> Registrations { get; set; } = new List<Registration>();
}

/// <summary>One item in an event's schedule / agenda.</summary>
public class EventSession
{
    public int Id { get; set; }
    public int EventId { get; set; }
    public Event Event { get; set; } = null!;
    public string Title { get; set; } = "";
    public string? Speaker { get; set; }
    public DateTime StartTime { get; set; }
    public DateTime EndTime { get; set; }
}

public class Registration
{
    public int Id { get; set; }
    public int EventId { get; set; }
    public Event Event { get; set; } = null!;
    public int UserId { get; set; }
    public User User { get; set; } = null!;
    public RegistrationStatus Status { get; set; } = RegistrationStatus.Registered;
    public DateTime RegisteredAt { get; set; } = DateTime.UtcNow;
    public DateTime? CancelledAt { get; set; }
    public bool Attended { get; set; }
    public DateTime? AttendanceMarkedAt { get; set; }
    public string? CertificateCode { get; set; }
    public DateTime? CertificateIssuedAt { get; set; }
}

public class ActivityLog
{
    public long Id { get; set; }
    public int? UserId { get; set; }
    public User? User { get; set; }
    public string Action { get; set; } = "";
    public string? Details { get; set; }
    public int? EventId { get; set; }
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
}
