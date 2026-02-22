/**
 * Pulse Dashboard
 * 
 * Usage:
 *   node dashboard.js           # Start dashboard server
 *   node dashboard.js --view   # Show current stats
 */

const fs = require('fs');
const path = require('path');

const DATA_DIR = path.join(__dirname, 'data');

// ============== DATA LOADERS ==============

function loadTasks() {
  const file = path.join(DATA_DIR, 'tasks.json');
  return fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : [];
}

function loadCalendar() {
  const file = path.join(DATA_DIR, 'calendar.json');
  return fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : [];
}

function loadNotes() {
  const file = path.join(DATA_DIR, 'notes.json');
  return fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : [];
}

function loadLeads() {
  const file = path.join(DATA_DIR, 'leads.json');
  return fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : [];
}

function loadEvents() {
  const file = path.join(DATA_DIR, 'events.json');
  return fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : [];
}

// ============== DASHBOARD ==============

function getStats() {
  const tasks = loadTasks();
  const calendar = loadCalendar();
  const notes = loadNotes();
  const leads = loadLeads();
  const events = loadEvents();
  const emailsFile = path.join(DATA_DIR, 'emails.json');
  const emails = fs.existsSync(emailsFile) ? JSON.parse(fs.readFileSync(emailsFile, 'utf8')) : [];
  const notificationsFile = path.join(DATA_DIR, 'notifications.json');
  const notifications = fs.existsSync(notificationsFile) ? JSON.parse(fs.readFileSync(notificationsFile, 'utf8')) : [];
  
  const completedTasks = tasks.filter(t => t.status === 'completed').length;
  const pendingTasks = tasks.filter(t => t.status === 'pending').length;
  const overdueTasks = tasks.filter(t => t.dueDate && new Date(t.dueDate) < new Date() && t.status !== 'completed').length;
  
  const leadsByStage = {};
  leads.forEach(l => {
    leadsByStage[l.stage] = (leadsByStage[l.stage] || 0) + 1;
  });
  
  const totalPipeline = leads.reduce((sum, l) => sum + (parseInt(l.value) || 0), 0);
  
  return {
    tasks: {
      total: tasks.length,
      completed: completedTasks,
      pending: pendingTasks,
      overdue: overdueTasks,
      highPriority: tasks.filter(t => t.priority === 'high' && t.status !== 'completed').length
    },
    calendar: {
      total: calendar.length,
      upcoming: calendar.filter(e => new Date(e.startTime) > new Date()).length,
      today: calendar.filter(e => e.startTime.startsWith(new Date().toISOString().split('T')[0])).length
    },
    notes: {
      total: notes.length
    },
    crm: {
      total: leads.length,
      byStage: leadsByStage,
      totalValue: totalPipeline
    },
    email: {
      total: emails.length,
      sent: emails.filter(e => e.labels && e.labels.includes('sent')).length,
      inbox: emails.filter(e => !e.labels || !e.labels.includes('sent')).length,
      unread: emails.filter(e => !e.read).length
    },
    notifications: {
      total: notifications.length,
      unread: notifications.filter(n => !n.read).length
    },
    integrations: {
      gmail: 'not_configured',
      googleCalendar: 'not_configured',
      outlook: 'not_configured',
      notion: 'not_configured',
      slack: 'not_configured'
    }
  };
}

function renderDashboard() {
  const stats = getStats();
  const now = new Date().toISOString();
  
  console.log(`
╔══════════════════════════════════════════════════════════════════╗
║                    PULSE ADMIN DASHBOARD                        ║
║                    ${now.split('T')[0]} ${now.split('T')[1].split('.')[0]}                                 ║
╚══════════════════════════════════════════════════════════════════╝

┌─────────────────────────────────────────────────────────────────┐
│  📋 TASKS                                    │  📅 CALENDAR    │
├──────────────────────────────────────────────┼──────────────────┤
│  Total:     ${String(stats.tasks.total).padEnd(8)}  │  Total:  ${String(stats.calendar.total).padEnd(12)} │
│  Pending:   ${String(stats.tasks.pending).padEnd(8)}  │  Today:  ${String(stats.calendar.today).padEnd(12)} │
│  Completed: ${String(stats.tasks.completed).padEnd(8)}  │  Upcoming: ${String(stats.calendar.upcoming).padEnd(8)}│
│  High Prio: ${String(stats.tasks.highPriority).padEnd(8)}                  │
└──────────────────────────────────────────────┴──────────────────┘

┌─────────────────────────────────────────────────────────────────┐
│  📝 NOTES                                     │  📧 EMAIL       │
├──────────────────────────────────────────────┼──────────────────┤
│  Total: ${String(stats.notes.total).padEnd(28)} │  Total: ${String(stats.email.total).padEnd(14)} │
│                                                │  Sent:  ${String(stats.email.sent).padEnd(14)} │
│                                                │  Inbox: ${String(stats.email.inbox).padEnd(14)} │
└──────────────────────────────────────────────┴──────────────────┘

┌─────────────────────────────────────────────────────────────────┐
│  👥 CRM (Pipeline)                             │  🔔 NOTIFICATIONS│
├──────────────────────────────────────────────┼──────────────────┤
│  Total: ${String(stats.crm.total).padEnd(28)} │  Total: ${String(stats.notifications.total).padEnd(14)} │
│  Value: $${String(stats.crm.totalValue).padEnd(27)}│  Unread:${String(stats.notifications.unread).padEnd(14)} │
└──────────────────────────────────────────────┴──────────────────┘
  Pipeline Stages:
${Object.entries(stats.crm.byStage).map(([stage, count]) => `    • ${stage}: ${count}`).join('\n') || '    (no leads)'}

┌─────────────────────────────────────────────────────────────────┐
│  🔗 INTEGRATIONS                                                │
├─────────────────────────────────────────────────────────────────┤
${Object.entries(stats.integrations).map(([name, status]) => `  ${status === 'connected' ? '✅' : '❌'} ${name.padEnd(20)} ${status}`).join('\n')}
└─────────────────────────────────────────────────────────────────┘

┌─────────────────────────────────────────────────────────────────┐
│  COMMANDS                                                       │
├─────────────────────────────────────────────────────────────────┤
│  task add/ complete/ list          calendar add/ today/ list   │
│  notes add/ search/ list           crm add/ stage/ list        │
│  email send/ inbox/ triage         notification send/ history   │
│                                                                 │
│  Run: node pulse-orchestrator.js <skill> <action> [options]    │
└─────────────────────────────────────────────────────────────────┘
  `);
}

// CLI
const args = process.argv.slice(2);

if (args[0] === '--view' || args.length === 0) {
  renderDashboard();
} else {
  console.log('Usage: node dashboard.js [--view]');
}
