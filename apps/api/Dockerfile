FROM mcr.microsoft.com/dotnet/sdk:10.0 AS build
WORKDIR /src
COPY ServiceApp.csproj .
RUN dotnet restore ServiceApp.csproj
COPY . .
RUN dotnet publish ServiceApp.csproj -c Release --no-restore -o /app/publish

FROM mcr.microsoft.com/dotnet/aspnet:10.0
WORKDIR /app
COPY --from=build --chown=app:app /app/publish .
RUN mkdir -p wwwroot/chat wwwroot/uploads wwwroot/profilePictures && chown app:app wwwroot/chat wwwroot/uploads wwwroot/profilePictures
USER app
EXPOSE 8080
ENTRYPOINT ["dotnet", "ServiceApp.dll"]
