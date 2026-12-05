# AI style integration — development draft
Backup: backup/pre-ai-style. Development: feature/ai-style. Do not merge until tests pass.
Existing studio and recipe logic untouched. New AI panel in index.html, navigation in boot.js, client ai/app.js, cache revision in sw.js.
Worker draft cloudflare/worker.js; deploy separately to existing photo-style-ai Worker only after review. Existing AI and APP_PASSWORD bindings retained; create D1 database, run cloudflare/schema.sql and bind as QUOTA. Do not put password in GitHub. CORS allows https://js-0823.github.io (origin, not path).
Six prompts: soft (original watercolor-like), classic, three, watercolor, pencil, oil. Model is the previously tested FLUX.2 Klein 4B; new dimensions and prompts not tested.
Authentication: signed 30-day bearer token in localStorage; logout clears local token; password rotation invalidates tokens. Add login rate limiting before production; origin check is not authentication.
Quota: atomic D1 reservation, 5 attempts per UTC day across family, failures count. This is a provisional count cap, NOT verified Cloudflare free usage protection. Confirm pricing, free plan and actual model usage before enabling; other account usage not counted. Consider separate quota and abuse controls. 
Aspect: requested dimensions rounded to multiples of 16 and clamped to 256–768; extreme ratios not preserved. Verify model dimension constraints and actual output; exact aspect preservation not implemented. JPEG result assumed from prior test; verify MIME and iOS share/download. HEIC decoding depends on browser.
Privacy: AI sends photo to Cloudflare; normal editing remains local. No image storage added by this code.
Tests pending: syntax, browser navigation and existing editing/recipe, PWA cache upgrade, wrong password, session expiry/logout, quota concurrency, CORS, six styles, portrait/landscape, save on iOS, billing limits. No production deployment yet.

## Latest revision
Removed five-request cap at user's request. Provider Workers Free quota is the actual enforcement; verify account plan before production. D1 counts attempts, not neurons. Login throttled per IP to ten attempts per fixed 15-minute window using existing table; distributed attacks and D1 exhaustion remain possible. Output canvas preserves original aspect approximately to pixel rounding using contain fit (white margins possible). Redeploy updated Worker manually; no live tests or production merge yet.
