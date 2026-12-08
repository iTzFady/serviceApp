using System.Net;
using Microsoft.AspNetCore.Diagnostics.HealthChecks;
using Microsoft.AspNetCore.HttpOverrides;
using System.Security.Claims;
using System.Text;
using System.Text.Json.Serialization;
using System.Threading.RateLimiting;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.RateLimiting;
using Microsoft.AspNetCore.SignalR;
using Microsoft.EntityFrameworkCore;
using Microsoft.IdentityModel.Tokens;
using Npgsql;
using ServiceApp.Data;
using ServiceApp.Hubs;
using ServiceApp.Models;
using ServiceApp.Provider;
using ServiceApp.Services;

Program.Build(args).Run();

public partial class Program
{
    public static WebApplication Build(string[] args, Action<WebApplicationBuilder>? configure = null)
    {
        var builder = WebApplication.CreateBuilder(args);
        var jwt = builder.Configuration.GetSection("Jwt");
        var jwtKey = jwt["Key"];
        if (jwtKey is null || Encoding.UTF8.GetByteCount(jwtKey) < 32)
            throw new InvalidOperationException("Configure Jwt:Key with at least 32 random bytes.");

        var connectionString = builder.Configuration.GetConnectionString("DefaultConnection");
        if (string.IsNullOrWhiteSpace(connectionString))
        {
            var database = new NpgsqlConnectionStringBuilder
            {
                Host = builder.Configuration["DB_HOST"],
                Port = builder.Configuration.GetValue("DB_PORT", 5432),
                Database = builder.Configuration["DB_NAME"],
                Username = builder.Configuration["DB_USER"],
                Password = builder.Configuration["DB_PASS"],
                SslMode = SslMode.VerifyFull
            };
            if (string.IsNullOrWhiteSpace(database.Host) || string.IsNullOrWhiteSpace(database.Database) ||
                string.IsNullOrWhiteSpace(database.Username))
                throw new InvalidOperationException("Configure ConnectionStrings:DefaultConnection or DB_HOST, DB_NAME and DB_USER.");
            connectionString = database.ConnectionString;
        }

        builder.Services.AddDbContext<AppDbContext>(options => options.UseNpgsql(connectionString));
        builder.Services.AddScoped<IPasswordHasher<User>, PasswordHasher<User>>();
        builder.Services.AddHttpClient<IEmailService, EmailService>(client => client.Timeout = TimeSpan.FromSeconds(10));
        builder.Services.AddHttpClient<PushNotificationService>(client => client.Timeout = TimeSpan.FromSeconds(10));
        builder.Services.AddHttpClient("Help", client =>
        {
            client.BaseAddress = new Uri("https://router.huggingface.co/");
            client.Timeout = TimeSpan.FromSeconds(20);
            client.MaxResponseContentBufferSize = 256 * 1024;
        }).ConfigurePrimaryHttpMessageHandler(() => new HttpClientHandler { AllowAutoRedirect = false });
        builder.Services.AddSingleton<PresenceService>();
        builder.Services.AddSingleton<IUserIdProvider, ConnectionUserIdProvider>();
        builder.Services.AddSignalR(options => options.MaximumReceiveMessageSize = 20 * 1024);
        builder.Services.AddControllers().AddJsonOptions(options =>
            options.JsonSerializerOptions.Converters.Add(new JsonStringEnumConverter()));
        builder.Services.AddProblemDetails();
        builder.Services.AddOpenApi();
        builder.Services.AddRazorPages();
        builder.Services.AddSingleton<GitHubReleases>();
        builder.Services.AddHttpClient("GitHubRelease", client =>
        {
            client.BaseAddress = new Uri("https://api.github.com/");
            client.DefaultRequestHeaders.UserAgent.ParseAdd("ServiceApp");
            client.Timeout = TimeSpan.FromSeconds(4);
            client.MaxResponseContentBufferSize = 256 * 1024;
        }).ConfigurePrimaryHttpMessageHandler(() => new HttpClientHandler { AllowAutoRedirect = false });
        builder.Services.AddHealthChecks()
            .AddCheck<DatabaseHealthCheck>("database", tags: ["ready"], timeout: TimeSpan.FromSeconds(3));
        if (builder.Configuration["Site:TrustedProxy"] is { Length: > 0 } trustedProxy)
        {
            if (!IPAddress.TryParse(trustedProxy, out var proxyAddress))
                throw new InvalidOperationException("Site:TrustedProxy must be an IP address.");

            builder.Services.Configure<ForwardedHeadersOptions>(options =>
            {
                options.ForwardedHeaders = ForwardedHeaders.XForwardedFor | ForwardedHeaders.XForwardedProto;
                options.KnownIPNetworks.Clear();
                options.KnownProxies.Clear();
                options.KnownProxies.Add(proxyAddress);
            });
        }
        builder.Services.AddHttpsRedirection(options => options.HttpsPort = 443);
        builder.Services.AddRateLimiter(options =>
        {
            options.RejectionStatusCode = StatusCodes.Status429TooManyRequests;
            options.AddPolicy("account", context => RateLimitPartition.GetFixedWindowLimiter(
                context.Connection.RemoteIpAddress?.ToString() ?? "unknown",
                _ => new FixedWindowRateLimiterOptions { PermitLimit = 15, Window = TimeSpan.FromMinutes(1) }));
            options.AddPolicy("help", context => RateLimitPartition.GetFixedWindowLimiter(
                context.User.FindFirstValue(ClaimTypes.NameIdentifier) ?? "unknown",
                _ => new FixedWindowRateLimiterOptions { PermitLimit = 6, Window = TimeSpan.FromMinutes(1) }));
        });
        builder.Services.AddCors(options => options.AddDefaultPolicy(policy =>
        {
            var origins = builder.Configuration.GetSection("Cors:Origins").Get<string[]>() ?? [];
            if (origins.Length > 0)
                policy.WithOrigins(origins).AllowAnyHeader().AllowAnyMethod().AllowCredentials();
        }));
        builder.Services.AddAuthentication(JwtBearerDefaults.AuthenticationScheme).AddJwtBearer(options =>
        {
            options.TokenValidationParameters = new TokenValidationParameters
            {
                ValidIssuer = jwt["Issuer"],
                ValidAudience = jwt["Audience"],
                IssuerSigningKey = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(jwtKey)),
                ValidateIssuer = true,
                ValidateAudience = true,
                ValidateLifetime = true,
                ValidateIssuerSigningKey = true,
                ValidAlgorithms = [SecurityAlgorithms.HmacSha256]
            };
            options.Events = new JwtBearerEvents
            {
                OnMessageReceived = context =>
                {
                    var path = context.Request.Path;
                    if (path.StartsWithSegments("/hubs/chat") || path.StartsWithSegments("/hubs/requests"))
                        context.Token = context.Request.Query["access_token"];
                    return Task.CompletedTask;
                },
                OnTokenValidated = context =>
                {
                    if (!Guid.TryParse(context.Principal?.FindFirstValue(ClaimTypes.NameIdentifier), out _))
                        context.Fail("Invalid subject.");
                    return Task.CompletedTask;
                }
            };
        });
        builder.Services.AddAuthorization();

        configure?.Invoke(builder);

        var app = builder.Build();
        if (app.Configuration["Site:TrustedProxy"] is { Length: > 0 })
            app.UseForwardedHeaders();
        if (app.Environment.IsProduction())
        {
            app.UseHsts();
            app.UseWhen(context => !context.Request.Path.StartsWithSegments("/health"),
                secure => secure.UseHttpsRedirection());
        }

        app.UseExceptionHandler();
        app.UseStatusCodePages();
        app.Use(async (context, next) =>
        {
            context.Response.Headers["X-Content-Type-Options"] = "nosniff";
            context.Response.Headers["Referrer-Policy"] = "no-referrer";
            context.Response.Headers["X-Frame-Options"] = "DENY";
            var path = context.Request.Path;
            if ((path.StartsWithSegments("/uploads") || path.StartsWithSegments("/chat") ||
                 path.StartsWithSegments("/profilePictures")) &&
                !new[] { ".jpg", ".jpeg", ".png", ".webp", ".gif", ".heic", ".heif" }.Contains(
                    Path.GetExtension(path.Value)?.ToLowerInvariant()))
            {
                context.Response.StatusCode = StatusCodes.Status404NotFound;
                return;
            }
            await next();
        });
        app.UseStaticFiles();
        app.UseRouting();
        app.UseCors();
        app.UseAuthentication();
        app.UseAuthorization();
        app.UseRateLimiter();

        if (app.Environment.IsDevelopment())
            app.MapOpenApi();

        app.MapHealthChecks("/health/live", new HealthCheckOptions { Predicate = _ => false });
        app.MapHealthChecks("/health/ready", new HealthCheckOptions { Predicate = check => check.Tags.Contains("ready") });
        app.MapRazorPages();
        app.MapControllers();
        app.MapHub<ChatHub>("/hubs/chat");
        app.MapHub<RequestsHub>("/hubs/requests");
        return app;
    }
}
