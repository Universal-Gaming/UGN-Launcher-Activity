# UGN Launcher Activity

Dedicated GitHub Pages host for Discord application `1587945360205152270`. The root mapping is `activity.launcher.universalgaming.us`. This is independent of the native download site and UGN Craft.

## Deployment

Push to main to build and publish. Only dist is deployed. The current entry checks the deployment and Discord SDK ready event. It does not authenticate players or contain a playable client.

For the browser build put the entry at public/index.html and generated assets under public/ using relative URLs, or adapt the build step to produce dist directly. Keep the SDK bootstrap and health endpoint. Use only browser-safe configuration here. Keep tokens, private assets, native SDK binaries and server credentials out of the repository.

Test /health.json for the expected app and revision, then open the Activity in Discord and confirm both checks succeed. A normal browser cannot exercise Discord's embedded handshake.
