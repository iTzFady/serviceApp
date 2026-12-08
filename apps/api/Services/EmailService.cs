using System.Net.Http.Headers;

public class EmailService(IConfiguration configuration, HttpClient client) : IEmailService
{
    public async Task SendEmailAsync(string to, string subject, string html)
    {
        using var request = new HttpRequestMessage(HttpMethod.Post, "https://api.resend.com/emails");
        request.Headers.Authorization = new AuthenticationHeaderValue("Bearer", configuration["ElasticEmail:ApiKey"]);
        request.Content = JsonContent.Create(new { from = configuration["ElasticEmail:FromEmail"], to, subject, html });
        using var response = await client.SendAsync(request);
        response.EnsureSuccessStatusCode();
    }
}
