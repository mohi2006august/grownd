# Used by Vercel, which finds this file and builds it on every push. Any other container host works too.
FROM mcr.microsoft.com/dotnet/sdk:10.0 AS build
WORKDIR /src
COPY nuget.config ./
COPY src/Grownd.Web/ src/Grownd.Web/
# .NET 10 LTS here, whatever SDK the project targets on a developer's machine.
RUN dotnet publish src/Grownd.Web -c Release -o /app -p:TargetFramework=net10.0 -p:UseAppHost=false

FROM mcr.microsoft.com/dotnet/aspnet:10.0
WORKDIR /app
COPY --from=build /app ./
# Vercel sends traffic to port 80 and handles HTTPS in front of the app.
ENV ASPNETCORE_HTTP_PORTS=80 ASPNETCORE_FORWARDEDHEADERS_ENABLED=true DOTNET_EnableDiagnostics=0
ENTRYPOINT ["dotnet", "Grownd.Web.dll"]
