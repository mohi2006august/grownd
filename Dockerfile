# Used by Vercel, which finds this file and builds it on every push. Any other container host works too.
FROM mcr.microsoft.com/dotnet/sdk:10.0 AS build
WORKDIR /src
COPY nuget.config ./
COPY src/Grownd.Web/ src/Grownd.Web/
RUN dotnet publish src/Grownd.Web -c Release -o /app -p:UseAppHost=false

FROM mcr.microsoft.com/dotnet/aspnet:10.0
WORKDIR /app
COPY --from=build /app ./
COPY vercel-start.sh ./
# Vercel sends traffic to port 80 and handles HTTPS in front of the app.
ENV ASPNETCORE_HTTP_PORTS=80 ASPNETCORE_FORWARDEDHEADERS_ENABLED=true DOTNET_EnableDiagnostics=0
ENTRYPOINT ["sh", "vercel-start.sh"]
