# UGN Launcher Activity

Dedicated Discord application 1587945360205152270. Pages publishes public/ and the bundled src/activity.js. Keep server/ outside the web root. Use Node 22 or newer and run node --test test/*.mjs.

Map / to activity.launcher.universalgaming.us, /api to api.launcher.universalgaming.us, and /gateway to gateway.launcher.universalgaming.us. The API requires server/index.js and server/oauth.js, the existing .ticket-key.pem and DISCORD_CLIENT_SECRET or .discord-client-secret alongside index.js. Keep both private files out of Git and limit panel access. Preserve the Gateway pairing and existing port allocations. Requests to /v1/token exchange a Discord authorization code for an identify token. /v1/tickets validates it with Discord. No token is stored in browser storage. Never log codes or tokens.

In a voice channel, open the Activity from two different accounts. Both sign in and verify their own names, two participants, and a live server response. A status request closes after the first reply. Participant count measures Activity attendance only. The status query closes before game login. The Play preview requests its own ticket on a separate connection.

## Two-user transport regression

Install the gateway dependency with `npm install --prefix gateway --ignore-scripts`, then run `node --test test/*.mjs integration/*.mjs`. The two-user test runs the real token handler, ticket signer, Gateway and status client on loopback. It substitutes Discord responses, proxy routing and an upstream that waits for both requests before responding. No live account or Minecraft login is involved.

## Browser preview

Preview 9 includes a local Practice controls course. It uses the same touch and keyboard bindings as the live client. It has no multiplayer connection or persistent inventory. Move toward the orange hurdle and jump or dig it, walk through the cyan gate, then use the gate. Pick a numbered slot to change the beacon color.

Drag the stick for eight-way movement and drag elsewhere to look. Hold Jump, Sprint or Sneak while moving. Tap Dig, Use or a numbered slot. On desktop use WASD, arrow keys or drag, Space, Ctrl, Shift, Q, F and 1–9. Open Bag with E and close with E or Escape. Select a stack, then select a destination. Cyan cells correspond to hotbar slots 1–9. Craft lists ten starter recipes. The practice range includes a workbench and a pink drone. Try crafting planks, sticks and a stone sword. Equip it in the first hotbar cell. Aim and tap Attack, press R or right-click.

The live Gateway checks inventory revisions, crafting costs and targets. A table recipe requires looking at a crafting table within four blocks. With a crafting table in hand, Use on a surface attempts to place it on top. The server decides whether actions succeed. Inventory stays live while the bag is open. Attacks can affect other players where permitted.

After the Discord check, choose Sign in with Microsoft & play. Only enter the code from your own Activity on Microsoft's device login page. Approve UGN Rust Launcher, then return to the Activity. Once the Gateway verifies the Java profile and multiplayer permissions, the visible Activity joins the lobby automatically and requests Universal SMP. Do not post a code or a screenshot of that step. Each player needs a different licensed Java profile with multiplayer permissions. The preview can affect real inventory, blocks and player health.

The Gateway serves /v1/play and /gateway/v1/play for two concurrent sessions. It forks one isolated Node process per player with in-memory Prismarine Auth caches, a fixed public Microsoft client ID and no saved tokens. It discards child stdout/stderr. Disconnecting explicitly or losing the socket after joining ends the process. During sign-in only, a dropped socket has a 150-second grace period. Restore requires a new signed ticket for the same Discord user and an expiring random request ID in the Activity’s device storage (sessionStorage and localStorage, so an Android WebView recreation can resume it). No Microsoft tokens are placed in the browser. The client rejects expired records, clears the ID on Join or Disconnect, and requires a fresh Discord authorization on reopen. The 1.21.8 Java protocol client uses UGN's fixed Velocity endpoint and requests /server universal-smp after first spawn. A transfer request alone does not prove arrival. Check the destination server console and both player views.

This is a limited original WebGL view of nearby server blocks and simple entity markers. It has keyboard or touch movement, drag look, basic use and dig, hotbar selection via numbers or scroll and manual respawn. The 36-slot bag excludes armor, offhand and container windows. Crafting uses a recipe list rather than a free-form grid. Combat is melee only. Resource packs and native Rust rendering are unavailable. Use a safe area. A server requiring packs or different protocol versions may reject connections.

For a new standalone installation place gateway/ on Node 24, run npm ci --ignore-scripts and node --test session.test.js there. Use the existing paired public key and port. The live parent loads play-466c0bc0 with dependencies from play-99485938. Retain both release directories. The earlier handler is the emergency fallback.
