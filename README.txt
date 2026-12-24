MOLTORINO MOBILE — V3 TWITCH CONNECTION BUILD

Scope:
- Twitch first (this build has an initial live chat connection path).
- YouTube is the next integration; it is intentionally not implemented yet.
- Kick and TikTok are excluded.

WHAT IS IMPLEMENTED IN SOURCE
- Twitch OAuth Authorization Code + PKCE flow (public browser client; no client secret).
- Requests chat:read and chat:edit.
- Validates the returned access token with Twitch.
- Connects to Twitch IRC over secure WebSocket.
- PING/PONG keepalive, join/part channel, render tagged chat messages, send PRIVMSG.
- Access token remains in page memory and is cleared on disconnect. Reloading requires reconnecting.

IMPORTANT REQUIREMENTS BEFORE IT CAN CONNECT
1. Host these files on an HTTPS site. Opening index.html as file:// will not support OAuth.
2. Register a Twitch Developer Application at https://dev.twitch.tv/console/apps
3. Set OAuth Redirect URL to the exact URL shown in the app's Connect Twitch panel.
4. Set OAuth URL type to Public and category to Chat Bot / Other if asked.
5. Copy the Client ID into the app and press Save, then Connect with Twitch.
6. Approve chat:read and chat:edit, enter a channel name, and press Join.

SECURITY
- Do not create or paste a Twitch Client Secret into this app.
- Do not share your access token.
- This is an early prototype; before public release we should add robust reconnect,
  token refresh/revocation, better IRC parser/error handling, moderation API scopes,
  and a proper security review.
- Twitch may limit IRC functionality. For a production-grade chat client, migrate
  toward EventSub WebSocket for receiving messages and Twitch Send Chat Message API.

FILES
- index.html: mobile UI
- app.js: PKCE sign-in and Twitch IRC connection
- manifest.webmanifest + sw.js: PWA install/offline shell

UPSTREAM
https://github.com/EEVA-inc/Moltorino

Official Twitch references:
https://dev.twitch.tv/docs/chat/irc/
https://dev.twitch.tv/docs/authentication/scopes/
https://dev.twitch.tv/docs/chat/authenticating/
