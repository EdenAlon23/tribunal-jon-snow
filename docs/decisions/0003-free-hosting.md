# 3. Host the site, the server and the database for free

22 December 2026. Accepted.

**The decision.** The site is on Vercel and shows recorded trials without a server. The server is on Render's free plan and runs the image that `main` publishes. The database is PostgreSQL on Neon's free plan.

**Why not PostgreSQL on Render as well.** Its free database expires 30 days after it is created and is then deleted. The course ends close to that date.

**Why a ready image.** The Render workspace has used up its build minutes until January. The image is built and tried by GitHub Actions.

**What it costs us.** The server sleeps after 15 minutes without a visitor and takes about a minute to wake. The site says so and keeps its recordings on show meanwhile. A restart ends a running trial, which is then recorded as failed. The server does not follow `latest` by itself, so a merge to `main` reaches it only when someone deploys it. A visitor needs an access code to start a trial, and three trials a day are allowed.

**What the server cannot do.** It has no `claude` program, so panels with a `claude-code` seat are run on a computer that has one, and are shown as not usable on the server.
