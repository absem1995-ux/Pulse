#!/usr/bin/env node

/**
 * Pulse Admin - AI Admin Assistant
 * 
 * Usage:
 *   node pulse-admin.js                    # Interactive mode
 *   node pulse-admin.js task add "title"   # Quick command
 *   node pulse-admin.js --help
 */

const fs = require('fs');
const path = require('path');

// Load config
function loadConfig() {
  const configPath = path.join(__dirname, 'config/pulse-config.json');
  if (fs.existsSync(configPath)) {
    return JSON.parse(fs.readFileSync(configPath, 'utf8'));
  }
  console.log('Config not found. Copy config/pulse-config.template.json to config/pulse-config.json');
  return null;
}

// Data storage paths
const DATA_DIR = path.join(__dirname, 'data');

function ensureDataDir() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
}

// ============== TASK MANAGEMENT ==============

const TASKS_FILE = path.join(DATA_DIR, 'tasks.json');

function loadTasks() {
  ensureDataDir();
  if (fs.existsSync(TASKS_FILE)) {
    return JSON.parse(fs.readFileSync(TASKS_FILE, 'utf8'));
  }
  return [];
}

function saveTasks(tasks) {
  fs.writeFileSync(TASKS_FILE, JSON.stringify(tasks, null, 2));
}

function addTask(title, options = {}) {
  const tasks = loadTasks();
  const task = {
    id: 'task_' + Date.now(),
    title,
    description: options.description || '',
    priority: options.priority || 'medium',
    status: 'pending',
    dueDate: options.dueDate || null,
    category: options.category || 'work',
    createdAt: new Date().toISOString(),
    completedAt: null
  };
  tasks.push(task);
  saveTasks(tasks);
  console.log(`✅ Task added: "${title}" [${task.priority}]`);
  return task;
}

function listTasks(filter = {}) {
  const tasks = loadTasks();
  let filtered = tasks;
  
  if (filter.status) {
    filtered = filtered.filter(t => t.status === filter.status);
  }
  if (filter.priority) {
    filtered = filtered.filter(t => t.priority === filter.priority);
  }
  if (filter.category) {
    filtered = filtered.filter(t => t.category === filter.category);
  }
  
  // Sort by priority
  const priorityOrder = { high: 0, medium: 1, low: 2 };
  filtered.sort((a, b) => priorityOrder[a.priority] - priorityOrder[b.priority]);
  
  return filtered;
}

function completeTask(id) {
  const tasks = loadTasks();
  const task = tasks.find(t => t.id === id);
  if (task) {
    task.status = 'completed';
    task.completedAt = new Date().toISOString();
    saveTasks(tasks);
    console.log(`✅ Completed: "${task.title}"`);
    return task;
  }
  console.log(`❌ Task not found: ${id}`);
  return null;
}

function deleteTask(id) {
  const tasks = loadTasks();
  const index = tasks.findIndex(t => t.id === id);
  if (index > -1) {
    const [removed] = tasks.splice(index, 1);
    saveTasks(tasks);
    console.log(`🗑️ Deleted: "${removed.title}"`);
    return removed;
  }
  console.log(`❌ Task not found: ${id}`);
  return null;
}

// ============== CALENDAR ==============

const CALENDAR_FILE = path.join(DATA_DIR, 'calendar.json');

function loadCalendar() {
  ensureDataDir();
  if (fs.existsSync(CALENDAR_FILE)) {
    return JSON.parse(fs.readFileSync(CALENDAR_FILE, 'utf8'));
  }
  return [];
}

function saveCalendar(events) {
  fs.writeFileSync(CALENDAR_FILE, JSON.stringify(events, null, 2));
}

function addEvent(title, dateTime, options = {}) {
  const events = loadCalendar();
  const event = {
    id: 'evt_' + Date.now(),
    title,
    startTime: dateTime,
    duration: options.duration || 30,
    description: options.description || '',
    location: options.location || '',
    attendees: options.attendees || [],
    reminder: options.reminder || 15,
    createdAt: new Date().toISOString()
  };
  events.push(event);
  saveCalendar(events);
  console.log(`📅 Event added: "${title}" at ${dateTime}`);
  return event;
}

function listEvents(date = null) {
  const events = loadCalendar();
  if (date) {
    return events.filter(e => e.startTime.startsWith(date));
  }
  return events;
}

// ============== NOTES ==============

const NOTES_FILE = path.join(DATA_DIR, 'notes.json');

function loadNotes() {
  ensureDataDir();
  if (fs.existsSync(NOTES_FILE)) {
    return JSON.parse(fs.readFileSync(NOTES_FILE, 'utf8'));
  }
  return [];
}

function saveNotes(notes) {
  fs.writeFileSync(NOTES_FILE, JSON.stringify(notes, null, 2));
}

function addNote(title, content, options = {}) {
  const notes = loadNotes();
  const note = {
    id: 'note_' + Date.now(),
    title,
    content,
    tags: options.tags || [],
    linkedTask: options.linkedTask || null,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  };
  notes.push(note);
  saveNotes(notes);
  console.log(`📝 Note added: "${title}"`);
  return note;
}

function searchNotes(query) {
  const notes = loadNotes();
  const q = query.toLowerCase();
  return notes.filter(n => 
    n.title.toLowerCase().includes(q) || 
    n.content.toLowerCase().includes(q)
  );
}

// ============== CRM / LEADS ==============

const LEADS_FILE = path.join(DATA_DIR, 'leads.json');

function loadLeads() {
  ensureDataDir();
  if (fs.existsSync(LEADS_FILE)) {
    return JSON.parse(fs.readFileSync(LEADS_FILE, 'utf8'));
  }
  return [];
}

function saveLeads(leads) {
  fs.writeFileSync(LEADS_FILE, JSON.stringify(leads, null, 2));
}

function addLead(name, options = {}) {
  const leads = loadLeads();
  const lead = {
    id: 'lead_' + Date.now(),
    name,
    email: options.email || '',
    phone: options.phone || '',
    company: options.company || '',
    stage: options.stage || 'new',
    value: options.value || 0,
    notes: options.notes || '',
    source: options.source || 'manual',
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  };
  leads.push(lead);
  saveLeads(leads);
  console.log(`👤 Lead added: ${name} [${lead.stage}]`);
  return lead;
}

function updateLeadStage(id, stage) {
  const leads = loadLeads();
  const lead = leads.find(l => l.id === id);
  if (lead) {
    lead.stage = stage;
    lead.updatedAt = new Date().toISOString();
    saveLeads(leads);
    console.log(`✅ Lead "${lead.name}" → ${stage}`);
    return lead;
  }
  console.log(`❌ Lead not found: ${id}`);
  return null;
}

function listLeads(stage = null) {
  const leads = loadLeads();
  if (stage) {
    return leads.filter(l => l.stage === stage);
  }
  return leads;
}

// ============== CLI ==============

function showHelp() {
  console.log(`
Pulse Admin - AI Admin Assistant

Usage:
  pulse-admin <command> [options]

Commands:
  task add <title>              Add a task
  task list                     List all tasks
  task complete <id>            Complete a task
  task delete <id>              Delete a task
  
  calendar add <title> <time>   Add event
  calendar today                Show today's events
  calendar list                 List all events
  
  note add <title>              Add a note
  note search <query>           Search notes
  
  lead add <name>               Add a lead
  lead list                     List all leads
  lead stage <id> <stage>       Update lead stage

Options:
  --priority high|medium|low    Set priority (tasks)
  --category <name>             Set category
  --description <text>          Set description
  --due <date>                  Set due date (tasks)
  --duration <minutes>          Set duration (calendar)
  --stage <name>                Set stage (leads)
  --value <amount>              Set value (leads)

Examples:
  pulse-admin task add "Review proposal" --priority high
  pulse-admin task list --status pending
  pulse-admin calendar add "Team standup" "2026-02-22T10:00"
  pulse-admin lead add "John Doe" --email john@example.com --value 5000
  `);
}

function parseArgs(args) {
  const command = args[0] || '';
  const subcommand = args[1] || '';
  const options = {};
  
  for (let i = 2; i < args.length; i++) {
    if (args[i].startsWith('--')) {
      const key = args[i].replace('--', '');
      const value = args[i + 1];
      if (value && !value.startsWith('--')) {
        options[key] = value;
        i++;
      } else if (key === 'priority' || key === 'category' || key === 'description' || key === 'due' || key === 'duration' || key === 'stage' || key === 'value' || key === 'email' || key === 'phone' || key === 'company') {
        options[key] = true;
      }
    }
  }
  
  const remaining = [];
  for (let i = 2; i < args.length; i++) {
    if (args[i].startsWith('--')) {
      break;
    }
    remaining.push(args[i]);
  }
  
  return { command, subcommand, options, remaining };
}

function run() {
  const args = process.argv.slice(2);
  
  if (args.length === 0 || args[0] === '--help' || args[0] === '-h') {
    showHelp();
    return;
  }
  
  const config = loadConfig();
  if (!config) {
    // Run in config-less mode for basic operations
    console.log('Running in basic mode (no config found)');
  }
  
  const { command, subcommand, options, remaining } = parseArgs(args);
  
  // Handle compound commands like "task add"
  const fullCommand = subcommand ? `${command} ${subcommand}` : command;
  
  switch (fullCommand) {
    // TASKS
    case 'task add': {
      const title = remaining.join(' ').replace(/^["']|["']$/g, '');
      addTask(title, {
        priority: options.priority,
        category: options.category,
        description: options.description,
        dueDate: options.due
      });
      break;
    }
    case 'task list': {
      const tasks = listTasks({ status: options.status, priority: options.priority });
      console.log(`\n📋 Tasks (${tasks.length}):`);
      tasks.forEach(t => {
        const status = t.status === 'completed' ? '✅' : '⬜';
        console.log(`  ${status} [${t.priority}] ${t.title}`);
      });
      break;
    }
    case 'task complete': {
      const id = remaining[0];
      completeTask(id);
      break;
    }
    case 'task delete': {
      const id = remaining[0];
      deleteTask(id);
      break;
    }
    
    // CALENDAR
    case 'calendar add': {
      const title = remaining.slice(0, -1).join(' ') || 'New Event';
      const time = remaining[remaining.length - 1];
      addEvent(title, time, { duration: options.duration ? parseInt(options.duration) : 30 });
      break;
    }
    case 'calendar today': {
      const today = new Date().toISOString().split('T')[0];
      const events = listEvents(today);
      console.log(`\n📅 Today's Events (${today}):`);
      events.forEach(e => {
        console.log(`  🕒 ${e.startTime.split('T')[1].slice(0,5)} - ${e.title}`);
      });
      break;
    }
    case 'calendar list': {
      const events = listEvents();
      console.log(`\n📅 All Events (${events.length}):`);
      events.forEach(e => {
        console.log(`  🕒 ${e.startTime} - ${e.title}`);
      });
      break;
    }
    
    // NOTES
    case 'note add': {
      const title = remaining.join(' ');
      const content = options.description || '';
      addNote(title, content, { tags: options.tags ? [options.tags] : [] });
      break;
    }
    case 'note search': {
      const query = remaining.join(' ');
      const results = searchNotes(query);
      console.log(`\n🔍 Results for "${query}":`);
      results.forEach(n => {
        console.log(`  📝 ${n.title}`);
        console.log(`     ${n.content.substring(0, 100)}...`);
      });
      break;
    }
    
    // LEADS
    case 'lead add': {
      const name = remaining.join(' ');
      addLead(name, {
        email: options.email,
        phone: options.phone,
        company: options.company,
        stage: options.stage || 'new',
        value: options.value ? parseInt(options.value) : 0
      });
      break;
    }
    case 'lead list': {
      const leads = listLeads(options.stage);
      console.log(`\n👥 Leads (${leads.length}):`);
      leads.forEach(l => {
        console.log(`  [${l.stage}] ${l.name} - $${l.value}`);
      });
      break;
    }
    case 'lead stage': {
      const id = remaining[0];
      const stage = remaining[1];
      updateLeadStage(id, stage);
      break;
    }
    
    default:
      console.log(`Unknown command: ${fullCommand}`);
      console.log('Run --help for usage');
  }
}

run();
