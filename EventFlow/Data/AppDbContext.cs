using EventFlow.Models;
using Microsoft.EntityFrameworkCore;

namespace EventFlow.Data;

public class AppDbContext(DbContextOptions<AppDbContext> options) : DbContext(options)
{
    public DbSet<User> Users => Set<User>();
    public DbSet<Category> Categories => Set<Category>();
    public DbSet<Event> Events => Set<Event>();
    public DbSet<EventSession> EventSessions => Set<EventSession>();
    public DbSet<Registration> Registrations => Set<Registration>();
    public DbSet<ActivityLog> ActivityLogs => Set<ActivityLog>();

    /// <summary>All dates are stored as UTC; mark them as UTC when read so JSON carries a 'Z' suffix.</summary>
    protected override void ConfigureConventions(ModelConfigurationBuilder c)
    {
        c.Properties<DateTime>().HaveConversion<UtcConverter>();
        c.Properties<DateTime?>().HaveConversion<UtcConverter>();
    }

    private class UtcConverter() : Microsoft.EntityFrameworkCore.Storage.ValueConversion.ValueConverter<DateTime, DateTime>(
        v => v.Kind == DateTimeKind.Utc ? v : v.ToUniversalTime(),
        v => DateTime.SpecifyKind(v, DateTimeKind.Utc));

    protected override void OnModelCreating(ModelBuilder b)
    {
        b.Entity<User>(e =>
        {
            e.HasIndex(u => u.Email).IsUnique();
            e.Property(u => u.Email).HasMaxLength(256);
            e.Property(u => u.FullName).HasMaxLength(150);
            e.Property(u => u.Role).HasConversion<string>().HasMaxLength(20);
        });

        b.Entity<Category>(e =>
        {
            e.HasIndex(c => c.Name).IsUnique();
            e.Property(c => c.Name).HasMaxLength(100);
            e.Property(c => c.Description).HasMaxLength(500);
        });

        b.Entity<Event>(e =>
        {
            e.Property(x => x.Title).HasMaxLength(200);
            e.Property(x => x.Venue).HasMaxLength(200);
            e.Property(x => x.ReviewNote).HasMaxLength(500);
            e.Property(x => x.Status).HasConversion<string>().HasMaxLength(20);
            e.HasIndex(x => new { x.Status, x.StartDate });
            e.HasOne(x => x.Category).WithMany(c => c.Events)
                .HasForeignKey(x => x.CategoryId).OnDelete(DeleteBehavior.Restrict);
            e.HasOne(x => x.Organizer).WithMany(u => u.OrganizedEvents)
                .HasForeignKey(x => x.OrganizerId).OnDelete(DeleteBehavior.Restrict);
        });

        b.Entity<EventSession>(e =>
        {
            e.Property(x => x.Title).HasMaxLength(200);
            e.Property(x => x.Speaker).HasMaxLength(150);
            e.HasOne(x => x.Event).WithMany(ev => ev.Sessions)
                .HasForeignKey(x => x.EventId).OnDelete(DeleteBehavior.Cascade);
        });

        b.Entity<Registration>(e =>
        {
            e.HasIndex(r => new { r.EventId, r.UserId }).IsUnique();
            e.HasIndex(r => r.CertificateCode).IsUnique().HasFilter("[CertificateCode] IS NOT NULL");
            e.Property(r => r.CertificateCode).HasMaxLength(40);
            e.Property(r => r.Status).HasConversion<string>().HasMaxLength(20);
            e.HasOne(r => r.Event).WithMany(ev => ev.Registrations)
                .HasForeignKey(r => r.EventId).OnDelete(DeleteBehavior.Cascade);
            e.HasOne(r => r.User).WithMany(u => u.Registrations)
                .HasForeignKey(r => r.UserId).OnDelete(DeleteBehavior.Restrict);
        });

        b.Entity<ActivityLog>(e =>
        {
            e.Property(a => a.Action).HasMaxLength(100);
            e.Property(a => a.Details).HasMaxLength(1000);
            e.HasIndex(a => a.CreatedAt);
            e.HasOne(a => a.User).WithMany().HasForeignKey(a => a.UserId).OnDelete(DeleteBehavior.SetNull);
        });
    }
}
