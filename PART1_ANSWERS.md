# Part 1: Written questions

## 1. Describe a time the requirements were unclear. What did you do?

At Saramin Vietnam I led the migration from the old system to the new one. The request was simply "move all the data", but we ran the migration every week before go-live, and the client's sales team was already entering new data in the new system. Nobody had decided what a re-run should do with those edits. I wrote down the concrete cases (a record changed only on the old system, only on the new one, or on both) and proposed one rule to the client: the new system wins. Once they agreed, I built a re-run guard that skips every record edited on the new system since the last load (one case still slipped through; see question 2), and I recorded the rule in the changelog so the team and our AI tools worked from the same decision.

## 2. Tell us about a time AI-generated code was wrong or risky. How did you catch it and what did you do?

On the Saramin migration, I used Claude Code to write the re-run guard that skips records users had already edited on the new system. It decided "edited" from the `updated_at` column, and I accepted that in review. But changing a password or a role did not update that column, so one re-run in November overwrote a few admin accounts with their old passwords and roles. I restored them from backup the same day and fixed the logic that decides whether a record has changed. The bigger change was the process: every real run now starts with a preview report that I check first, and later that report stopped us from deleting 952 records by mistake.

## 3. What is the fastest you have shipped something real? What did you choose to skip or defer to get there?

The fastest was a production fix on the launch day of Play In The Box, the sales site for THE FIRST FAN x G-Dragon: about 20,000 users came at once and p95 latency reached 38 seconds. We scaled out the Next.js service within 10 minutes to keep sales going, then found the cause and had the real fix in production within about two hours. I limited that fix to what removed the load: public pages behind CloudFront edge caching, the heaviest pages moved to client-side rendering, and fixed cache rules. A waiting room in front of checkout could not be built that day, so I proposed it as the next step, and the client added it later. What I did not skip was load testing: k6 tests showed p95 at 620 ms before we opened sales again.

## 4. How do you keep quality high when AI makes it easy to produce a lot of code quickly?

I treat AI output like a pull request from a fast new teammate: nothing merges until I can explain it. For each project I set up the context the AI works from: a CLAUDE.md with the architecture and rules (for example "do not invent; if something is unclear, ask"), and a changelog entry required for every feature. I review the team's changes every day and backfill any missing changelog, so the AI reads the real history instead of guessing. Generated code goes through a separate review agent and then the tests, and CI enforces the rules people forget; at Saramin that includes ArchUnit tests that fail the build if a module breaks the layer boundaries. Finally, I keep changes small: a 200-line diff I can actually read is worth more than 2,000 lines I can only skim.

## Links and work I am proud of

Most of my recent work is private client work, so here is what I built and my role:

- **Saramin Vietnam** (recruitment platform; Next.js, React, Java Spring Boot, Postgres, Elasticsearch, Kafka for CV processing): I owned the Product, Job and Placement modules, led the data migration from the old system, rebuilt the admin app and worked on SEO. I also set up the AI tooling for the three repos (agents, skills, changelog rules) that the whole team uses.
- **Play In The Box, THE FIRST FAN x G-Dragon** (Korean commerce site, about 110K users; Next.js, NestJS, AWS ECS, RDS): main web developer, also on the backend. Designed the fix after the launch-day traffic incident (edge caching, client-side rendering for heavy pages, cache rules, autoscaling): p95 from 38 s to 620 ms, checked with k6.
- **Harnix** (platform for embedding AI agents into products; FastAPI, Postgres, Redis): co-developer, about 350 commits.
- **My iOS apps on the App Store**, built and published on my own: https://apps.vanthuongdao.id.vn
- **This take-home**: https://github.com/chuthuong2004/moviq-seats
