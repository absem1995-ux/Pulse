#!/usr/bin/env node

/**
 * Pulse Admin Orchestrator
 * Routes commands to the appropriate skill based on skill-map.json
 * 
 * Architecture:
 * - Skills are independent modules
 * - Event bus connects skills
 * - OAuth manager handles integrations
 */

const fs = require('fs');
const path = require('path');

// ============== CONFIG ==============

const CONFIG_PATH = path.join(__dirname, 'skill-map.json');
const DATA_DIR = path.join(__dirname, 'data');

let config = JSON.parse(fs.readFileSync(CONFIG_PATH, 'utf8'));
let skillInstances = {};
let eventQueue = [];

// ============== EVENT BUS ==============

class EventBus {
  constructor() {
    this.listeners = {};
  }

  emit(event, data) {
    console.log(`📢 Event: ${event}`, data ? JSON.stringify(data).substring(0, 50) : '');
    eventQueue.push({ event, data, timestamp: Date.now() });
    
    if (this.listeners[event]) {
      this.listeners[event].forEach(handler => {
        try {
          handler(data);
        } catch (e) {
          console.error(`Error in event handler for ${event}:`, e.message);
        }
      });
    }
  }

  on(event, handler) {
    if (!this.listeners[event]) {
      this.listeners[event] = [];
    }
    this.listeners[event].push(handler);
  }
}

const eventBus = new EventBus();

// ============== BASE SKILL ==============

class BaseSkill {
  constructor(skillConfig) {
    this.config = skillConfig;
    this.enabled = skillConfig.enabled;
    this.name = skillConfig.name;
  }

  async execute(action, params) {
    if (!this.enabled) {
      return { error: `${this.name} is disabled` };
    }
    return null; // Base returns null, subclasses should override
  }

  emit(event, data) {
    eventBus.emit(event, { skill: this.config.id, ...data });
  }
}

// ============== TASK SKILL ==============

class TaskSkill extends BaseSkill {
  constructor() {
    super(config.skillMap.skills.task);
  }

  getStorage() {
    const file = path.join(DATA_DIR, 'tasks.json');
    if (fs.existsSync(file)) {
      return JSON.parse(fs.readFileSync(file, 'utf8'));
    }
    return [];
  }

  saveStorage(tasks) {
    fs.writeFileSync(path.join(DATA_DIR, 'tasks.json'), JSON.stringify(tasks, null, 2));
  }

  async execute(action, params) {
    const baseResult = await super.execute(action, params);
    if (baseResult && baseResult.error) return baseResult;

    switch (action) {
      case 'add':
        return this.addTask(params);
      case 'list':
        return this.listTasks(params);
      case 'complete':
        return this.completeTask(params);
      case 'delete':
        return this.deleteTask(params);
      case 'suggest':
        return this.getSuggestions(params);
      default:
        return { error: `Unknown action: ${action}` };
    }
  }

  addTask(params) {
    const tasks = this.getStorage();
    const task = {
      id: 'task_' + Date.now(),
      title: params.title,
      description: params.description || '',
      priority: params.priority || 'medium',
      status: 'pending',
      dueDate: params.dueDate || null,
      category: params.category || 'general',
      createdAt: new Date().toISOString(),
      completedAt: null
    };
    tasks.push(task);
    this.saveStorage(tasks);
    this.emit('task.created', task);
    console.log(`✅ Task added: "${task.title}" [${task.priority}]`);
    return { success: true, task };
  }

  listTasks(params = {}) {
    let tasks = this.getStorage();
    if (params.status) tasks = tasks.filter(t => t.status === params.status);
    if (params.priority) tasks = tasks.filter(t => t.priority === params.priority);
    if (params.category) tasks = tasks.filter(t => t.category === params.category);
    
    // Sort by priority
    const order = { high: 0, medium: 1, low: 2 };
    tasks.sort((a, b) => order[a.priority] - order[b.priority]);
    
    return { success: true, tasks, count: tasks.length };
  }

  completeTask(params) {
    const tasks = this.getStorage();
    const task = tasks.find(t => t.id === params.id);
    if (task) {
      task.status = 'completed';
      task.completedAt = new Date().toISOString();
      this.saveStorage(tasks);
      this.emit('task.completed', task);
      console.log(`✅ Completed: "${task.title}"`);
      return { success: true, task };
    }
    return { error: 'Task not found' };
  }

  deleteTask(params) {
    const tasks = this.getStorage();
    const index = tasks.findIndex(t => t.id === params.id);
    if (index > -1) {
      const [removed] = tasks.splice(index, 1);
      this.saveStorage(tasks);
      console.log(`🗑️ Deleted: "${removed.title}"`);
      return { success: true };
    }
    return { error: 'Task not found' };
  }

  getSuggestions(params) {
    const tasks = this.getStorage().filter(t => t.status !== 'completed');
    const suggestions = [];
    
    // Suggest high priority tasks
    const highPriority = tasks.filter(t => t.priority === 'high');
    if (highPriority.length > 0) {
      suggestions.push(`You have ${highPriority.length} high priority tasks`);
    }
    
    // Suggest overdue tasks
    const now = new Date();
    const overdue = tasks.filter(t => t.dueDate && new Date(t.dueDate) < now);
    if (overdue.length > 0) {
      suggestions.push(`${overdue.length} tasks are overdue!`);
    }
    
    return { success: true, suggestions };
  }
}

// ============== CALENDAR SKILL ==============

class CalendarSkill extends BaseSkill {
  constructor() {
    super(config.skillMap.skills.calendar);
  }

  getStorage() {
    const file = path.join(DATA_DIR, 'calendar.json');
    if (fs.existsSync(file)) {
      return JSON.parse(fs.readFileSync(file, 'utf8'));
    }
    return [];
  }

  saveStorage(events) {
    fs.writeFileSync(path.join(DATA_DIR, 'calendar.json'), JSON.stringify(events, null, 2));
  }

  async execute(action, params) {
    const baseResult = await super.execute(action, params);
    if (baseResult && baseResult.error) return baseResult;

    switch (action) {
      case 'add':
        return this.addEvent(params);
      case 'list':
        return this.listEvents(params);
      case 'today':
        return this.getTodayEvents();
      case 'delete':
        return this.deleteEvent(params);
      default:
        return { error: `Unknown action: ${action}` };
    }
  }

  addEvent(params) {
    const events = this.getStorage();
    const event = {
      id: 'evt_' + Date.now(),
      title: params.title,
      description: params.description || '',
      startTime: params.startTime,
      duration: params.duration || 30,
      location: params.location || '',
      attendees: params.attendees || [],
      reminder: params.reminder || 15,
      createdAt: new Date().toISOString()
    };
    events.push(event);
    this.saveStorage(events);
    this.emit('event.created', event);
    console.log(`📅 Event added: "${event.title}" at ${event.startTime}`);
    return { success: true, event };
  }

  listEvents(params = {}) {
    let events = this.getStorage();
    if (params.date) {
      events = events.filter(e => e.startTime.startsWith(params.date));
    }
    return { success: true, events, count: events.length };
  }

  getTodayEvents() {
    const today = new Date().toISOString().split('T')[0];
    return this.listEvents({ date: today });
  }

  deleteEvent(params) {
    const events = this.getStorage();
    const index = events.findIndex(e => e.id === params.id);
    if (index > -1) {
      const [removed] = events.splice(index, 1);
      this.saveStorage(events);
      return { success: true };
    }
    return { error: 'Event not found' };
  }
}

// ============== NOTES SKILL ==============

class NotesSkill extends BaseSkill {
  constructor() {
    super(config.skillMap.skills.notes);
  }

  getStorage() {
    const file = path.join(DATA_DIR, 'notes.json');
    if (fs.existsSync(file)) {
      return JSON.parse(fs.readFileSync(file, 'utf8'));
    }
    return [];
  }

  saveStorage(notes) {
    fs.writeFileSync(path.join(DATA_DIR, 'notes.json'), JSON.stringify(notes, null, 2));
  }

  async execute(action, params) {
    const baseResult = await super.execute(action, params);
    if (baseResult && baseResult.error) return baseResult;

    switch (action) {
      case 'add':
        return this.addNote(params);
      case 'search':
        return this.searchNotes(params);
      case 'list':
        return this.listNotes(params);
      case 'delete':
        return this.deleteNote(params);
      default:
        return { error: `Unknown action: ${action}` };
    }
  }

  addNote(params) {
    const notes = this.getStorage();
    const note = {
      id: 'note_' + Date.now(),
      title: params.title,
      content: params.content || '',
      tags: params.tags || [],
      linkedTask: params.linkedTask || null,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };
    notes.push(note);
    this.saveStorage(notes);
    this.emit('note.created', note);
    console.log(`📝 Note added: "${note.title}"`);
    return { success: true, note };
  }

  searchNotes(params) {
    const notes = this.getStorage();
    const query = (params.query || '').toLowerCase();
    const results = notes.filter(n => 
      n.title.toLowerCase().includes(query) || 
      n.content.toLowerCase().includes(query)
    );
    return { success: true, results, count: results.length };
  }

  listNotes(params = {}) {
    const notes = this.getStorage();
    return { success: true, notes, count: notes.length };
  }

  deleteNote(params) {
    const notes = this.getStorage();
    const index = notes.findIndex(n => n.id === params.id);
    if (index > -1) {
      notes.splice(index, 1);
      this.saveStorage(notes);
      return { success: true };
    }
    return { error: 'Note not found' };
  }
}

// ============== CRM SKILL ==============

class CRMSkill extends BaseSkill {
  constructor() {
    super(config.skillMap.skills.crm);
  }

  getStorage() {
    const file = path.join(DATA_DIR, 'leads.json');
    if (fs.existsSync(file)) {
      return JSON.parse(fs.readFileSync(file, 'utf8'));
    }
    return [];
  }

  saveStorage(leads) {
    fs.writeFileSync(path.join(DATA_DIR, 'leads.json'), JSON.stringify(leads, null, 2));
  }

  async execute(action, params) {
    const baseResult = await super.execute(action, params);
    if (baseResult && baseResult.error) return baseResult;

    switch (action) {
      case 'add':
        return this.addLead(params);
      case 'list':
        return this.listLeads(params);
      case 'update':
        return this.updateLead(params);
      case 'stage':
        return this.updateStage(params);
      default:
        return { error: `Unknown action: ${action}` };
    }
  }

  addLead(params) {
    const leads = this.getStorage();
    const lead = {
      id: 'lead_' + Date.now(),
      name: params.name,
      email: params.email || '',
      phone: params.phone || '',
      company: params.company || '',
      stage: params.stage || 'new',
      value: params.value || 0,
      notes: params.notes || '',
      source: params.source || 'manual',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };
    leads.push(lead);
    this.saveStorage(leads);
    this.emit('lead.created', lead);
    console.log(`👤 Lead added: ${lead.name} [${lead.stage}]`);
    return { success: true, lead };
  }

  listLeads(params = {}) {
    let leads = this.getStorage();
    if (params.stage) leads = leads.filter(l => l.stage === params.stage);
    return { success: true, leads, count: leads.length };
  }

  updateLead(params) {
    const leads = this.getStorage();
    const lead = leads.find(l => l.id === params.id);
    if (lead) {
      Object.assign(lead, params, { updatedAt: new Date().toISOString() });
      this.saveStorage(leads);
      return { success: true, lead };
    }
    return { error: 'Lead not found' };
  }

  updateStage(params) {
    return this.updateLead({ id: params.id, stage: params.stage });
  }
}

// ============== ORCHESTRATOR ==============

class PulseOrchestrator {
  constructor() {
    const EmailSkill = require('./skills/email/index.js');
    const NotificationSkill = require('./skills/notification/index.js');
    
    this.skills = {
      task: new TaskSkill(),
      calendar: new CalendarSkill(),
      notes: new NotesSkill(),
      crm: new CRMSkill(),
      email: new EmailSkill(),
      notification: new NotificationSkill()
    };
    this.setupEventListeners();
  }

  setupEventListeners() {
    // Task completed → create follow-up in CRM
    eventBus.on('task.completed', (data) => {
      console.log('📋 Event: Task completed, checking for follow-ups...');
    });

    // Event created → create prep task
    eventBus.on('event.created', (data) => {
      console.log('📋 Event: New event, creating prep task...');
      // Could auto-create a prep task here
    });
  }

  async execute(input) {
    // Parse command with proper handling of quoted strings
    const tokens = input.match(/(?:[^\s"]+|"[^"]*")+/g) || [];
    
    const skillName = tokens[0];
    const action = tokens[1] || 'list';
    const args = tokens.slice(2);

    const skill = this.skills[skillName];
    if (!skill) {
      return { error: `Unknown skill: ${skillName}. Available: task, calendar, notes, crm, email, notification` };
    }

    // Parse params from args
    const params = this.parseParams(args);

    console.log(`\n🎯 ${skillName}.${action}`, params);
    const result = await skill.execute(action, params);
    
    // Pretty print results
    if (result) {
      if (result.error) {
        console.log('❌', result.error);
      } else if (result.tasks) {
        console.log(`\n📋 Tasks (${result.count}):`);
        result.tasks.forEach(t => {
          const icon = t.status === 'completed' ? '✅' : '⬜';
          console.log('  ' + icon + ' [' + t.priority + '] ' + t.title);
        });
      } else if (result.events) {
        console.log(`\n📅 Events (${result.count}):`);
        result.events.forEach(e => console.log('  🕒 ' + e.startTime + ' - ' + e.title));
      } else if (result.notes) {
        console.log(`\n📝 Notes (${result.count}):`);
        result.notes.forEach(n => console.log('  📄 ' + n.title));
      } else if (result.leads) {
        console.log(`\n👥 Leads (${result.count}):`);
        result.leads.forEach(l => console.log('  [' + l.stage + '] ' + l.name + ' - $' + l.value));
      } else if (result.success) {
        // Already printed by skill
      }
    }
    
    return result;
  }

  parseParams(args) {
    const params = {};
    const nonFlags = [];
    
    // args is now an array of tokens
    let i = 0;
    while (i < args.length) {
      const arg = args[i];
      if (arg.startsWith('--')) {
        const key = arg.replace('--', '');
        const nextArg = args[i + 1];
        if (nextArg && !nextArg.startsWith('--')) {
          params[key] = nextArg.replace(/^"|"$/g, '');
          i += 2;
        } else {
          params[key] = true;
          i++;
        }
      } else {
        nonFlags.push(arg.replace(/^"|"$/g, ''));
        i++;
      }
    }
    
    // If no explicit --title, use remaining non-flag args
    // Check if first non-flag arg looks like an ID (task_, evt_, note_, lead_)
    if (nonFlags.length > 0) {
      const firstArg = nonFlags[0];
      if (firstArg.match(/^(task_|evt_|note_|lead_)\d+$/)) {
        params.id = firstArg;
      } else {
        params.title = nonFlags.join(' ');
      }
    }
    if (!params.name && nonFlags.length > 0) {
      params.name = nonFlags[0];
    }
    if (!params.content && nonFlags.length > 1) {
      params.content = nonFlags.slice(1).join(' ');
    }
    
    return params;
  }

  getStatus() {
    const status = {};
    for (const [name, skill] of Object.entries(this.skills)) {
      status[name] = {
        enabled: skill.enabled,
        name: skill.name
      };
    }
    return status;
  }

  getIntegrations() {
    return config.skillMap.integrations;
  }
}

// ============== CLI ==============

function showHelp() {
  console.log(`
🎯 Pulse Admin Orchestrator

Usage: pulse <skill> <action> [options]

Skills:
  task         - Task management
  calendar     - Calendar & scheduling  
  notes        - Notes & documents
  crm          - Lead CRM
  email        - Email management (mock)
  notification - Send notifications
  status       - Show skill status
  events       - Show event log

Task Examples:
  pulse task add "Review proposal" --priority high
  pulse task list --status pending
  pulse task complete task_123
  pulse task suggest

Calendar Examples:
  pulse calendar add "Meeting" --startTime "2026-02-22T10:00" --duration 60
  pulse calendar today
  pulse calendar list

Notes Examples:
  pulse notes add "Meeting notes" --content "Discussed Q1 goals"
  pulse notes search "Q1"
  pulse notes list

Email Examples:
  pulse email inbox
  pulse email send --to "person@example.com" --subject "Hello" --body "Message"
  pulse email triage

Notification Examples:
  pulse notification send --title "Reminder" --message "Meeting in 5 min"
  pulse notification alert --type daily_summary
  pulse notification history

CRM Examples:
  pulse crm add "John Doe" --email john@example.com --value 5000
  pulse crm list --stage new
  pulse crm stage lead_123 qualified

Integration Status:
  pulse status

Run tests:
  npm test
`);
}

// ============== MAIN ==============

const args = process.argv.slice(2);

if (args.length === 0 || args[0] === '--help' || args[0] === '-h') {
  showHelp();
  process.exit(0);
}

// Ensure data directory exists
if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}

// Special commands
if (args[0] === 'status') {
  const orchestrator = new PulseOrchestrator();
  console.log('\n📊 Skill Status:');
  console.table(orchestrator.getStatus());
  console.log('\n🔗 Integrations:');
  console.table(orchestrator.getIntegrations());
  process.exit(0);
}

if (args[0] === 'events') {
  console.log('\n📋 Event Log:');
  eventQueue.forEach(e => console.log(`  ${new Date(e.timestamp).toISOString()} - ${e.event}`));
  process.exit(0);
}

// Execute command
const orchestrator = new PulseOrchestrator();
const command = args.join(' ');
orchestrator.execute(command).then(result => {
  if (result && result.error) {
    console.error('❌', result.error);
    process.exit(1);
  }
}).catch(e => {
  console.error('Error:', e.message);
  process.exit(1);
});
