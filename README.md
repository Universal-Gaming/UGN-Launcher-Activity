# UGN Launcher Activity

Dedicated Discord application 1587945360205152270. Pages publishes public/ and the bundled src/activity.js. Keep server/ outside the web root. Use Node 22 or newer and run node --test test/*.mjs.

Map / to activity.launcher.universalgaming.us, /api to api.launcher.universalgaming.us, and /gateway to gateway.launcher.universalgaming.us. The API requires server/index.js and server/oauth.js, the existing .ticket-key.pem and DISCORD_CLIENT_SECRET or .discord-client-secret alongside index.js. Keep both private files out of Git and limit panel access. Preserve the Gateway pairing and existing port allocations. Requests to /v1/token exchange a Discord authorization code for an identify token. /v1/tickets validates it with Discord. No token is stored in browser storage. Never log codes or tokens.

In a voice channel, open the Activity from two different accounts. Both sign in and verify their own names, two participants, and a live server response. A status request closes after the first reply. Participant count measures Activity attendance only. The status query does not sign into Microsoft, verify Java ownership or enter a world. A playable browser build needs to implement the game session through connectLauncher in src/client.mjs using its own fresh ticket, and handle licensed sign-in, session authentication and gameplay.

## Two-user transport regression

Install the gateway dependency with `npm install --prefix gateway --ignore-scripts`, then run `node --test test/*.mjs integration/*.mjs`. The two-user test runs the real token handler, ticket signer, Gateway and status client on loopback. It substitutes Discord responses, proxy routing and an upstream that waits for both requests before responding. No live account or Minecraft login is involved.
