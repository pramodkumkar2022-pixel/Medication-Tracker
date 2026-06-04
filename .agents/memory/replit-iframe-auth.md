---
name: Replit iframe auth
description: Cookie-session doesn't work in Replit preview iframe; use localStorage + React context instead.
---

Cookie-session (and any HttpOnly session cookies) are blocked by browsers in Replit's preview pane because it renders the app in an iframe embedded on replit.com. The browser treats the cookies as third-party and blocks them.

**Fix:** Store auth state in React context backed by localStorage. On login success, store the user object in localStorage. On page load, read from localStorage to restore session. On logout, clear localStorage.

**Why:** The cookie is set correctly server-side (curl confirms 200 + Set-Cookie), but the browser silently drops it in the iframe context.

**How to apply:** Any time a new app needs authentication, skip cookie/session-based auth and use localStorage + React context instead. The server endpoints still work — just the cookie persistence is the problem.

Pattern used in MedTrack:
- `src/context/auth-context.tsx` — AuthProvider + useAuth hook, stores user in localStorage under "medtrack_user"
- Login page: on mutation success, calls setUser(userData)
- AppLayout: reads user from context, redirects to /login if null
