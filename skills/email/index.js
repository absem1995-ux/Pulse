/**
 * Email Skill - Mock Mode
 * 
 * In production, this would connect to Gmail/Outlook via OAuth
 * For now, simulates email operations
 */

const fs = require('fs');
const path = require('path');

const DATA_DIR = path.join(__dirname, '..', '..', 'data');

function ensureDir() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
}

class EmailSkill {
  constructor() {
    this.name = 'Email Management';
    this.enabled = true;
  }

  getStorage() {
    ensureDir();
    const file = path.join(DATA_DIR, 'emails.json');
    return fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : [];
  }

  saveStorage(emails) {
    fs.writeFileSync(path.join(DATA_DIR, 'emails.json'), JSON.stringify(emails, null, 2));
  }

  async execute(action, params) {
    if (!this.enabled) {
      return { error: 'Email skill is disabled' };
    }

    switch (action) {
      case 'list':
      case 'inbox':
        return this.listEmails(params);
      case 'send':
      case 'compose':
        return this.sendEmail(params);
      case 'triage':
        return this.triageEmails(params);
      case 'draft':
        return this.createDraft(params);
      default:
        return { error: `Unknown action: ${action}` };
    }
  }

  listEmails(params = {}) {
    const emails = this.getStorage();
    let filtered = emails;
    
    if (params.unread) {
      filtered = filtered.filter(e => !e.read);
    }
    if (params.label) {
      filtered = filtered.filter(e => e.labels && e.labels.includes(params.label));
    }
    
    return { 
      success: true, 
      emails: filtered.slice(0, params.limit || 20),
      count: filtered.length 
    };
  }

  sendEmail(params) {
    const emails = this.getStorage();
    const email = {
      id: 'email_' + Date.now(),
      from: params.from || 'user@example.com',
      to: params.to,
      subject: params.subject,
      body: params.body || params.content || '',
      labels: ['sent'],
      read: true,
      sentAt: new Date().toISOString()
    };
    emails.push(email);
    this.saveStorage(emails);
    console.log(`📧 Email sent to: ${params.to}`);
    return { success: true, email };
  }

  triageEmails(params) {
    // Mock triage - categorizes emails
    const emails = this.getStorage();
    
    const categories = {
      urgent: [],
      important: [],
      newsletter: [],
      promotional: [],
      social: []
    };
    
    emails.forEach(email => {
      const subject = (email.subject || '').toLowerCase();
      const from = (email.from || '').toLowerCase();
      
      if (subject.includes('urgent') || subject.includes('asap') || subject.includes('important')) {
        categories.urgent.push(email);
      } else if (subject.includes('newsletter')) {
        categories.newsletter.push(email);
      } else if (subject.includes('sale') || subject.includes('discount')) {
        categories.promotional.push(email);
      } else {
        categories.important.push(email);
      }
    });
    
    return { 
      success: true, 
      categories,
      summary: {
        urgent: categories.urgent.length,
        important: categories.important.length,
        newsletter: categories.newsletter.length,
        promotional: categories.promotional.length
      }
    };
  }

  createDraft(params) {
    const emails = this.getStorage();
    const draft = {
      id: 'draft_' + Date.now(),
      to: params.to,
      subject: params.subject,
      body: params.body || params.content || '',
      labels: ['draft'],
      read: false,
      createdAt: new Date().toISOString()
    };
    emails.push(draft);
    this.saveStorage(emails);
    console.log(`📧 Draft saved: ${params.subject}`);
    return { success: true, draft };
  }
}

module.exports = EmailSkill;
