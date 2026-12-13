# Deploy Service to MonsterASP.NET

This procedure deploys the ASP.NET Core API, SignalR hubs, and public landing page at `/`. Android is built and signed separately. The Expo web client is optional and uses a separate site.

## Deploy with GitHub Actions

After the monorepo is merged into the default branch, create a GitHub environment named `monsterasp-production`. Restrict deployment to the default branch and configure reviewers according to your release process. Prepare the website, HTTPS, database and app settings using the section below before the first workflow run.

| Location | Name | Value |
| --- | --- | --- |
| Environment variable | `MONSTERASP_SITE_URL` | HTTPS origin of the website |
| Environment variable | `MONSTERASP_SFTP_HOST` | Server hostname from the MonsterASP SFTP access card |
| Environment variable | `MONSTERASP_SFTP_PORT` | SFTP port from the same card. Defaults to 22. |
| Environment secret | `MONSTERASP_SFTP_USER` | SFTP login with access to the website root |
| Environment secret | `MONSTERASP_SFTP_PASSWORD` | SFTP password |
| Environment secret | `MONSTERASP_SFTP_KNOWN_HOSTS` | Verified OpenSSH known-hosts entry for the SFTP server |
| Repository variable | `MONSTERASP_AUTO_DEPLOY` | Optional `true` to deploy API changes on the default branch |

`MONSTERASP_SFTP_KNOWN_HOSTS` is the SSH host key of the SFTP server in OpenSSH known-hosts format. The deploy script pins it, so the upload fails instead of connecting if the server presents any other key. Take the **Server** name and **SFTP** port from the **FTP / SFTP access** card on the website's **Deploy** page, then build and store the entry from the repository root:

```sh
./scripts/known-hosts-entry.sh sftp.example.monsterasp.net 22 > known_hosts
gh secret set MONSTERASP_SFTP_KNOWN_HOSTS --env monsterasp-production < known_hosts
```

The redirect truncates `known_hosts` before the scan runs, so confirm the file holds the three key lines after a failed attempt. If a scan fails, check the port first: the site hostname answers SSH on 22 and filters 2222, so use the port printed on the Deploy page and fall back to 22 when it is unlisted.

The script scans the server, prints the `SHA256:` fingerprints on stderr, and writes only the key entries to stdout. Scanning is trust-on-first-use, so compare those fingerprints with the host key that MonsterASP support confirms or that an SFTP client showed on a connection you already trust before storing the secret. The entry must name the host as `hostname`, or as `[hostname]:port` when the SFTP port is not 22; `scripts/deploy-monsterasp.sh` rejects the secret when `ssh-keygen -F` does not find that entry. [MonsterASP SFTP access](https://help.monsterasp.net/websites/deploy/ftp-sftp)

Choose **Actions → Deploy API to MonsterASP → Run workflow** on the default branch. The workflow is defined in [.github/workflows/deploy-monsterasp.yml](../.github/workflows/deploy-monsterasp.yml); it runs API CI with disposable PostgreSQL, builds and verifies the upload package, waits for any environment approval, and uploads it to the site's outer `wwwroot`. It uses a temporary IIS maintenance page and preserves existing uploads and other files. It verifies the exact revision, the HTTPS landing page, liveness, and database readiness before reporting success. Optional auto-deploy uses the same gates. [IIS maintenance page behavior](https://help.monsterasp.net/websites/deploy/app-offline)

Apply database changes separately before deployments that need them. The generated SQL is retained as a workflow artifact and stays off the website. Android signing and Expo web hosting use their own release processes.

If a transfer is interrupted, the site's maintenance page can remain active. Rerun the workflow to complete the upload, or restore the previous published files before removing `app_offline.htm`. If the transfer succeeds and the HTTPS checks fail, inspect the website's IIS logs and restore the previous package if required. An unrelated maintenance page is left in place.

## Diagnose a failed verification

When the workflow reports that it uploaded the files but could not verify the revision, run the same checks without uploading:

```sh
MONSTERASP_SITE_URL=https://your-site.example ./scripts/deploy-monsterasp.sh --verify
```

It prints the status and a body excerpt for `/health/live`, `/health/ready` and `/`, plus `deployed-revision.txt` during a deployment, then names the likely cause:

| Evidence | Cause |
| --- | --- |
| `/` returns the MonsterASP placeholder page | IIS is not running the application. Set **Scripting** to **.NET 10** with the **InProcess** hosting model and start the site. A hostname that still reaches the placeholder after that is not the domain of the website receiving the upload. |
| `/` returns a page but `/health/live` returns 404 | The upload reached a different directory than the served document root. Confirm that the SFTP account on the **Deploy** page belongs to the same website as the domain. |
| Every request returns `000` | The site is stopped, or its certificate or HTTPS redirect setting is wrong. |
| Only `/health/ready` fails | The application runs but cannot reach PostgreSQL. Check `ConnectionStrings__DefaultConnection`. |

`site<number>.siteasp.net` is the SFTP server name from the access card. Use the site's own domain from **Websites** as `MONSTERASP_SITE_URL`; the two are not always the same.

## Build and verify the upload

From the repository root, run:

```sh
./scripts/package-monsterasp.sh
cd artifacts/monsterasp
shasum -a 256 -c SHA256SUMS
```

The script publishes a framework-dependent .NET 10 application for IIS in-process, checks EF model drift, and generates idempotent PostgreSQL SQL. Extract `service-monsterasp.zip` locally. The extracted root contains `web.config` and `ServiceApp.dll`. Keep `migrations.sql` and `SHA256SUMS` on your workstation.

## Set up the website and database

1. In the website's **Scripting** settings, select **.NET 10** and the **InProcess** hosting model. Enable HTTPS for the site hostname, verify the certificate, then enable HTTPS redirection. Leave the application's trusted proxy setting empty for direct IIS hosting. [Supported runtime](https://www.monsterasp.net/.NET10-Hosting/) · [IIS hosting models](https://help.monsterasp.net/websites/configuration/hosting-model) · [HTTPS redirect](https://help.monsterasp.net/domains-https/https/https-redirect)
2. Use the existing PostgreSQL database or provision a PostgreSQL database on a compatible plan. For an existing site, back up the database and the uploaded media, then compare the database's applied migrations with the reviewed script. If the schema predates EF migration tracking, reconcile it before applying the script. Use an authorized database login to run `migrations.sql` once, separately from deploying the API. MonsterASP's transaction pooler supports Npgsql. [PostgreSQL access](https://help.monsterasp.net/databases/postgresql/connect)
3. Set per-site environment variables under **Scripting → Environment variables**. Use the **Local access** database hostname when the site and database share a compatible MonsterASP plan. For an external database, use certificate and hostname verification. Keep authentication and database credentials in the control panel, and rotate the old exposed credentials before using existing production data. [Environment variables](https://help.monsterasp.net/websites/configuration/environment-variables) · [Security and credential rotation](../SECURITY.md)

| Variable | Value |
| --- | --- |
| `ASPNETCORE_ENVIRONMENT` | `Production` |
| `ConnectionStrings__DefaultConnection` | PostgreSQL connection string from the database panel or external provider |
| `Jwt__Key` | Fresh random signing secret, at least 32 bytes |
| `AllowedHosts` | Site hostname without the scheme or port; delimit multiple hostnames with semicolons |
| `Site__PublicUrl` | Canonical HTTPS site URL |
| `Release__Repository` | Optional public GitHub owner/repository for APK downloads |
| `Cors__Origins__0` | Exact HTTPS origin of the Expo web client, when hosted on another origin |
| `CLIENT_URL` | Expo web client base URL serving `/reset`, when password reset is enabled |
| `ElasticEmail__ApiKey`, `ElasticEmail__FromEmail` | Optional Resend API key and verified sender |
| `Help__ApiKey` | Optional server-side help-provider key |

## Upload and verify

1. Stop the site in the control panel when updating an existing deployment, or use the IIS `app_offline.htm` mechanism. Upload the **contents** of the extracted ZIP over SFTP or FTPS into the site's outer `wwwroot`. Keep the inner `wwwroot` directory from the package. Preserve any existing `wwwroot/chat`, `wwwroot/uploads`, and `wwwroot/profilePictures` inside the published application. The site identity needs write access for new uploads. Start or restart the site once upload and configuration are complete. [SFTP and FTPS upload](https://help.monsterasp.net/websites/deploy/ftp-sftp)
2. Open the HTTPS home page and check `/health/live` and `/health/ready`. Both should return HTTP 200. Readiness verifies database connectivity. Verify schema and access by completing a booking with demo accounts, including an image upload and chat. Check SignalR negotiation and WebSocket connections in the browser or app. [SignalR on MonsterASP](https://help.monsterasp.net/websites/configuration/websockets-signalr)
3. Set Android release variable `PUBLIC_API_URL` to the hosted HTTPS origin and set `SERVICE_LINK_HOST` to the intended link host. Follow the signing steps in [DEPLOYMENT.md](DEPLOYMENT.md). For an optional Expo web export, set `EXPO_PUBLIC_API_URL` to the same HTTPS API origin at build time and serve the exported site separately. Add its exact origin to CORS.

Use synthetic data for hosted smoke tests while the [remaining security and privacy gates](MODERNIZATION.md#pending-production-gates) are open. If cutover fails, stop the application and restore the previous published files, then validate the original health endpoints. Restore a database backup only as part of an approved recovery procedure.
