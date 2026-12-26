#!/bin/sh
# Starts the website on Vercel. A TiDB Cloud database that is connected to the project there arrives under names of its own: this passes it on under ours.
if [ -n "$TIDB_HOST" ]; then
  export ConnectionStrings__Grownd="Server=$TIDB_HOST;Port=$TIDB_PORT;User ID=$TIDB_USER;Password=\"$TIDB_PASSWORD\";Database=$TIDB_DATABASE;SslMode=VerifyFull;ConnectionLifeTime=300"
  export Site__Url="${Site__Url:-https://$VERCEL_PROJECT_PRODUCTION_URL}"
  export KeysInDatabase=true # no folder lasts there
fi
exec dotnet Grownd.Web.dll "$@"
