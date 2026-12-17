# Part 1: Written questions

## 1. Describe a time the requirements were unclear. What did you do?

At Saramin Vietnam I led the migration from the old system to the new one. The request was simply "move all the data", but nobody had decided what happens when we run the migration again after users have already started editing on the new system, and we had to run it several times before go-live. Instead of guessing, I wrote down the concrete cases (a row changed only on the old system, only on the new one, or on both) and took them to the client with one proposal: the new system wins. Once they agreed, I built a re-run guard that skips every row edited on the new system since the last load, so the final run could never overwrite users' work. I also recorded the rule in the changelog, so the team and our AI tools all worked from the same decision.

## 2. Tell us about a time AI-generated code was wrong or risky. How did you catch it and what did you do?

In Harnix Growth, an outreach tool I built that emails small businesses only after a human approves each draft, the AI's first version of the send flow had two risks. A double click or a second request could send the same email twice, and every failed send was offered for retry, including timeouts and 5xx errors from the email API, where the email may already have been delivered. I caught it while reviewing the send path, because sending email cannot be undone. I changed it so a send first claims the row in one atomic update (approved to queued), and only the request that wins the claim calls the email API. Retry is now allowed only for 4xx responses, where we know nothing was sent. Anything else is marked "unknown" and needs a person to check. I added tests for the double send and for each retry case.

## 3. What is the fastest you have shipped something real? What did you choose to skip or defer to get there?

Harnix Growth went from its first commit to a working lead finder and outreach tool in about five days. It finds Vietnamese small businesses with websites, reads up to five pages per site to collect signals, scores each lead with reasons, and drafts a short email that is sent only after approval. To get there I skipped hosting, user accounts and multi-user support: it runs on one machine, and email defaults to a dry-run mode that writes .eml files instead of sending. I did not skip the parts that are expensive to get wrong: approval before any send, rate limits and robots.txt when reading websites, protection against requests to internal addresses, and the no-double-send rule above.

## 4. How do you keep quality high when AI makes it easy to produce a lot of code quickly?

I treat AI output like a pull request from a fast new teammate: nothing merges until I can explain it. For each project I set up the context the AI works from: a CLAUDE.md with the architecture and rules (for example "do not invent; if something is unclear, ask"), and a changelog entry required for every feature. I review the team's changes every day and backfill any missing changelog, so the AI reads the real history instead of guessing. Generated code goes through a separate review agent and then the tests, and CI enforces the rules people forget; at Saramin that includes ArchUnit tests that fail the build if a module breaks the layer boundaries. Finally, I keep changes small. A 200-line diff I can actually read is worth more than 2,000 lines I can only skim.

## Links and work I am proud of

Most of my recent work is private client work, so here is what I built and my role:

- **Saramin Vietnam** (recruitment platform; Next.js, React, Java Spring Boot, Postgres, Elasticsearch, Kafka): I owned the Product, Job and Placement modules, led the data migration from the old system, rebuilt the admin app and worked on SEO. I also set up the AI tooling for the three repos (agents, skills, changelog rules) that the whole team uses.
- **PITB** (Korean commerce platform; Next.js, NestJS, AWS ECS, RDS): fullstack work, including the fixes after a launch-day traffic incident (caching, rate limiting by the real client IP, load headroom).
- **Harnix** (platform for embedding AI agents into products; FastAPI, Postgres, Redis): co-developer, about 350 commits. **Harnix Growth**: built almost entirely by me (65 of 66 commits).
- **This take-home**: https://github.com/<your-account>/moviq-seats
