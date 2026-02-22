/**
 * Notification Skill - Mock Mode
 * 
 * In production, connects to Slack, Discord, SMS, Email
 * For now, simulates notifications
 */

const fs = require('fs');
const path = require('path');

const DATA_DIR = path.join(__dirname, '..', '..', 'data');

function ensureDir() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
}

class NotificationSkill {
  constructor() {
    this.name = 'Notifications';
    this.enabled = true;
    this.channels = ['console']; // console, slack, discord, email, sms
  }

  getStorage() {
    ensureDir();
    const file = path.join(DATA_DIR, 'notifications.json');
    return fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : [];
  }

  saveStorage(notifications) {
    fs.writeFileSync(path.join(DATA_DIR, 'notifications.json'), JSON.stringify(notifications, null, 2));
  }

  async execute(action, params) {
    if (!this.enabled) {
      return { error: 'Notification skill is disabled' };
    }

    switch (action) {
      case 'send':
      case 'notify':
        return this.sendNotification(params);
      case 'list':
      case 'history':
        return this.getHistory(params);
      case 'alert':
        return this.createAlert(params);
      default:
        return { error: `Unknown action: ${action}` };
    }
  }

  sendNotification(params) {
    const notifications = this.getStorage();
    const notification = {
      id: 'notif_' + Date.now(),
      title: params.title,
      message: params.message || params.content || '',
      channel: params.channel || 'console',
      type: params.type || 'info', // info, warning, error, success
      sentAt: new Date().toISOString(),
      read: false
    };
    
    notifications.unshift(notification);
    this.saveStorage(notifications);
    
    // Simulate sending
    const icons = { info: 'ℹ️', warning: '⚠️', error: '❌', success: '✅' };
    console.log(`${icons[notification.type] || '📢'} ${notification.title}: ${notification.message}`);
    
    return { success: true, notification };
  }

  getHistory(params = {}) {
    const notifications = this.getStorage();
    let filtered = notifications;
    
    if (params.unread) {
      filtered = filtered.filter(n => !n.read);
    }
    if (params.channel) {
      filtered = filtered.filter(n => n.channel === params.channel);
    }
    
    return { 
      success: true, 
      notifications: filtered.slice(0, params.limit || 20),
      count: filtered.length 
    };
  }

  createAlert(params) {
    // Pre-configured alerts
    const alerts = {
      task_overdue: {
        title: 'Task Overdue',
        message: params.task ? `"${params.task}" is overdue!` : 'A task is overdue',
        type: 'warning'
      },
      event_reminder: {
        title: 'Event Reminder',
        message: params.event ? `"${params.event}" starts soon` : 'You have an upcoming event',
        type: 'info'
      },
      lead_followup: {
        title: 'Lead Follow-up',
        message: params.lead ? `Time to follow up with ${params.lead}` : 'Follow up on a lead',
        type: 'info'
      },
      daily_summary: {
        title: 'Daily Summary',
        message: 'Here\'s your daily summary',
        type: 'info'
      }
    };
    
    const alertType = params.type || 'daily_summary';
    const alert = alerts[alertType];
    
    if (!alert) {
      return { error: 'Unknown alert type. Available: task_overdue, event_reminder, lead_followup, daily_summary' };
    }
    
    return this.sendNotification({
      ...params,
      title: alert.title,
      message: params.message || alert.message,
      type: alert.type,
      channel: params.channel || 'console'
    });
  }
}

module.exports = NotificationSkill;
