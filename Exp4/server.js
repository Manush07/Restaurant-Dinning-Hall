/**
 * Experiment 4: Unified Dining Reservation Management System
 * Combines Exp 1 (Floor Plan & Layout), Exp 2 (Booking & Persistence),
 * and Exp 3 (Express CRUD Routing with Alteration & altered-data.json),
 * integrated with React.js (Module 4).
 *
 * Course: Backend Programming (23CSEDE11) - 5th Semester
 * Student: 24BTRCN097
 */

const express = require('express');
const fs = require('fs');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3004;
const DATA_FILE = path.join(__dirname, 'records.json');
const ALTERED_FILE = path.join(__dirname, 'altered-data.json');

// Ensure JSON data files exist
if (!fs.existsSync(DATA_FILE)) {
  fs.writeFileSync(DATA_FILE, '[]', 'utf8');
}
if (!fs.existsSync(ALTERED_FILE)) {
  fs.writeFileSync(ALTERED_FILE, '[]', 'utf8');
}

// Helpers: Read & Write main records
function readRecords() {
  try {
    const raw = fs.readFileSync(DATA_FILE, 'utf8');
    return JSON.parse(raw || '[]');
  } catch (err) {
    console.error('Error reading records.json:', err.message);
    return [];
  }
}

function writeRecords(data) {
  try {
    fs.writeFileSync(DATA_FILE, JSON.stringify(data, null, 2), 'utf8');
    return true;
  } catch (err) {
    console.error('Error writing records.json:', err.message);
    return false;
  }
}

// Helpers: Read & Write altered data (authentic Exp 3 persistence)
function getAlteredData() {
  try {
    if (fs.existsSync(ALTERED_FILE)) {
      return JSON.parse(fs.readFileSync(ALTERED_FILE, 'utf8') || '[]');
    }
  } catch (err) {
    console.error('Error reading altered-data.json:', err.message);
  }
  return [];
}

function writeAlteredData(data) {
  try {
    fs.writeFileSync(ALTERED_FILE, JSON.stringify(data, null, 2), 'utf8');
    return true;
  } catch (err) {
    console.error('Error writing altered-data.json:', err.message);
    return false;
  }
}

// Helper: Generate next sequential Customer ID: CUST001, CUST002, CUST003...
function generateNextCustomerId(records) {
  let maxId = 0;
  records.forEach(r => {
    if (r.customerId) {
      const match = String(r.customerId).match(/^CUST(\d+)$/i);
      if (match) {
        const num = parseInt(match[1], 10);
        if (!isNaN(num) && num > maxId) {
          maxId = num;
        }
      }
    }
  });
  return 'CUST' + String(maxId + 1).padStart(3, '0');
}

// Helper: Validate payload constraints
const VALID_DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
const VALID_TABLE_TYPES = ['round', 'square', 'rectangle', 'auto'];
const VALID_LAYOUT_STYLES = ['standard', 'spacious'];
const VALID_STATUSES = ['Confirmed', 'Altered', 'Pending', 'Cancelled'];

function validateCustomerPayload(data, isUpdate = false) {
  const { name, phone, date, day, hallWidth, hallLength, tables, chairs } = data;

  // On Create: Validate name
  if (!isUpdate) {
    if (!name || typeof name !== 'string' || name.trim().length < 2) {
      return 'Customer name must be at least 2 characters.';
    }
    // Rule: Username cannot contain numbers
    if (/\d/.test(name)) {
      return 'Username must not contain numbers. Only alphabetic characters and spaces are allowed.';
    }
  }

  // Validate phone (10-digit number)
  if (phone !== undefined) {
    const cleanPhone = String(phone).trim();
    if (!/^\d{10}$/.test(cleanPhone)) {
      return 'Phone number must be a valid 10-digit number.';
    }
  }

  // Validate event date
  if (date !== undefined) {
    if (!date || isNaN(Date.parse(date))) {
      return 'A valid event date is required.';
    }
  }

  // Validate day of the week
  if (day !== undefined && !VALID_DAYS.includes(day)) {
    return `Invalid day of week. Allowed values: ${VALID_DAYS.join(', ')}`;
  }

  // Validate dimensions
  if (hallWidth !== undefined) {
    const w = parseFloat(hallWidth);
    if (isNaN(w) || w <= 0 || w > 50) {
      return 'Hall width must be a positive number up to 50 meters.';
    }
  }
  if (hallLength !== undefined) {
    const l = parseFloat(hallLength);
    if (isNaN(l) || l <= 0 || l > 50) {
      return 'Hall length must be a positive number up to 50 meters.';
    }
  }

  // Validate tables and chairs
  if (tables !== undefined) {
    const t = parseInt(tables, 10);
    if (isNaN(t) || t <= 0 || t > 50) {
      return 'Number of tables must be between 1 and 50.';
    }
  }
  if (chairs !== undefined) {
    const c = parseInt(chairs, 10);
    if (isNaN(c) || c <= 0 || c > 500) {
      return 'Number of chairs must be between 1 and 500.';
    }
  }

  return null;
}

// Middleware
app.use(express.json());

// Enable CORS
app.use((req, res, next) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, PATCH, DELETE, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  if (req.method === 'OPTIONS') {
    return res.sendStatus(204);
  }
  next();
});

// Serve static frontend assets
app.use(express.static(__dirname));

// ==========================================
// REST API ROUTES
// ==========================================

// 1. GET /api/customers - List all registrations with optional search & filter
app.get('/api/customers', (req, res) => {
  try {
    const records = readRecords();
    const query = (req.query.q || req.query.search || '').trim().toLowerCase();
    const statusFilter = (req.query.status || '').trim();

    let filtered = records;

    if (query) {
      filtered = filtered.filter(r =>
        (r.customerId && r.customerId.toLowerCase().includes(query)) ||
        (r.name && r.name.toLowerCase().includes(query)) ||
        (r.phone && r.phone.includes(query)) ||
        (r.day && r.day.toLowerCase().includes(query)) ||
        (r.status && r.status.toLowerCase().includes(query))
      );
    }

    if (statusFilter && statusFilter !== 'All') {
      filtered = filtered.filter(r => r.status && r.status.toLowerCase() === statusFilter.toLowerCase());
    }

    res.json({
      success: true,
      count: filtered.length,
      totalCount: records.length,
      customers: filtered
    });
  } catch (err) {
    res.status(500).json({ error: err.message || 'Server error reading registrations.' });
  }
});

// 2. GET /api/customers/:id - Fetch single customer record
app.get('/api/customers/:id', (req, res) => {
  try {
    const records = readRecords();
    const targetId = req.params.id.trim().toUpperCase();
    const found = records.find(r => r.customerId && r.customerId.toUpperCase() === targetId);

    if (!found) {
      return res.status(404).json({ error: `Registration '${targetId}' not found.` });
    }

    res.json({ success: true, customer: found });
  } catch (err) {
    res.status(500).json({ error: err.message || 'Server error fetching registration.' });
  }
});

// 3. POST /api/customers - Create new customer registration
app.post('/api/customers', (req, res) => {
  try {
    const records = readRecords();

    // Validate inputs
    const validationError = validateCustomerPayload(req.body, false);
    if (validationError) {
      return res.status(400).json({ error: validationError });
    }

    const {
      name,
      phone,
      date,
      day,
      hallWidth,
      hallLength,
      tables,
      chairs,
      tableType,
      layoutStyle,
      services,
      alterationNotes,
      customFields
    } = req.body;

    // Auto-generate clean serial customer ID: CUST001, CUST002...
    const customerId = generateNextCustomerId(records);

    const width = parseFloat(hallWidth) || 30;
    const length = parseFloat(hallLength) || 25;
    const numTables = parseInt(tables, 10) || 4;
    const numChairs = parseInt(chairs, 10) || 16;

    const newRecord = {
      customerId,
      id: Date.now(),
      name: name.trim(),
      phone: phone.trim(),
      date,
      day,
      hallWidth: width,
      hallLength: length,
      hallDimension: `${width}m × ${length}m`,
      tables: numTables,
      chairs: numChairs,
      tableType: tableType || 'round',
      layoutStyle: layoutStyle || 'standard',
      status: 'Confirmed',
      services: Array.isArray(services) ? services : [],
      alterationNotes: alterationNotes ? alterationNotes.trim() : '',
      customFields: customFields && typeof customFields === 'object' ? customFields : {},
      updateCount: 0, // State starts at 0: No update message on create
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };

    records.push(newRecord);
    writeRecords(records);

    res.status(201).json({
      success: true,
      message: `Registration ${newRecord.customerId} created successfully for ${newRecord.name}.`,
      customer: newRecord
    });
  } catch (err) {
    res.status(500).json({ error: err.message || 'Server error creating registration.' });
  }
});

// 4. PUT /api/customers/:id - Update customer record
// RULE: Never allow anyone to update/change username and customer ID. Other fields can be changed.
app.put('/api/customers/:id', (req, res) => {
  try {
    const records = readRecords();
    const targetId = req.params.id.trim().toUpperCase();
    const index = records.findIndex(r => r.customerId && r.customerId.toUpperCase() === targetId);

    if (index === -1) {
      return res.status(404).json({ error: `Customer record '${targetId}' not found.` });
    }

    const current = records[index];

    // Validate update fields
    const validationError = validateCustomerPayload(req.body, true);
    if (validationError) {
      return res.status(400).json({ error: validationError });
    }

    const {
      phone,
      date,
      day,
      hallWidth,
      hallLength,
      tables,
      chairs,
      tableType,
      layoutStyle
    } = req.body;

    const width = hallWidth !== undefined ? parseFloat(hallWidth) : current.hallWidth;
    const length = hallLength !== undefined ? parseFloat(hallLength) : current.hallLength;
    const numTables = tables !== undefined ? parseInt(tables, 10) : current.tables;
    const numChairs = chairs !== undefined ? parseInt(chairs, 10) : current.chairs;

    // Increment update count
    const nextUpdateCount = (current.updateCount || 0) + 1;

    // Preserve immutable customerId and name
    const updatedRecord = {
      ...current,
      customerId: current.customerId, // IMMUTABLE
      name: current.name,             // IMMUTABLE
      phone: phone !== undefined ? phone.trim() : current.phone,
      date: date !== undefined ? date : current.date,
      day: day !== undefined ? day : current.day,
      hallWidth: width,
      hallLength: length,
      hallDimension: `${width}m × ${length}m`,
      tables: numTables,
      chairs: numChairs,
      tableType: tableType !== undefined ? tableType : current.tableType,
      layoutStyle: layoutStyle !== undefined ? layoutStyle : current.layoutStyle,
      updateCount: nextUpdateCount,
      updatedAt: new Date().toISOString()
    };

    records[index] = updatedRecord;
    writeRecords(records);

    // Also update alteredData if already present
    const alteredList = getAlteredData();
    const altIdx = alteredList.findIndex(a => a.customerId === targetId);
    if (altIdx !== -1) {
      alteredList[altIdx] = updatedRecord;
      writeAlteredData(alteredList);
    }

    res.json({
      success: true,
      message: `Registration ${updatedRecord.customerId} updated successfully.`,
      customer: updatedRecord,
      updateCount: nextUpdateCount
    });
  } catch (err) {
    res.status(500).json({ error: err.message || 'Server error updating registration.' });
  }
});

// 5. PATCH /api/customers/:id/alter - Alter status, services, customFields, and notes (As in Exp 3)
app.patch('/api/customers/:id/alter', (req, res) => {
  try {
    const records = readRecords();
    const targetId = req.params.id.trim().toUpperCase();
    const index = records.findIndex(r => r.customerId && r.customerId.toUpperCase() === targetId);

    if (index === -1) {
      return res.status(404).json({ error: `Customer record '${targetId}' not found for alteration.` });
    }

    const current = records[index];
    const { status, services, alterationNotes, customFields } = req.body;

    if (status !== undefined && !VALID_STATUSES.includes(status)) {
      return res.status(400).json({
        error: `Invalid status '${status}'. Allowed values: ${VALID_STATUSES.join(', ')}`
      });
    }

    if (services !== undefined && !Array.isArray(services) && typeof services !== 'string') {
      return res.status(400).json({
        error: 'Services must be an array of selected options.'
      });
    }

    if (alterationNotes !== undefined && typeof alterationNotes === 'string' && alterationNotes.length > 2000) {
      return res.status(400).json({
        error: 'Alteration notes cannot exceed 2000 characters.'
      });
    }

    const finalServices = services !== undefined
      ? (Array.isArray(services) ? services : [services])
      : (current.services || []);

    const nextUpdateCount = (current.updateCount || 0) + 1;

    const alteredRecord = {
      ...current,
      customerId: current.customerId, // IMMUTABLE
      name: current.name,             // IMMUTABLE
      status: status || current.status || 'Altered',
      services: finalServices,
      alterationNotes: alterationNotes !== undefined ? String(alterationNotes).trim() : (current.alterationNotes || ''),
      customFields: customFields && typeof customFields === 'object' ? customFields : (current.customFields || {}),
      updateCount: nextUpdateCount,
      alteredAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };

    records[index] = alteredRecord;
    writeRecords(records);

    // Save strictly to altered-data.json as in Exp 3
    const alteredList = getAlteredData();
    const altIndex = alteredList.findIndex(c => c.customerId === targetId);
    if (altIndex !== -1) {
      alteredList[altIndex] = alteredRecord;
    } else {
      alteredList.push(alteredRecord);
    }
    writeAlteredData(alteredList);

    res.json({
      success: true,
      message: `Registration ${alteredRecord.customerId} altered successfully.`,
      customer: alteredRecord,
      updateCount: nextUpdateCount
    });
  } catch (err) {
    res.status(500).json({ error: err.message || 'Server error altering registration.' });
  }
});

// 6. DELETE /api/customers/:id - Delete customer registration
app.delete('/api/customers/:id', (req, res) => {
  try {
    const records = readRecords();
    const targetId = req.params.id.trim().toUpperCase();
    const index = records.findIndex(r => r.customerId && r.customerId.toUpperCase() === targetId);

    if (index === -1) {
      return res.status(404).json({ error: `Customer record '${targetId}' not found.` });
    }

    const deleted = records.splice(index, 1)[0];
    writeRecords(records);

    // Also remove from altered-data.json if present
    const alteredList = getAlteredData();
    const altIndex = alteredList.findIndex(c => c.customerId === targetId);
    if (altIndex !== -1) {
      alteredList.splice(altIndex, 1);
      writeAlteredData(alteredList);
    }

    res.json({
      success: true,
      message: `Registration ${deleted.customerId} (${deleted.name}) deleted successfully.`,
      deleted
    });
  } catch (err) {
    res.status(500).json({ error: err.message || 'Server error deleting registration.' });
  }
});

// 7. POST /api/reset - Empty the database (Required for live lab demo)
app.post('/api/reset', (req, res) => {
  try {
    writeRecords([]);
    writeAlteredData([]);
    res.json({
      success: true,
      message: 'records.json and altered-data.json have been reset to empty arrays []. Ready for live demonstration.'
    });
  } catch (err) {
    res.status(500).json({ error: err.message || 'Failed to reset database.' });
  }
});

// Page Routes
app.get('/register', (req, res) => {
  res.sendFile(path.join(__dirname, 'register.html'));
});

app.get('/register.html', (req, res) => {
  res.sendFile(path.join(__dirname, 'register.html'));
});

app.get('/index.html', (req, res) => {
  res.sendFile(path.join(__dirname, 'index.html'));
});

app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, 'index.html'));
});

// Fallback to index.html
app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, 'index.html'));
});

// Start Server
app.listen(PORT, () => {
  console.log('====================================================');
  console.log(`Dining Reservation Management System - Exp 4`);
  console.log(`Server running at: http://localhost:${PORT}`);
  console.log(`Main Records File: ${DATA_FILE}`);
  console.log(`Altered Records File: ${ALTERED_FILE}`);
  console.log('====================================================');
});
