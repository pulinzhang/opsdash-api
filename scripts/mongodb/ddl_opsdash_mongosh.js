/**
 * OpsDash MongoDB "DDL" for mongosh (create collections + validators + indexes)
 *
 * Usage:
 *   mongosh "mongodb+srv://USER:PASS@HOST/opsdash" --file ./scripts/mongodb/ddl_opsdash_mongosh.js
 * or inside mongosh:
 *   use opsdash
 *   load("./scripts/mongodb/ddl_opsdash_mongosh.js")
 */

/* global db */

// Use only ES5 syntax so it works in older mongo shells (like the one in Navicat 15)
var DB_NAME = 'opsdash';
var opsdb = db.getSiblingDB(DB_NAME);

function ensureCollection(name, options) {
  var exists = opsdb.getCollectionInfos({ name: name }).length > 0;
  if (!exists) {
    opsdb.createCollection(name, options);
    print('Created collection: ' + name);
    return;
  }

  // If collection already exists, try to apply/update validator via collMod.
  // This makes the script safe to re-run in tools like Navicat.
  if (options && options.validator) {
    try {
      opsdb.runCommand({
        collMod: name,
        validator: options.validator,
        validationAction: options.validationAction ? options.validationAction : 'warn',
      });
      print('Updated validator: ' + name);
    } catch (e) {
      print('WARN: Could not update validator for ' + name + ': ' + e);
    }
  } else {
    print('Collection exists: ' + name);
  }
}

function createIndexes(name, indexes) {
  if (!indexes || !indexes.length) return;
  var res = opsdb.getCollection(name).createIndexes(indexes);
  print('Indexes ensured for ' + name + ': ' + tojson(res));
}

/**
 * Notes about collection names:
 * Mongoose default collection name is the lowercased, pluralized model name:
 * - User -> users, AuditLog -> auditlogs, HandoverLog -> handoverlogs, etc.
 */

// -----------------------
// users (from src/models/User.ts)
// -----------------------
ensureCollection('users', {
  validator: {
    $jsonSchema: {
      bsonType: 'object',
      required: ['name', 'email', 'password'],
      properties: {
        name: { bsonType: 'string' },
        email: { bsonType: 'string' },
        password: { bsonType: 'string', minLength: 6 },
        role: { enum: ['admin', 'manager', 'operator', 'viewer'] },
        isActive: { bsonType: 'bool' },
        lastLogin: { bsonType: 'date' },
        refreshToken: { bsonType: 'string' },
        updatedBy: { bsonType: 'objectId' },
        createdAt: { bsonType: 'date' },
        updatedAt: { bsonType: 'date' },
      },
      additionalProperties: true,
    },
  },
  validationAction: 'warn',
});

createIndexes('users', [
  { key: { email: 1 }, name: 'email_unique', unique: true },
  { key: { role: 1 }, name: 'role_1' },
]);

// -----------------------
// auditlogs (from src/models/AuditLog.ts)
// -----------------------
ensureCollection('auditlogs', {
  validator: {
    $jsonSchema: {
      bsonType: 'object',
      required: ['action', 'resource', 'timestamp'],
      properties: {
        action: {
          enum: [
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
          ],
        },
        resource: { bsonType: 'string' },
        resourceId: { bsonType: 'objectId' },
        userId: { bsonType: 'objectId' },
        changes: {
          bsonType: 'object',
          properties: {
            before: {},
            after: {},
          },
          additionalProperties: true,
        },
        ipAddress: { bsonType: 'string' },
        userAgent: { bsonType: 'string' },
        metadata: {},
        timestamp: { bsonType: 'date' },
      },
      additionalProperties: true,
    },
  },
  validationAction: 'warn',
});

createIndexes('auditlogs', [
  { key: { userId: 1 }, name: 'userId_1' },
  { key: { resource: 1, resourceId: 1 }, name: 'resource_1_resourceId_1' },
  { key: { action: 1 }, name: 'action_1' },
  { key: { timestamp: -1 }, name: 'timestamp_-1' },
]);

// -----------------------
// handoverlogs (from src/models/HandoverLog.ts)
// -----------------------
ensureCollection('handoverlogs', {
  validator: {
    $jsonSchema: {
      bsonType: 'object',
      required: ['shift', 'summary'],
      properties: {
        shift: { bsonType: 'objectId' },
        fromUser: { bsonType: 'objectId' },
        toUser: { bsonType: 'objectId' },
        updatedBy: { bsonType: 'objectId' },
        summary: { bsonType: 'string' },
        items: { bsonType: 'array', items: { bsonType: 'string' } },
        createdAt: { bsonType: 'date' },
        updatedAt: { bsonType: 'date' },
      },
      additionalProperties: true,
    },
  },
  validationAction: 'warn',
});

// -----------------------
// incidents (from src/models/Incident.ts)
// -----------------------
ensureCollection('incidents', {
  validator: {
    $jsonSchema: {
      bsonType: 'object',
      required: ['title', 'occurredAt'],
      properties: {
        title: { bsonType: 'string' },
        description: { bsonType: 'string' },
        severity: { enum: ['low', 'medium', 'high', 'critical'] },
        status: { enum: ['open', 'investigating', 'mitigated', 'resolved', 'closed'] },
        shift: { bsonType: 'objectId' },
        reportedBy: { bsonType: 'objectId' },
        updatedBy: { bsonType: 'objectId' },
        occurredAt: { bsonType: 'date' },
        resolvedAt: { bsonType: 'date' },
        tags: { bsonType: 'array', items: { bsonType: 'string' } },
        createdAt: { bsonType: 'date' },
        updatedAt: { bsonType: 'date' },
      },
      additionalProperties: true,
    },
  },
  validationAction: 'warn',
});

// -----------------------
// logs (from src/models/Log.ts)
// -----------------------
ensureCollection('logs', {
  validator: {
    $jsonSchema: {
      bsonType: 'object',
      required: ['message'],
      properties: {
        message: { bsonType: 'string' },
        level: { enum: ['info', 'warning', 'error', 'critical'] },
        shift: { bsonType: 'objectId' },
        createdBy: { bsonType: 'objectId' },
        updatedBy: { bsonType: 'objectId' },
        context: {},
        createdAt: { bsonType: 'date' },
        updatedAt: { bsonType: 'date' },
      },
      additionalProperties: true,
    },
  },
  validationAction: 'warn',
});

// -----------------------
// reports (from src/models/Report.ts)
// -----------------------
ensureCollection('reports', {
  validator: {
    $jsonSchema: {
      bsonType: 'object',
      required: ['title', 'type'],
      properties: {
        title: { bsonType: 'string' },
        type: { bsonType: 'string' },
        createdBy: { bsonType: 'objectId' },
        updatedBy: { bsonType: 'objectId' },
        periodStart: { bsonType: 'date' },
        periodEnd: { bsonType: 'date' },
        data: {},
        status: { enum: ['draft', 'submitted', 'under_review', 'approved', 'rejected'] },
        approvedBy: { bsonType: 'objectId' },
        approvedAt: { bsonType: 'date' },
        rejectedBy: { bsonType: 'objectId' },
        rejectedAt: { bsonType: 'date' },
        rejectionReason: { bsonType: 'string' },
        pdfPath: { bsonType: 'string' },
        emailRecipients: { bsonType: 'array', items: { bsonType: 'string' } },
        emailSentAt: { bsonType: 'date' },
        workflowHistory: {
          bsonType: 'array',
          items: {
            bsonType: 'object',
            required: ['status', 'changedBy', 'changedAt'],
            properties: {
              status: { enum: ['draft', 'submitted', 'under_review', 'approved', 'rejected'] },
              changedBy: { bsonType: 'objectId' },
              changedAt: { bsonType: 'date' },
              comment: { bsonType: 'string' },
            },
            additionalProperties: true,
          },
        },
        createdAt: { bsonType: 'date' },
        updatedAt: { bsonType: 'date' },
      },
      additionalProperties: true,
    },
  },
  validationAction: 'warn',
});

createIndexes('reports', [
  { key: { createdBy: 1 }, name: 'createdBy_1' },
  { key: { status: 1 }, name: 'status_1' },
  { key: { createdAt: -1 }, name: 'createdAt_-1' },
]);

// -----------------------
// shifts (from src/models/Shift.ts)
// -----------------------
ensureCollection('shifts', {
  validator: {
    $jsonSchema: {
      bsonType: 'object',
      required: ['title', 'owner', 'startTime'],
      properties: {
        title: { bsonType: 'string' },
        owner: { bsonType: 'objectId' },
        createdBy: { bsonType: 'objectId' },
        updatedBy: { bsonType: 'objectId' },
        startTime: { bsonType: 'date' },
        endTime: { bsonType: 'date' },
        status: { enum: ['planned', 'in_progress', 'completed', 'cancelled'] },
        notes: { bsonType: 'string' },
        createdAt: { bsonType: 'date' },
        updatedAt: { bsonType: 'date' },
      },
      additionalProperties: true,
    },
  },
  validationAction: 'warn',
});

// -----------------------
// tasks (from src/models/Task.ts)
// -----------------------
ensureCollection('tasks', {
  validator: {
    $jsonSchema: {
      bsonType: 'object',
      required: ['title'],
      properties: {
        title: { bsonType: 'string' },
        description: { bsonType: 'string' },
        status: { enum: ['todo', 'in_progress', 'blocked', 'done'] },
        priority: { enum: ['low', 'medium', 'high', 'critical'] },
        assignee: { bsonType: 'objectId' },
        shift: { bsonType: 'objectId' },
        createdBy: { bsonType: 'objectId' },
        updatedBy: { bsonType: 'objectId' },
        dueDate: { bsonType: 'date' },
        createdAt: { bsonType: 'date' },
        updatedAt: { bsonType: 'date' },
      },
      additionalProperties: true,
    },
  },
  validationAction: 'warn',
});
print('Done. Database: ' + DB_NAME);

