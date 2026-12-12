# Agent skills

This repository vendors the Kapso WhatsApp skill package from
[`gokapso/agent-skills`](https://github.com/gokapso/agent-skills) so every agent working in this
project can use it without a separate install.

| Skill                        | Covers                                                                        |
| ---------------------------- | ----------------------------------------------------------------------------- |
| `integrate-whatsapp`         | Connect WhatsApp: onboarding, webhooks, messages, templates, media and Flows. |
| `integrate-whatsapp-calling` | WhatsApp Calling: signed call webhooks, inbound/outbound calls, media setup.  |
| `automate-whatsapp`          | Workflows, triggers, functions and workflow executions.                       |
| `observe-whatsapp`           | Logs, message delivery, webhook retries, API errors and health checks.        |

## Where they live

- `.agents/skills/<skill>/` — canonical copies. OpenCode and other agents discover this directory
  automatically.
- `.claude/skills/<skill>` — symlinks to `.agents/skills/<skill>` for Claude Code.
- `skills-lock.json` — pinned source, commit and per-skill hash. Commit it; the folders are the
  installed copy.

Do not edit files under `.agents/skills/`. Update them from upstream (see below) and keep local
project instructions in `AGENTS.md` or `docs/`.

## Restore on a fresh clone

The folders are committed, so a clone already has them. To recreate or repair them from the lock:

```bash
npx skills@1.10.1 install -y -a opencode -a claude-code
```

## Update to a newer upstream version

```bash
npx skills@1.10.1 update -p --source gokapso/agent-skills
```

Then review the diff, run `bun run fmt`, and commit the updated folders together with
`skills-lock.json`.

## Credentials

The skills read the Kapso API from the environment. Copy the variables into your local `.env`
(git-ignored) and never commit real keys:

```bash
KAPSO_API_BASE_URL=https://api.kapso.ai
KAPSO_API_KEY=your-api-key
```

Get the key at <https://app.kapso.ai>. The skills prefer an authenticated Kapso CLI when it is
available:

```bash
kapso login
kapso status
```

Without credentials the skills still load, but they cannot call the API.

## Security

Skills run with the agent's full permissions, including shell access to this repository. The package
is pinned by hash in `skills-lock.json` and was reviewed when vendored; treat upstream updates as code
changes and review them before committing. The installer reports audit results at
<https://skills.sh/gokapso/agent-skills>.
