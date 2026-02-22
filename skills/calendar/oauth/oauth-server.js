/**
 * OAuth Server - Run this to authenticate with Google
 * 
 * Usage:
 *   node oauth-server.js
 * 
 * This will:
 * 1. Open browser with Google OAuth consent screen
 * 2. Handle callback
 * 3. Save tokens to config/google-tokens.json
 */

const http = require('http');
const { google } = require('googleapis');
const fs = require('fs');
const path = require('path');
const open = require('open');

const CONFIG_DIR = path.join(__dirname, '..', '..', 'config');
const TOKENS_FILE = path.join(CONFIG_DIR, 'google-tokens.json');
const CREDENTIALS_FILE = path.join(CONFIG_DIR, 'google-credentials.json');

const SCOPES = [
  'https://www.googleapis.com/auth/gmail.readonly',
  'https://www.googleapis.com/auth/gmail.send',
  'https://www.googleapis.com/auth/gmail.labels',
  'https://www.googleapis.com/auth/calendar',
  'https://www.googleapis.com/auth/calendar.events'
];

// Check for credentials
if (!fs.existsSync(CREDENTIALS_FILE)) {
  console.log(`
❌ Missing: config/google-credentials.json

To get credentials:
1. Go to https://console.cloud.google.com
2. Create a new project
3. Enable Gmail API and Google Calendar API
4. Go to APIs & Services > Credentials
5. Create OAuth client ID (Desktop app)
6. Download credentials.json
7. Save it as config/google-credentials.json

Or create a test version:
  - In Google Cloud Console, go to OAuth consent screen
  - Select "External"
  - Add your email as test user
  - Then create credentials
`);
  process.exit(1);
}

const credentials = JSON.parse(fs.readFileSync(CREDENTIALS_FILE, 'utf8'));
const { client_secret, client_id, redirect_uris } = credentials.installed;
const oauth2Client = new google.auth.OAuth2(client_id, client_secret, redirect_uris[0]);

// Create HTTP server to handle callback
const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, 'http://localhost:3000');
    const code = url.searchParams.get('code');
    
    if (code) {
      const { tokens } = await oauth2Client.getToken(code);
      oauth2Client.setCredentials(tokens);
      
      // Save tokens
      fs.writeFileSync(TOKENS_FILE, JSON.stringify(tokens, null, 2));
      
      res.writeHead(200, { 'Content-Type': 'text/html' });
      res.end(`
        <h1>✅ Authentication Successful!</h1>
        <p>Tokens saved. You can close this window.</p>
        <script>setTimeout(() => window.close(), 2000)</script>
      `);
      
      console.log('✅ Tokens saved!');
      server.close();
      process.exit(0);
    } else {
      res.writeHead(400, { 'Content-Type': 'text/html' });
      res.end('<h1>❌ No auth code received</h1>');
    }
  } catch (e) {
    console.error('Error:', e.message);
    res.writeHead(500, { 'Content-Type': 'text/html' });
    res.end('<h1>❌ Error: ' + e.message + '</h1>');
  }
});

server.listen(3000, async () => {
  const authUrl = oauth2Client.generateAuthUrl({
    access_type: 'offline',
    scope: SCOPES
  });
  
  console.log(`
🔐 Google OAuth Authentication
----------------------------
Opening browser for authentication...
If browser doesn't open, visit:
${authUrl}
  `);
  
  await open(authUrl);
});
