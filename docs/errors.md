# Errors

`src/errors.js` tells ATEM's server when one of our apps breaks, with everything personal left out before it leaves:
the kind of error (`TypeError`), where in our own code (`/app.js:3:7`, the five innermost places), the version, and the
page if the app has declared it. Never the message, an address, a person or a number for one; nothing is stored in the
browser. Errors of code that isn't ours (a browser extension's) aren't told, nor the browser's harmless
"ResizeObserver loop" notice. The same error is told once a minute at
most, and 20 different ones. It draws nothing, needs no other module, and loads in Node too: one file that could stand in a repo of its own, where
what is ATEM's in it is one line, `HOME`, the address it tells.

```js
import { errors } from '@atem-lab/kit/errors.js';
const { watch, report, guard } = errors({ app: 'atem-lab.com', version: 'a1b2c3d', page: () => (PAGES.includes(location.pathname) ? location.pathname : '') });
```

- **A page**: `watch()` hears every error and rejected promise nobody caught; what it gives back ends it. To hear those
  before the module has loaded, put `<script>` + `EARLY` + `</script>` first in the `<head>`.
- **A server**: `export const handler = guard(work)` tells of what `work` throws and throws it on. Give it
  `own: ['/var/task/']` (the folder our code lies in). In a long-running Node process,
  `process.on('uncaughtExceptionMonitor', report)` hears the last one, though the process may end before it is told.
- **A framework** that catches errors itself: hand it `report`. React: `createRoot(el, { onUncaughtError: report,
  onCaughtError: report })`; Vue: `app.config.errorHandler = report`; Hono: `app.onError(async (e, c) => { await
  report(e); … })`.
- **Anything else** (no JavaScript, another language): `POST https://api.atem-lab.com/error/<app>` with the body
  `{"v":1,"where":"server","kind":"ValueError","at":[{"file":"/jobs/sum.py","line":3,"col":0}],"version":"a1b2c3d","page":""}`.
- **Another place to send to**: `to` is another server, `send: (report) => …` any other way.

`page` is told as given, so give only names you know: an address can hold somebody's id. A file's odd characters are told
as `_`, and a long path by its end, so that one name never costs the report.

An app is known to the server once it stands in the backoffice's `server/apps.ts`; its privacy text says so first. A
page with a Content-Security-Policy allows `https://api.atem-lab.com` in `connect-src`.
