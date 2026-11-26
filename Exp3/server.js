const express = require('express');
const fs = require('fs');
const path = require('path');

const app = express();
const PORT = 3001;
const ALTERED_FILE = path.join(__dirname, 'altered-data.json');
const EXP2_FILE = path.join(__dirname, '..', 'Exp2', 'bookings.json');

// Helpers for file persistence
function getExp2Data() {
  try {
    if (fs.existsSync(EXP2_FILE)) {
      return JSON.parse(fs.readFileSync(EXP2_FILE, 'utf8') || '[]');
    }
  } catch (err) { }
  return [];
}

function writeExp2Data(data) {
  try {
    fs.writeFileSync(EXP2_FILE, JSON.stringify(data, null, 2));
  } catch (err) { }
}

function getAlteredData() {
  try {
    if (fs.existsSync(ALTERED_FILE)) {
      return JSON.parse(fs.readFileSync(ALTERED_FILE, 'utf8') || '[]');
    }
  } catch (err) { }
  return [];
}

function writeAlteredData(data) {
  try {
    fs.writeFileSync(ALTERED_FILE, JSON.stringify(data, null, 2));
  } catch (err) { }
}

function readCustomers() {
  const exp2Data = getExp2Data();
  const alteredData = getAlteredData();

  // Merge altered records over Exp2 base records
  alteredData.forEach(alt => {
    const idx = exp2Data.findIndex(c => c.customerId && c.customerId === alt.customerId);
    if (idx !== -1) {
      exp2Data[idx] = { ...exp2Data[idx], ...alt };
    } else {
      exp2Data.push(alt); // Include alterations even if original was missing somehow
    }
  });

  return exp2Data;
}

// Pulled records will be lazily loaded in readCustomers now.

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

// Serve frontend static assets from current directory
app.use(express.static(__dirname));


// Manual trigger endpoint to pull fresh bookings from Exp 2
app.get('/api/sync-exp2', (req, res) => {
  const customers = readCustomers();
  res.json({ success: true, message: 'Currently reading from correct location.', count: customers.length, customers });
});



// 1. GET /api/customers (or /api/bookings) - Fetch all registrations
function getAllRegistrations(req, res) {
  const customers = readCustomers();
  const query = (req.query.q || req.query.search || '').trim().toLowerCase();

  if (!query) {
    return res.json({ success: true, count: customers.length, customers, bookings: customers });
  }

  const filtered = customers.filter(c => {
    return (
      (c.customerId && c.customerId.toLowerCase().includes(query)) ||
      (c.name && c.name.toLowerCase().includes(query)) ||
      (c.phone && c.phone.includes(query)) ||
      (c.day && c.day.toLowerCase().includes(query)) ||
      (c.status && c.status.toLowerCase().includes(query))
    );
  });

  res.json({ success: true, count: filtered.length, customers: filtered, bookings: filtered });
}

app.get('/api/customers', getAllRegistrations);
app.get('/api/bookings', getAllRegistrations);

// 2. GET /api/customers/:id (or /api/bookings/:id) - Fetch single registration
function getSingleRegistration(req, res) {
  const { id } = req.params;
  const customers = readCustomers();
  const found = customers.find(c => c.customerId === id);

  if (!found) {
    return res.status(404).json({ error: `Customer registration '${id}' not found.` });
  }

  res.json({ success: true, customer: found, booking: found });
}

app.get('/api/customers/:id', getSingleRegistration);
app.get('/api/bookings/:id', getSingleRegistration);

// 3. POST /api/customers (or /api/bookings) - Create registration
const VALID_DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
const VALID_TABLE_TYPES = ['auto', 'round', 'square', 'round-square', 'round-rectangle', 'rectangle'];
const VALID_LAYOUT_STYLES = ['standard', 'spacious'];
const VALID_STATUSES = ['Confirmed', 'Altered', 'Cancelled', 'Pending'];

function getChairLimit(tableType) {
  switch (tableType) {
    case 'square': return 4;
    case 'round': return 6;
    case 'round-square': return 6;
    case 'rectangle': return 8;
    case 'round-rectangle': return 8;
    case 'auto': return 8;
    default: return 8;
  }
}

function validateCustomerPayload(data, isUpdate = false, current = null) {
  const customerId = data.customerId !== undefined ? String(data.customerId).trim() : (current ? current.customerId : '');
  const name = data.name !== undefined ? String(data.name).trim() : (current ? current.name : '');
  const phone = data.phone !== undefined ? String(data.phone).trim() : (current ? current.phone : '');
  const date = data.date !== undefined ? String(data.date).trim() : (current ? current.date : '');
  const day = data.day !== undefined ? String(data.day).trim() : (current ? current.day : '');

  const hallWidth = data.hallWidth !== undefined ? parseFloat(data.hallWidth) : (current ? current.hallWidth : NaN);
  const hallLength = data.hallLength !== undefined ? parseFloat(data.hallLength) : (current ? current.hallLength : NaN);
  const tables = data.tables !== undefined ? parseInt(data.tables, 10) : (current ? current.tables : NaN);
  const chairs = data.chairs !== undefined ? parseInt(data.chairs, 10) : (current ? current.chairs : NaN);
  const tableType = data.tableType !== undefined ? String(data.tableType).trim() : (current ? current.tableType : 'auto');
  const layoutStyle = data.layoutStyle !== undefined ? String(data.layoutStyle).trim() : (current ? current.layoutStyle : 'standard');

  if (isUpdate && data.customerId !== undefined && !customerId) {
    return 'Customer ID cannot be empty.';
  }

  if (!name || name.length < 2) {
    return 'Customer name must be at least 2 characters.';
  }

  if (!phone || !/^\d{10}$/.test(phone)) {
    return 'Phone must be a valid 10-digit number.';
  }

  if (!date || isNaN(Date.parse(date))) {
    return 'Event date is required.';
  }

  const todayStr = new Date().toISOString().split('T')[0];
  let minDate = todayStr;
  if (isUpdate && current && current.date && current.date < todayStr) {
    minDate = current.date;
  }

  if (date < minDate) {
    if (minDate === todayStr) {
      return `Event date cannot be older than today's date (${todayStr}).`;
    } else {
      return `Event date cannot be older than the current selected date (${current.date}) or today's date (${todayStr}).`;
    }
  }

  if (!day || !VALID_DAYS.includes(day)) {
    return 'Event day is required.';
  }

  if (isNaN(hallWidth) || isNaN(hallLength) || hallWidth <= 0 || hallLength <= 0) {
    return 'Hall dimensions must be positive numbers.';
  }

  if (hallWidth > 50 || hallLength > 50) {
    return 'Hall dimensions cannot exceed 50m × 50m.';
  }

  if (isNaN(tables) || tables < 1) {
    return 'No. of tables must be at least 1.';
  }

  const maxTables = Math.floor(hallWidth / 2) * Math.floor(hallLength / 2);
  if (tables > maxTables) {
    return `Cannot fit ${tables} tables in a ${hallWidth}m × ${hallLength}m hall. Maximum capacity is ${maxTables} tables.`;
  }

  if (isNaN(chairs) || chairs < 1 || chairs > 8) {
    return 'Chairs per table must be between 1 and 8.';
  }

  if (!VALID_TABLE_TYPES.includes(tableType)) {
    return `Invalid table geometry '${tableType}'. Allowed: ${VALID_TABLE_TYPES.join(', ')}.`;
  }

  if (tableType === 'auto' && chairs > 8) {
    return 'Auto tables can only have up to 8 chairs.';
  }
  if (tableType === 'round' && chairs > 6) {
    return 'Round tables can only have up to 6 chairs.';
  }
  if (tableType === 'square' && chairs > 4) {
    return 'Square tables can only have up to 4 chairs.';
  }
  if (tableType === 'round-square' && chairs > 6) {
    return 'Round and Square tables can only have up to 6 chairs (Squares get 4 max, Rounds get 6).';
  }
  if (tableType === 'rectangle' && chairs > 8) {
    return 'Rectangle tables can only have up to 8 chairs.';
  }
  if (tableType === 'round-rectangle' && chairs > 8) {
    return 'Round and Rectangle tables can only have up to 8 chairs (Rounds get 6 max, Rectangles get 8).';
  }

  if (!VALID_LAYOUT_STYLES.includes(layoutStyle)) {
    return `Invalid layout style '${layoutStyle}'. Allowed: ${VALID_LAYOUT_STYLES.join(', ')}.`;
  }

  return null;
}

// 3. POST /api/customers (or /api/bookings) - Create registration
function createRegistration(req, res) {
  try {
    const {
      customerId,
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
      alterationNotes
    } = req.body;

    const customers = readCustomers();

    // Auto-generate customerId unconditionally
    let maxNum = 0;
    customers.forEach(c => {
      if (c.customerId) {
        const m = c.customerId.match(/^CUST(\d+)$/i);
        if (m) {
          const n = parseInt(m[1], 10);
          if (n > maxNum) maxNum = n;
        }
      }
    });
    const finalCustId = 'CUST' + String(maxNum + 1).padStart(4, '0');



    // Validate payload
    const validationError = validateCustomerPayload(req.body, false, null);
    if (validationError) {
      return res.status(400).json({ error: validationError });
    }

    const width = parseFloat(hallWidth);
    const length = parseFloat(hallLength);
    const numTables = parseInt(tables, 10);
    const numChairs = parseInt(chairs, 10);
    const newRegistration = {
      customerId: finalCustId,
      id: Date.now(),
      name: name.trim(),
      phone: phone.trim(),
      date,
      day,
      hallDimension: `${width}m × ${length}m`,
      hallWidth: width,
      hallLength: length,
      tables: numTables,
      chairs: numChairs,
      tableType: tableType || 'auto',
      layoutStyle: layoutStyle || 'standard',
      status: 'Confirmed',
      services: Array.isArray(services) ? services : [],
      alterationNotes: alterationNotes ? alterationNotes.trim() : '',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };

    // For Create: write directly to Exp2
    const exp2Customers = getExp2Data();
    exp2Customers.push(newRegistration);
    writeExp2Data(exp2Customers);

    res.status(201).json({
      success: true,
      message: `Registration created successfully for ${newRegistration.customerId}.`,
      customer: newRegistration,
      booking: newRegistration
    });
  } catch (err) {
    res.status(500).json({ error: err.message || 'Internal server error.' });
  }
}

app.post('/api/customers', createRegistration);
app.post('/api/bookings', createRegistration);

// 4. PUT /api/customers/:id (or /api/bookings/:id) - Modify details
function updateRegistration(req, res) {
  try {
    const { id } = req.params;
    if (!id || !id.trim()) {
      return res.status(400).json({ error: 'Customer identifier is required in URL.' });
    }

    const customers = readCustomers();
    const index = customers.findIndex(c => c.customerId === id);

    if (index === -1) {
      return res.status(404).json({ error: `Registration '${id}' not found for updating.` });
    }

    const current = customers[index];
    const {
      customerId,
      name,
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

    // Customer ID cannot be changed. Keep targetCustId as current.customerId.
    let targetCustId = current.customerId;

    // Run complete field and business constraint validations
    const validationError = validateCustomerPayload(req.body, true, current);
    if (validationError) {
      return res.status(400).json({ error: validationError });
    }

    const width = hallWidth !== undefined ? parseFloat(hallWidth) : current.hallWidth;
    const length = hallLength !== undefined ? parseFloat(hallLength) : current.hallLength;
    const numTables = tables !== undefined ? parseInt(tables, 10) : current.tables;
    const numChairs = chairs !== undefined ? parseInt(chairs, 10) : current.chairs;

    const updatedCustomer = {
      ...current,
      customerId: targetCustId,
      name: name !== undefined ? name.trim() : current.name,
      phone: phone !== undefined ? phone.trim() : current.phone,
      date: date !== undefined ? date : current.date,
      day: day !== undefined ? day : current.day,
      hallWidth: width,
      hallLength: length,
      hallDimension: `${width}m × ${length}m`,
      tables: numTables,
      chairs: numChairs,
      tableType: tableType !== undefined ? tableType : (current.tableType || 'auto'),
      layoutStyle: layoutStyle !== undefined ? layoutStyle : (current.layoutStyle || 'standard'),
      updatedAt: new Date().toISOString()
    };

    // For Update: write directly to Exp2
    const exp2Customers = getExp2Data();
    const exp2Index = exp2Customers.findIndex(c => c.customerId === id);
    if (exp2Index !== -1) {
      exp2Customers[exp2Index] = updatedCustomer;
      writeExp2Data(exp2Customers);
    }

    // Also update alteredData if present, otherwise stale full-records in alteredData will overwrite this update
    const alteredData = getAlteredData();
    const altIndex = alteredData.findIndex(c => c.customerId === id);
    if (altIndex !== -1) {
      alteredData[altIndex] = updatedCustomer;
      writeAlteredData(alteredData);
    }

    res.json({
      success: true,
      message: `Registration ${updatedCustomer.customerId} updated successfully.`,
      customer: updatedCustomer,
      booking: updatedCustomer
    });
  } catch (err) {
    res.status(500).json({ error: err.message || 'Internal server error.' });
  }
}

app.put('/api/customers/:id', updateRegistration);
app.put('/api/bookings/:id', updateRegistration);

// 5. PATCH /api/customers/:id/alter - Alter status, services, notes
function alterRegistration(req, res) {
  try {
    const { id } = req.params;
    const customers = readCustomers();
    const index = customers.findIndex(c => c.customerId === id);

    if (index === -1) {
      return res.status(404).json({ error: `Registration '${id}' not found for alteration.` });
    }

    const current = customers[index];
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

    const updatedCustomer = {
      ...current,
      status: status || current.status || 'Altered',
      services: finalServices,
      alterationNotes: alterationNotes !== undefined ? String(alterationNotes).trim() : (current.alterationNotes || ''),
      customFields: customFields && typeof customFields === 'object' ? customFields : (current.customFields || {}),
      alteredAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };

    // For Alter: write strictly to Exp3 altered-data.json
    const alteredData = getAlteredData();
    const altIndex = alteredData.findIndex(c => c.customerId === id);
    if (altIndex !== -1) {
      alteredData[altIndex] = updatedCustomer;
    } else {
      alteredData.push(updatedCustomer);
    }
    writeAlteredData(alteredData);

    res.json({
      success: true,
      message: `Registration ${updatedCustomer.customerId} altered successfully.`,
      customer: updatedCustomer,
      booking: updatedCustomer
    });
  } catch (err) {
    res.status(500).json({ error: err.message || 'Internal server error.' });
  }
}

app.patch('/api/customers/:id/alter', alterRegistration);
app.patch('/api/bookings/:id/alter', alterRegistration);

// 6. DELETE /api/customers/:id - Delete registration
function deleteRegistration(req, res) {
  try {
    const { id } = req.params;
    const customers = readCustomers();
    const index = customers.findIndex(c => c.customerId === id);

    if (index === -1) {
      return res.status(404).json({ error: `Registration '${id}' not found for deletion.` });
    }

    const deleted = customers[index];

    // For Delete: remove from Exp2
    const exp2Customers = getExp2Data();
    const exp2Index = exp2Customers.findIndex(c => c.customerId === id);
    if (exp2Index !== -1) {
      exp2Customers.splice(exp2Index, 1);
      writeExp2Data(exp2Customers);
    }

    // Also remove from Altered data if it exists there
    const alteredData = getAlteredData();
    const altIndex = alteredData.findIndex(c => c.customerId === id);
    if (altIndex !== -1) {
      alteredData.splice(altIndex, 1);
      writeAlteredData(alteredData);
    }

    res.json({
      success: true,
      message: `Registration ${deleted.customerId} deleted successfully.`,
      deleted
    });
  } catch (err) {
    res.status(500).json({ error: err.message || 'Internal server error.' });
  }
}

app.delete('/api/customers/:id', deleteRegistration);
app.delete('/api/bookings/:id', deleteRegistration);

// Fallback to index.html
app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, 'index.html'));
});

// Start Server
app.listen(PORT, () => {
  console.log(`Server running at http://localhost:${PORT}`);
});
