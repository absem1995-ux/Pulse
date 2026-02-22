/**
 * Google OAuth Manager
 * Handles OAuth2 flow for Gmail and Google Calendar
 * 
 * Setup:
 * 1. Go to https://console.cloud.google.com
 * 2. Create a project
 * 3. Enable Gmail API and Google Calendar API
 * 4. Create OAuth credentials (Desktop app)
 * 5. Download credentials.json
 * 6. Run: node oauth-server.js to authenticate
 */

const fs = require('fs');
const path = require('path');
const { google } = require('googleapis');

// Config
const CONFIG_DIR = path.join(__dirname, '..', 'config');
const TOKENS_FILE = path.join(CONFIG_DIR, 'google-tokens.json');
const CREDENTIALS_FILE = path.join(CONFIG_DIR, 'google-credentials.json');

// OAuth2 scopes
const SCOPES = [
  'https://www.googleapis.com/auth/gmail.readonly',
  'https://www.googleapis.com/auth/gmail.send',
  'https://www.googleapis.com/auth/gmail.labels',
  'https://www.googleapis.com/auth/calendar',
  'https://www.googleapis.com/auth/calendar.events'
];

/**
 * Load OAuth2 credentials from file
 */
function loadCredentials() {
  if (fs.existsSync(CREDENTIALS_FILE)) {
    return JSON.parse(fs.readFileSync(CREDENTIALS_FILE, 'utf8'));
  }
  return null;
}

/**
 * Load stored tokens
 */
function loadTokens() {
  if (fs.existsSync(TOKENS_FILE)) {
    return JSON.parse(fs.readFileSync(TOKENS_FILE, 'utf8'));
  }
  return null;
}

/**
 * Save tokens to file
 */
function saveTokens(tokens) {
  fs.writeFileSync(TOKENS_FILE, JSON.stringify(tokens, null, 2));
  console.log('✅ Tokens saved to', TOKENS_FILE);
}

/**
 * Create OAuth2 client
 */
function createOAuth2Client() {
  const credentials = loadCredentials();
  
  if (!credentials) {
    throw new Error('No credentials.json found. See setup instructions.');
  }
  
  const { client_secret, client_id, redirect_uris } = credentials.installed;
  
  return new google.auth.OAuth2(
    client_id,
    client_secret,
    redirect_uris[0]
  );
}

/**
 * Check if we have valid tokens
 */
function isAuthenticated() {
  const tokens = loadTokens();
  return tokens !== null;
}

/**
 * Get authenticated client
 */
async function getAuthenticatedClient() {
  const oauth2Client = createOAuth2Client();
  const tokens = loadTokens();
  
  if (tokens) {
    oauth2Client.setCredentials(tokens);
    
    // Check if token needs refresh
    if (tokens.expiry_date && tokens.expiry_date < Date.now()) {
      console.log('🔄 Refreshing access token...');
      const { credentials } = await oauth2Client.refreshAccessToken();
      oauth2Client.setCredentials(credentials);
      saveTokens(credentials);
    }
    
    return oauth2Client;
  }
  
  return null;
}

/**
 * Generate auth URL and return it
 */
function getAuthUrl() {
  const oauth2Client = createOAuth2Client();
  return oauth2Client.generateAuthUrl({
    access_type: 'offline',
    scope: SCOPES
  });
}

/**
 * Exchange code for tokens
 */
async function getTokensFromCode(code) {
  const oauth2Client = createOAuth2Client();
  const { tokens } = await oauth2Client.getToken(code);
  saveTokens(tokens);
  return tokens;
}

/**
 * Gmail API wrapper
 */
class GmailClient {
  constructor() {
    this.auth = null;
    this.gmail = null;
  }
  
  async init() {
    this.auth = await getAuthenticatedClient();
    if (this.auth) {
      this.gmail = google.gmail({ version: 'v1', auth: this.auth });
      return true;
    }
    return false;
  }
  
  async isReady() {
    if (!this.gmail) {
      return await this.init();
    }
    return true;
  }
  
  // List recent emails
  async listEmails(maxResults = 10) {
    if (!await this.isReady()) throw new Error('Not authenticated');
    
    const response = await this.gmail.users.messages.list({
      userId: 'me',
      maxResults: maxResults
    });
    
    const messages = response.data.messages || [];
    const emails = [];
    
    for (const msg of messages) {
      const detail = await this.gmail.users.messages.get({
        userId: 'me',
        id: msg.id
      });
      
      const headers = detail.data.payload.headers;
      const getHeader = name => headers.find(h => h.name === name)?.value || '';
      
      emails.push({
        id: msg.id,
        subject: getHeader('Subject'),
        from: getHeader('From'),
        to: getHeader('To'),
        date: getHeader('Date'),
        snippet: detail.data.snippet
      });
    }
    
    return emails;
  }
  
  // Send email
  async sendEmail(to, subject, body) {
    if (!await this.isReady()) throw new Error('Not authenticated');
    
    const message = [
      'To: ' + to,
      'Subject: ' + subject,
      '',
      body
    ].join('\n');
    
    const encodedMessage = Buffer.from(message).toString('base64');
    
    await this.gmail.users.messages.send({
      userId: 'me',
      requestBody: {
        raw: encodedMessage
      }
    });
    
    return { success: true };
  }
  
  // Get labels
  async getLabels() {
    if (!await this.isReady()) throw new Error('Not authenticated');
    
    const response = await this.gmail.users.labels.list({
      userId: 'me'
    });
    
    return response.data.labels || [];
  }
}

/**
 * Calendar API wrapper
 */
class CalendarClient {
  constructor() {
    this.auth = null;
    this.calendar = null;
  }
  
  async init() {
    this.auth = await getAuthenticatedClient();
    if (this.auth) {
      this.calendar = google.calendar({ version: 'v3', auth: this.auth });
      return true;
    }
    return false;
  }
  
  async isReady() {
    if (!this.calendar) {
      return await this.init();
    }
    return true;
  }
  
  // List events
  async listEvents(timeMin = null, timeMax = null, maxResults = 10) {
    if (!await this.isReady()) throw new Error('Not authenticated');
    
    const params = {
      calendarId: 'primary',
      timeMin: timeMin || new Date().toISOString(),
      maxResults: maxResults,
      singleEvents: true,
      orderBy: 'startTime'
    };
    
    if (timeMax) params.timeMax = timeMax;
    
    const response = await this.calendar.events.list(params);
    return (response.data.items || []).map(event => ({
      id: event.id,
      summary: event.summary,
      description: event.description,
      location: event.location,
      start: event.start.dateTime || event.start.date,
      end: event.end.dateTime || event.end.date,
      attendees: event.attendees
    }));
  }
  
  // Create event
  async createEvent(summary, startTime, endTime, description = '', location = '') {
    if (!await this.isReady()) throw new Error('Not authenticated');
    
    const event = {
      summary,
      description,
      location,
      start: {
        dateTime: startTime,
        timeZone: 'UTC'
      },
      end: {
        dateTime: endTime,
        timeZone: 'UTC'
      }
    };
    
    const response = await this.calendar.events.insert({
      calendarId: 'primary',
      resource: event
    });
    
    return response.data;
  }
  
  // Delete event
  async deleteEvent(eventId) {
    if (!await this.isReady()) throw new Error('Not authenticated');
    
    await this.calendar.events.delete({
      calendarId: 'primary',
      eventId: eventId
    });
    
    return { success: true };
  }
}

// Export
module.exports = {
  getAuthUrl,
  getTokensFromCode,
  isAuthenticated,
  GmailClient,
  CalendarClient
};
