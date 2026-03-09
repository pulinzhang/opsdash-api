/**
 * OpsDash MongoDB seed data for mongosh / Navicat.
 *
 * Usage:
 *   mongosh "mongodb://localhost:27017/opsdash" --file ./scripts/mongodb/seed_opsdash_mongosh.js
 * or inside mongosh:
 *   use opsdash
 *   load("./scripts/mongodb/seed_opsdash_mongosh.js")
 *
 * Tips for Navicat:
 * - Open your MongoDB connection
 * - New Query -> (MongoDB Shell / JavaScript) and paste this file content to run
 */
/* global db, ObjectId */

// Avoid global re-declaration conflicts when running after other scripts (like DDL)
if (typeof DB_NAME === 'undefined') {
  DB_NAME = 'opsdash';
}
if (typeof opsdb === 'undefined') {
  opsdb = db.getSiblingDB(DB_NAME);
}

// -----------------------
// Config
// -----------------------
const RESET = false; // set true to delete existing documents before seeding

// Increase volumes to generate a more realistic dataset
const CFG = {
  users: 100,
  shifts: 120,
  tasks: 1200,
  incidents: 480,
  logs: 2400,
  auditlogs: 4800,
  handoverlogs: 160,
  reports: 480,
};

// -----------------------
// Helpers
// -----------------------
function randInt(min, maxInclusive) {
  return Math.floor(Math.random() * (maxInclusive - min + 1)) + min;
}

function pick(arr) {
  return arr[randInt(0, arr.length - 1)];
}

function chance(p) {
  return Math.random() < p;
}

function daysAgo(n) {
  return new Date(Date.now() - n * 24 * 60 * 60 * 1000);
}

function hoursFrom(date, hours) {
  return new Date(date.getTime() + hours * 60 * 60 * 1000);
}

function bulkInsert(name, docs) {
  if (!docs.length) return;
  const res = opsdb.getCollection(name).insertMany(docs, { ordered: false });
  print(`${name}: inserted ${Object.keys(res.insertedIds).length}`);
}

function resetCollections(names) {
  if (!RESET) return;
  names.forEach((n) => {
    const res = opsdb.getCollection(n).deleteMany({});
    print(`${n}: deleted ${res.deletedCount}`);
  });
}

function uniqueEmail(i) {
  return `user${String(i).padStart(4, '0')}@opsdash.local`;
}

function title(prefix, i) {
  return `${prefix} #${String(i).padStart(4, '0')}`;
}

// -----------------------
// Seed
// -----------------------
print(`Seeding sample data into DB: ${DB_NAME}`);

resetCollections([
  'auditlogs',
  'handoverlogs',
  'incidents',
  'logs',
  'reports',
  'tasks',
  'shifts',
  'users',
]);

// users
const roles = ['admin', 'manager', 'operator', 'viewer'];
const users = [];
for (let i = 1; i <= CFG.users; i++) {
  const role = i === 1 ? 'admin' : pick(roles);
  users.push({
    _id: new ObjectId(),
    name: `User ${i}`,
    email: uniqueEmail(i),
    password: 'Password123!', // demo only; your real app likely stores hashes
    role,
    isActive: chance(0.95),
    lastLogin: chance(0.7) ? daysAgo(randInt(0, 30)) : undefined,
    refreshToken: chance(0.3) ? `rt_${Math.random().toString(36).slice(2)}` : undefined,
    createdAt: daysAgo(randInt(10, 120)),
    updatedAt: daysAgo(randInt(0, 9)),
  });
}
bulkInsert('users', users);

function pickUserId(filterFn) {
  const pool = filterFn ? users.filter(filterFn) : users;
  return pick(pool)._id;
}

// shifts
const shiftStatuses = ['planned', 'in_progress', 'completed', 'cancelled'];
const shifts = [];
for (let i = 1; i <= CFG.shifts; i++) {
  const start = daysAgo(randInt(0, 60));
  const end = chance(0.85) ? hoursFrom(start, randInt(6, 12)) : undefined;
  const status = pick(shiftStatuses);
  const owner = pickUserId((u) => u.role !== 'viewer');
  shifts.push({
    _id: new ObjectId(),
    title: title('Shift', i),
    owner,
    createdBy: chance(0.8) ? owner : pickUserId(),
    updatedBy: chance(0.5) ? pickUserId() : undefined,
    startTime: start,
    endTime: end,
    status,
    notes: chance(0.5) ? 'Routine shift coverage.' : undefined,
    createdAt: start,
    updatedAt: daysAgo(randInt(0, 10)),
  });
}
bulkInsert('shifts', shifts);

function pickShiftId() {
  return pick(shifts)._id;
}

// tasks
const taskStatuses = ['todo', 'in_progress', 'blocked', 'done'];
const priorities = ['low', 'medium', 'high', 'critical'];
const tasks = [];
for (let i = 1; i <= CFG.tasks; i++) {
  const shiftId = chance(0.8) ? pickShiftId() : undefined;
  const createdBy = pickUserId();
  tasks.push({
    _id: new ObjectId(),
    title: title('Task', i),
    description: chance(0.75) ? 'Follow the runbook, document findings.' : undefined,
    status: pick(taskStatuses),
    priority: pick(priorities),
    assignee: chance(0.8) ? pickUserId((u) => u.role !== 'viewer') : undefined,
    shift: shiftId,
    createdBy,
    updatedBy: chance(0.6) ? pickUserId() : undefined,
    dueDate: chance(0.7) ? daysAgo(-randInt(0, 14)) : undefined, // future-ish
    createdAt: daysAgo(randInt(0, 90)),
    updatedAt: daysAgo(randInt(0, 30)),
  });
}
bulkInsert('tasks', tasks);

// incidents
const incidentStatuses = ['open', 'investigating', 'mitigated', 'resolved', 'closed'];
const severities = ['low', 'medium', 'high', 'critical'];
const incidentTags = ['network', 'database', 'api', 'latency', 'security', 'deploy', 'infra'];
const incidents = [];
for (let i = 1; i <= CFG.incidents; i++) {
  const occurredAt = daysAgo(randInt(0, 90));
  const status = pick(incidentStatuses);
  const severity = pick(severities);
  const isResolved = status === 'resolved' || status === 'closed';
  incidents.push({
    _id: new ObjectId(),
    title: title('Incident', i),
    description: chance(0.8) ? 'Customer reported degraded performance.' : undefined,
    severity,
    status,
    shift: chance(0.75) ? pickShiftId() : undefined,
    reportedBy: chance(0.9) ? pickUserId((u) => u.role !== 'viewer') : undefined,
    updatedBy: chance(0.7) ? pickUserId() : undefined,
    occurredAt,
    resolvedAt: isResolved ? hoursFrom(occurredAt, randInt(1, 48)) : undefined,
    tags: Array.from({ length: randInt(0, 3) }, () => pick(incidentTags)),
    createdAt: occurredAt,
    updatedAt: daysAgo(randInt(0, 30)),
  });
}
bulkInsert('incidents', incidents);

// logs
const logLevels = ['info', 'warning', 'error', 'critical'];
const logs = [];
for (let i = 1; i <= CFG.logs; i++) {
  const createdAt = daysAgo(randInt(0, 60));
  logs.push({
    _id: new ObjectId(),
    message: `Log message ${i} - ${pick(['heartbeat ok', 'slow query detected', 'retrying request', 'deploy complete'])}`,
    level: pick(logLevels),
    shift: chance(0.75) ? pickShiftId() : undefined,
    createdBy: chance(0.85) ? pickUserId() : undefined,
    updatedBy: chance(0.2) ? pickUserId() : undefined,
    context: chance(0.7)
      ? {
          component: pick(['api', 'worker', 'scheduler', 'db']),
          requestId: Math.random().toString(36).slice(2),
        }
      : undefined,
    createdAt,
    updatedAt: daysAgo(randInt(0, 20)),
  });
}
bulkInsert('logs', logs);

// auditlogs
const auditActions = [
  'create',
  'update',
  'delete',
  'login',
  'logout',
  'approve',
  'reject',
  'submit',
  'view',
  'export',
  'email_sent',
  'pdf_generated',
];
const auditResources = ['task', 'shift', 'incident', 'report', 'user'];
const auditlogs = [];
for (let i = 1; i <= CFG.auditlogs; i++) {
  const action = pick(auditActions);
  const resource = pick(auditResources);
  auditlogs.push({
    _id: new ObjectId(),
    action,
    resource,
    resourceId: chance(0.7) ? new ObjectId() : undefined,
    userId: chance(0.85) ? pickUserId() : undefined,
    changes: chance(0.6)
      ? {
          before: { status: pick(['draft', 'open', 'todo']) },
          after: { status: pick(['submitted', 'closed', 'done']) },
        }
      : undefined,
    ipAddress: chance(0.6) ? `10.0.${randInt(0, 255)}.${randInt(1, 254)}` : undefined,
    userAgent: chance(0.5) ? 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)' : undefined,
    metadata: chance(0.4) ? { note: 'seeded' } : undefined,
    timestamp: daysAgo(randInt(0, 120)),
  });
}
bulkInsert('auditlogs', auditlogs);

// handoverlogs
const handoverlogs = [];
for (let i = 1; i <= CFG.handoverlogs; i++) {
  const shiftId = pickShiftId();
  const fromUser = pickUserId((u) => u.role !== 'viewer');
  const toUser = pickUserId((u) => u.role !== 'viewer');
  const createdAt = daysAgo(randInt(0, 60));
  handoverlogs.push({
    _id: new ObjectId(),
    shift: shiftId,
    fromUser,
    toUser,
    updatedBy: chance(0.4) ? pickUserId() : undefined,
    summary: `Handover summary ${i}: key updates and pending items.`,
    items: Array.from({ length: randInt(0, 5) }, () =>
      pick([
        'Monitor error rate',
        'Follow up with vendor ticket',
        'Check backups',
        'Validate deploy metrics',
        'Review incident timeline',
      ])
    ),
    createdAt,
    updatedAt: daysAgo(randInt(0, 15)),
  });
}
bulkInsert('handoverlogs', handoverlogs);

// reports
const reportStatuses = ['draft', 'submitted', 'under_review', 'approved', 'rejected'];
const reportTypes = ['daily', 'weekly', 'monthly', 'incident', 'availability'];
const reports = [];
for (let i = 1; i <= CFG.reports; i++) {
  const createdAt = daysAgo(randInt(0, 120));
  const status = pick(reportStatuses);
  const createdBy = chance(0.85) ? pickUserId((u) => u.role !== 'viewer') : undefined;
  const base = {
    _id: new ObjectId(),
    title: title('Report', i),
    type: pick(reportTypes),
    createdBy,
    updatedBy: chance(0.5) ? pickUserId() : undefined,
    periodStart: chance(0.8) ? daysAgo(randInt(10, 140)) : undefined,
    periodEnd: chance(0.8) ? daysAgo(randInt(0, 9)) : undefined,
    data: chance(0.8)
      ? {
          kpis: {
            uptime: Number((99 + Math.random()).toFixed(3)),
            incidents: randInt(0, 20),
            p95LatencyMs: randInt(120, 2000),
          },
          notes: 'Auto-generated sample report data.',
        }
      : undefined,
    status,
    pdfPath: chance(0.2) ? `./pdfs/report_${i}.pdf` : undefined,
    emailRecipients: chance(0.25) ? ['ops@opsdash.local', 'manager@opsdash.local'] : undefined,
    emailSentAt: chance(0.2) ? daysAgo(randInt(0, 60)) : undefined,
    workflowHistory: [],
    createdAt,
    updatedAt: daysAgo(randInt(0, 30)),
  };

  const historyCount = randInt(0, 4);
  for (let h = 0; h < historyCount; h++) {
    base.workflowHistory.push({
      status: pick(['draft', 'submitted', 'under_review']),
      changedBy: pickUserId(),
      changedAt: daysAgo(randInt(0, 120)),
      comment: chance(0.4) ? 'Seed workflow step.' : undefined,
    });
  }

  if (status === 'approved') {
    base.approvedBy = pickUserId((u) => u.role === 'admin' || u.role === 'manager');
    base.approvedAt = daysAgo(randInt(0, 60));
  }

  if (status === 'rejected') {
    base.rejectedBy = pickUserId((u) => u.role === 'admin' || u.role === 'manager');
    base.rejectedAt = daysAgo(randInt(0, 60));
    base.rejectionReason = pick(['Missing evidence', 'Incorrect time window', 'Needs additional review']);
  }

  reports.push(base);
}
bulkInsert('reports', reports);

print('Done seeding sample data.');

