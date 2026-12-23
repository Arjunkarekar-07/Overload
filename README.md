# Overload

A gym tracker for progressive overload: log your sets, see last time next to today's target, and lift a little more every week.

- `overload.html`: the app
- `site/`: what Netlify serves, with Google login and saving through Firebase
- `build-site.mjs`: builds `site/index.html` from `overload.html` (Netlify runs it on every push)
- `firestore.rules`: privacy rules, each person can only read and write their own log. Publish changes in the Firebase console.
