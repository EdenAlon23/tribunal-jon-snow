# Build from the repository root: docker build -f backend/Dockerfile .
# Needs ConnectionStrings__Tribunal at run time. Listens on port 8080. Run a single instance.
FROM mcr.microsoft.com/dotnet/sdk:10.0 AS build
WORKDIR /src
COPY backend/ backend/
RUN dotnet publish backend/Tribunal.Api/Tribunal.Api.csproj -c Release -o /app

FROM mcr.microsoft.com/dotnet/aspnet:10.0
WORKDIR /app
COPY --from=build /app ./
COPY case/ case/
COPY prompts/ prompts/
COPY config/ config/
USER $APP_UID
EXPOSE 8080
ENTRYPOINT ["dotnet", "Tribunal.Api.dll"]
