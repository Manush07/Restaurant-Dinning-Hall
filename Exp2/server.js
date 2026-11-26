const http = require('http');
const fs = require('fs');
const path = require('path');

const FILE = path.join(__dirname, 'bookings.json');
if (!fs.existsSync(FILE)) fs.writeFileSync(FILE, '[]');

const server = http.createServer((req, res) => {
  // Enable CORS for VS Code Live Server & cross-origin requests
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') {
    res.writeHead(204);
    return res.end();
  }

  if (req.method === 'GET' && (req.url === '/' || req.url === '/index.html')) {
    res.writeHead(200, { 'Content-Type': 'text/html' });
    return fs.createReadStream(path.join(__dirname, 'index.html')).pipe(res);
  }

  if (req.method === 'GET' && req.url === '/styles.css') {
    res.writeHead(200, { 'Content-Type': 'text/css' });
    return fs.createReadStream(path.join(__dirname, 'styles.css')).pipe(res);
  }

  if (req.method === 'GET' && req.url === '/latest') {
    const list = JSON.parse(fs.readFileSync(FILE, 'utf8') || '[]');
    const latest = list.length > 0 ? list[list.length - 1] : null;
    res.writeHead(200, { 'Content-Type': 'application/json' });
    return res.end(JSON.stringify({ booking: latest }));
  }

  if (req.method === 'POST' && req.url === '/book') {
    let body = '';
    req.on('data', chunk => body += chunk);
    req.on('end', () => {
      try {
        const { name, phone, date, day, hallWidth, hallLength, tables, chairs, tableType, layoutStyle } = JSON.parse(body || '{}');

        // Validation
        if (!name || name.trim().length < 2) throw new Error('Customer name must be at least 2 characters.');
        if (!phone || !/^\d{10}$/.test(phone)) throw new Error('Phone must be a valid 10-digit number.');
        if (!date) throw new Error('Event date is required.');
        if (!day) throw new Error('Event day is required.');

        const width = parseFloat(hallWidth);
        const length = parseFloat(hallLength);
        if (isNaN(width) || isNaN(length) || width <= 0 || length <= 0) throw new Error('Hall dimensions must be positive numbers.');

        const numTables = parseInt(tables, 10);
        const numChairs = parseInt(chairs, 10);
        if (isNaN(numTables) || numTables < 1) throw new Error('No. of tables must be at least 1.');
        if (isNaN(numChairs) || numChairs < 1) throw new Error('Chairs per table must be at least 1.');

        // Generate automatic Customer ID
        const list = JSON.parse(fs.readFileSync(FILE, 'utf8') || '[]');
        let maxNum = 0;
        list.forEach(c => {
          if (c.customerId) {
            const m = c.customerId.match(/^CUST(\d+)$/i);
            if (m) {
              const n = parseInt(m[1], 10);
              if (n > maxNum) maxNum = n;
            }
          }
        });
        const customerId = 'CUST' + String(maxNum + 1).padStart(4, '0');

        // Save entry to bookings.json
        const booking = {
          customerId,
          id: Date.now(),
          name: name.trim(),
          phone,
          date,
          day,
          hallDimension: `${width}m × ${length}m`,
          hallWidth: width,
          hallLength: length,
          tables: numTables,
          chairs: numChairs,
          tableType: tableType || 'auto',
          layoutStyle: layoutStyle || 'standard'
        };

        list.push(booking);
        fs.writeFileSync(FILE, JSON.stringify(list, null, 2));

        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ success: true, booking }));
      } catch (err) {
        res.writeHead(400, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: err.message }));
      }
    });
    return;
  }

  res.writeHead(404, { 'Content-Type': 'text/plain' });
  res.end('Not Found');
});

const PORT = 3000;
server.listen(PORT, () => console.log(`Exp 2 Server running at http://localhost:${PORT}`));
