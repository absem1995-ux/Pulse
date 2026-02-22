# Pulse Admin — AI Admin Assistant

An autonomous admin assistant that manages tasks, calendar, emails, notes, and leads. Built for professionals who need help staying organized.

## What It Does

- **Task Management** — Create, track, and complete tasks with AI prioritization
- **Calendar** — Schedule meetings, set reminders
- **Email** — Triage and categorize emails, draft responses
- **Notes** — Meeting notes, document storage, search
- **Leads/CRM** — Track prospects through your pipeline

## Quick Start

```bash
# Install
cd skills/pulse-admin
npm install

# Configure
cp config/pulse-config.template.json config/pulse-config.json
# Edit with your API keys and preferences

# Run
node scripts/pulse-admin.js
```

## Commands

| Command | What it does |
|---------|--------------|
| `task add "Buy groceries"` | Add a task |
| `task list` | List all tasks |
| `task complete <id>` | Mark task done |
| `calendar today` | Show today's schedule |
| `calendar add "Meeting" 2pm` | Schedule meeting |
| `email triage` | Sort inbox by priority |
| `note add "Meeting notes"` | Create a note |
| `lead add "John Doe"` | Add a lead |
| `lead list` | Show pipeline |

## Configuration

Edit `config/pulse-config.json`:

```json
{
  "user": {
    "name": "Your Name",
    "timezone": "UTC"
  },
  "openai": {
    "apiKey": "${OPENAI_API_KEY}"
  },
  "features": {
    "tasks": true,
    "calendar": true,
    "email": true,
    "notes": true,
    "crm": true
  }
}
```

## Skills

- **Task Management** — AI-prioritized todo list with overdue detection
- **Calendar** — Event scheduling and reminder management  
- **Email** — Smart triage and AI response drafting
- **Notes** — Document storage with search
- **CRM** — Lead pipeline with stage tracking

## Requirements

- Node.js 18+
- OpenAI API key (for AI features)
- Optional: Gmail, Google Calendar APIs (for sync)

## Documentation

See `references/` folder for detailed documentation on each module.
