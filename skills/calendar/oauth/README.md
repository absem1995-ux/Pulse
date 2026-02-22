# Google OAuth Setup

## Prerequisites

1. **Google Cloud Project**
   - Go to https://console.cloud.google.com
   - Create a new project

2. **Enable APIs**
   - Gmail API
   - Google Calendar API

3. **Configure OAuth Consent**
   - Go to APIs & Services > OAuth consent screen
   - Choose "External"
   - Add your email as a test user (required for local development)

4. **Create Credentials**
   - Go to APIs & Services > Credentials
   - Create OAuth client ID (Desktop app)
   - Download the JSON file

## Setup Steps

### Step 1: Save Credentials

```bash
# Copy your downloaded credentials
cp ~/Downloads/client_secret_xxx.json config/google-credentials.json
```

### Step 2: Run OAuth Server

```bash
cd skills/pulse-admin
npm install googleapis open
node skills/calendar/oauth/oauth-server.js
```

This will:
- Open browser with Google login
- Request permissions
- Save tokens to `config/google-tokens.json`

### Step 3: Test

```bash
# Check if authenticated
node pulse-orchestrator.js status
```

## Files Created

- `config/google-credentials.json` - Your OAuth client ID/secret (YOU provide this)
- `config/google-tokens.json` - Access/refresh tokens (created after auth)

## Security

- Never commit `google-credentials.json` or `google-tokens.json` to git
- Add to `.gitignore`
- If tokens expire, run `oauth-server.js` again to refresh

## API Usage

Once authenticated:

```javascript
const { GmailClient, CalendarClient } = require('./skills/calendar/oauth/google-oauth');

const gmail = new GmailClient();
const emails = await gmail.listEmails();

const calendar = new CalendarClient();
const events = await calendar.listEvents();
```
