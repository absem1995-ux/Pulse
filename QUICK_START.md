# Quick Start - Pulse Admin

## Setup

```bash
cd skills/pulse-admin

# Copy config template
cp config/pulse-config.template.json config/pulse-config.json

# Edit with your settings
nano config/pulse-config.json
```

## Usage

### Tasks
```bash
# Add a task
node scripts/pulse-admin.js task add "Review proposal" --priority high

# List tasks
node scripts/pulse-admin.js task list

# Complete a task
node scripts/pulse-admin.js task complete task_1234567890
```

### Calendar
```bash
# Add event
node scripts/pulse-admin.js calendar add "Team meeting" "2026-02-22T10:00"

# Today's schedule
node scripts/pulse-admin.js calendar today
```

### Notes
```bash
# Add note
node scripts/pulse-admin.js note add "Meeting notes" --description "Discussed Q1 goals"

# Search notes
node scripts/pulse-admin.js note search "Q1"
```

### Leads/CRM
```bash
# Add lead
node scripts/pulse-admin.js lead add "John Doe" --email john@example.com --value 5000

# List leads
node scripts/pulse-admin.js lead list

# Update stage
node scripts/pulse-admin.js lead stage lead_1234567890 qualified
```

## Data

All data is stored locally in `data/`:
- `tasks.json` - Your task list
- `calendar.json` - Scheduled events
- `notes.json` - Your notes
- `leads.json` - CRM leads

## Help

```bash
node scripts/pulse-admin.js --help
```
