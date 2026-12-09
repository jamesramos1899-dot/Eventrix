using QuestPDF.Fluent;
using QuestPDF.Helpers;
using QuestPDF.Infrastructure;

namespace EventFlow.Services;

public record CertificateData(
    string ParticipantName, string EventTitle, string Venue, DateTime StartDate, DateTime EndDate,
    string OrganizerName, string CertificateCode, DateTime IssuedAt);

public class CertificateService
{
    public byte[] Generate(CertificateData d)
    {
        var dateText = d.StartDate.Date == d.EndDate.Date
            ? d.StartDate.ToString("MMMM d, yyyy")
            : $"{d.StartDate:MMMM d} – {d.EndDate:MMMM d, yyyy}";

        return Document.Create(doc =>
        {
            doc.Page(page =>
            {
                page.Size(PageSizes.A4.Landscape());
                page.Margin(30);
                page.PageColor(Colors.White);
                page.DefaultTextStyle(t => t.FontSize(14).FontColor(Colors.Grey.Darken3));

                page.Content()
                    .Border(3).BorderColor(Colors.Indigo.Darken2)
                    .Padding(8)
                    .Border(1).BorderColor(Colors.Indigo.Lighten2)
                    .PaddingVertical(40).PaddingHorizontal(60)
                    .Column(col =>
                    {
                        col.Spacing(10);
                        col.Item().AlignCenter().Text("EVENTFLOW").FontSize(14).Bold().LetterSpacing(0.3f).FontColor(Colors.Indigo.Darken2);
                        col.Item().AlignCenter().Text("Certificate of Participation").FontSize(36).Bold().FontColor(Colors.Grey.Darken4);
                        col.Item().PaddingTop(20).AlignCenter().Text("This certifies that").Italic();
                        col.Item().AlignCenter().Text(d.ParticipantName).FontSize(30).Bold().FontColor(Colors.Indigo.Darken3);
                        col.Item().PaddingHorizontal(120).LineHorizontal(1).LineColor(Colors.Grey.Lighten1);
                        col.Item().AlignCenter().Text("has participated in").Italic();
                        col.Item().AlignCenter().Text(d.EventTitle).FontSize(22).SemiBold();
                        col.Item().AlignCenter().Text($"held at {d.Venue} on {dateText}");

                        col.Item().PaddingTop(40).Row(row =>
                        {
                            row.RelativeItem().Column(c =>
                            {
                                c.Item().AlignCenter().Text(d.OrganizerName).SemiBold();
                                c.Item().PaddingHorizontal(40).LineHorizontal(1);
                                c.Item().AlignCenter().Text("Event Organizer").FontSize(11);
                            });
                            row.RelativeItem().Column(c =>
                            {
                                c.Item().AlignCenter().Text(d.IssuedAt.ToString("MMMM d, yyyy")).SemiBold();
                                c.Item().PaddingHorizontal(40).LineHorizontal(1);
                                c.Item().AlignCenter().Text("Date Issued").FontSize(11);
                            });
                        });

                        col.Item().PaddingTop(20).AlignCenter()
                            .Text($"Certificate ID: {d.CertificateCode}").FontSize(9).FontColor(Colors.Grey.Medium);
                    });
            });
        }).GeneratePdf();
    }
}
