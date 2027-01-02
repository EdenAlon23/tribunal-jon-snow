# 3. Host the site, the server and the database for free

22 December 2026. Accepted.

**The decision.** The site is on Vercel and shows recorded trials without a server. The server is on Render's free plan and runs the image that `main` publishes. The database is PostgreSQL on Neon's free plan.

**Why not PostgreSQL on Render as well.** Its free database expires 30 days after it is created and is then deleted. The course ends close to that date.

**Why a ready image.** The Render workspace has used up its build minutes until January. The image is built and tried by GitHub Actions.

**What it costs us.** The server sleeps after 15 minutes without a visitor and takes about a minute to wake. The site says so and keeps its recordings on show meanwhile. A restart ends a running trial, which is then recorded as failed. The server does not follow `latest` by itself, so a merge to `main` reaches it only when someone deploys it. A visitor needs an access code to start a trial, and three trials a day are allowed.

**What the server cannot do.** It has no `claude` program, so panels with a `claude-code` seat are run on a computer that has one, and are shown as not usable on the server.

**24 December 2026: it is live.** The site reaches the server at `https://tribunal-api-hli3.onrender.com`. The first deploy failed on a badly formed connection string, most likely a leftover quotation mark; the second one started after the string was corrected in Render. Checked from the site in a browser: the health check answers, a wrong access code gets 401, and the scripted trial `20261224-083709-scripted-007d` finished and serves its protocol and its budget. No trial by a real model has run on this server yet.

**30 December 2026: checked again.** After a long quiet spell the server woke in 25 seconds. The health check, the list of trials, an unknown trial (404) and a wrong access code (401) answered as the contract says, called from the live site. The trial of 24 December is still in the database. Still no trial by a real model here.

**2 January 2027: free trials are open to everyone.** This replaces the last sentence of "What it costs us". A panel made only of free OpenRouter models starts without a code, and five trials a day are allowed. Every other panel still needs the code. What a stranger can take is the day's free requests, not money: the account holds none. The reasons are in the [brief of turn 8](../briefs/2027-01-02-turn-8b.md).

**2 January 2027: the first trial by real models on this server.** Merge `5af9ecb` was deployed by hand. Then the main session, in the owner's browser, opened the front page, followed "Run one live" and pressed the button, without a code. The trial [20270102-100813-free-models-c417](https://tribunal-jon-snow.vercel.app/trials/20270102-100813-free-models-c417) ended after 6 minutes and 3 seconds with a ruling by every judge, at a cost of $0.00. It took nine calls. Two of them were turned away because one of the models was busy, for Tyrion Lannister and for Judge C; both were asked again after five seconds and answered. The recorded trial of 23 December took 5 minutes and 16 seconds, so "a few minutes" on the button holds for the two trials we have.
