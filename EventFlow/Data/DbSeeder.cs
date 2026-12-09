using EventFlow.Models;
using Microsoft.EntityFrameworkCore;

namespace EventFlow.Data;

/// <summary>Seeds demo accounts, categories and events on an empty database.</summary>
public static class DbSeeder
{
    public const string DemoPassword = "Password123!";

    public static async Task SeedAsync(AppDbContext db)
    {
        if (await db.Users.AnyAsync()) return;

        string Hash(string p) => BCrypt.Net.BCrypt.HashPassword(p);

        var admin = new User { FullName = "System Administrator", Email = "admin@eventflow.local", PasswordHash = Hash(DemoPassword), Role = UserRole.Admin };
        var org = new User { FullName = "Olivia Organizer", Email = "organizer@eventflow.local", PasswordHash = Hash(DemoPassword), Role = UserRole.Organizer };
        var p1 = new User { FullName = "Paul Participant", Email = "participant@eventflow.local", PasswordHash = Hash(DemoPassword), Role = UserRole.Participant };
        var p2 = new User { FullName = "Grace Santos", Email = "grace@eventflow.local", PasswordHash = Hash(DemoPassword), Role = UserRole.Participant };
        db.Users.AddRange(admin, org, p1, p2);

        var cats = new[]
        {
            new Category { Name = "Seminar", Description = "Talks and lectures" },
            new Category { Name = "Workshop", Description = "Hands-on training sessions" },
            new Category { Name = "School Activity", Description = "Campus and student events" },
            new Category { Name = "Company Event", Description = "Corporate gatherings and team events" },
        };
        db.Categories.AddRange(cats);

        var today = DateTime.UtcNow.Date;
        Event Make(string title, string desc, string venue, int dayOffset, int hours, int cap, Category c, EventStatus s) => new()
        {
            Title = title, Description = desc, Venue = venue,
            StartDate = today.AddDays(dayOffset).AddHours(1), EndDate = today.AddDays(dayOffset).AddHours(1 + hours),
            Capacity = cap, Category = c, Organizer = org, Status = s,
        };

        var e1 = Make("Intro to Cloud Computing", "A beginner-friendly seminar covering cloud fundamentals, service models and real-world use cases.", "Main Auditorium", 7, 3, 100, cats[0], EventStatus.Approved);
        e1.Sessions.Add(new EventSession { Title = "Welcome & Overview", Speaker = "Olivia Organizer", StartTime = e1.StartDate, EndTime = e1.StartDate.AddHours(1) });
        e1.Sessions.Add(new EventSession { Title = "IaaS, PaaS and SaaS", Speaker = "Guest Speaker", StartTime = e1.StartDate.AddHours(1), EndTime = e1.StartDate.AddHours(2) });
        e1.Sessions.Add(new EventSession { Title = "Q&A", StartTime = e1.StartDate.AddHours(2), EndTime = e1.EndDate });

        var e2 = Make("React Hands-on Workshop", "Build a small single-page app with React and Tailwind CSS. Bring your laptop.", "Computer Lab 2", 14, 6, 30, cats[1], EventStatus.Approved);
        var e3 = Make("Annual Sports Fest", "Inter-department games and activities for all students.", "University Grounds", 21, 8, 500, cats[2], EventStatus.Approved);
        var e4 = Make("Company Year-End Gathering", "Celebrate the year with awards, dinner and entertainment.", "Grand Ballroom", 30, 5, 200, cats[3], EventStatus.Pending);
        var e5 = Make("Data Privacy Seminar", "Understanding data privacy laws and good practices.", "Room 301", -10, 3, 50, cats[0], EventStatus.Approved);
        db.Events.AddRange(e1, e2, e3, e4, e5);

        db.Registrations.AddRange(
            new Registration { Event = e1, User = p1 },
            new Registration { Event = e2, User = p1 },
            new Registration { Event = e1, User = p2 },
            new Registration { Event = e5, User = p1, RegisteredAt = today.AddDays(-20), Attended = true, AttendanceMarkedAt = e5.StartDate,
                CertificateCode = "EF-DEMO0001", CertificateIssuedAt = e5.EndDate },
            new Registration { Event = e5, User = p2, RegisteredAt = today.AddDays(-18) });

        db.ActivityLogs.Add(new ActivityLog { Action = "System.Seeded", Details = "Demo data created" });
        await db.SaveChangesAsync();
    }
}
