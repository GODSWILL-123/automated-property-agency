/**
 * RIVER Property Agency - Express Server
 * Full-stack Node.js/Express backend with MySQL integration
 * Asaba Property Rental - Zero Payments | Direct Contact | Mobile-First
 */

const express = require('express');
const mysql = require('mysql2/promise');
const bcrypt = require('bcrypt');
const bodyParser = require('body-parser');
const cors = require('cors');
const multer = require('multer');
const session = require('express-session');
const path = require('path');
const fs = require('fs');
require('dotenv').config();

const app = express();
const PORT = process.env.PORT || 3000;
const HOST = process.env.HOST || 'localhost';

// ============ MIDDLEWARE ============
app.use(cors());
app.use(bodyParser.json({ limit: '50mb' }));
app.use(bodyParser.urlencoded({ limit: '50mb', extended: true }));
app.use(express.static(path.join(__dirname, 'public')));
app.use(session({
  secret: 'river-property-agency-secret-2024',
  resave: false,
  saveUninitialized: true
}));

// ============ UPLOAD CONFIGURATION ============
const uploadDir = path.join(__dirname, 'public', 'uploads');
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, uploadDir);
  },
  filename: (req, file, cb) => {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    cb(null, uniqueSuffix + path.extname(file.originalname));
  }
});

const upload = multer({
  storage,
  limits: { fileSize: process.env.MAX_FILE_SIZE || 5242880 },
  fileFilter: (req, file, cb) => {
    const allowedTypes = /jpeg|jpg|png|gif/;
    const extname = allowedTypes.test(path.extname(file.originalname).toLowerCase());
    const mimetype = allowedTypes.test(file.mimetype);
    if (mimetype && extname) {
      return cb(null, true);
    } else {
      cb(new Error('Only image files are allowed'));
    }
  }
});

// ============ DATABASE CONNECTION POOL ============
const pool = mysql.createPool({
  host: process.env.DB_HOST || 'localhost',
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD || '',
  database: process.env.DB_NAME || 'river_property_db',
  port: process.env.DB_PORT || 3306,
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0,
});

// ============ UTILITY FUNCTIONS ============
async function hashPassword(password) {
  const saltRounds = parseInt(process.env.BCRYPT_ROUNDS) || 10;
  return await bcrypt.hash(password, saltRounds);
}

async function comparePassword(password, hash) {
  return await bcrypt.compare(password, hash);
}

function isAuthenticated(req, res, next) {
  if (req.session && req.session.user) {
    next();
  } else {
    res.status(401).json({ error: 'Please login first' });
  }
}

// ============ ROUTES - STATIC PAGES ============
app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

app.get('/register', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'register.html'));
});

app.get('/login', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'login.html'));
});

app.get('/directory', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'directory.html'));
});

app.get('/landlord-dashboard', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'landlord-dashboard.html'));
});

app.get('/client-dashboard', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'client-dashboard.html'));
});

app.get('/random-ads', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'random-ads.html'));
});

app.get('/property-listings', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'property-listings.html'));
});

// ============ API ROUTES - AUTHENTICATION ============
app.post('/api/register', async (req, res) => {
  try {
    const {
      full_name,
      email_address,
      phone_number,
      password,
      user_role,
      government_id,
      date_of_birth,
      state_of_origin,
      nationality
    } = req.body;

    if (!full_name || !email_address || !phone_number || !password || !user_role) {
      return res.status(400).json({ error: 'Missing required fields' });
    }

    if (user_role === 'landlord' && !government_id) {
      return res.status(400).json({ error: 'Government ID required for landlords' });
    }

    const password_hash = await hashPassword(password);
    const connection = await pool.getConnection();

    const query = `
      INSERT INTO users (
        full_name, email_address, phone_number, password_hash, user_role,
        government_id, date_of_birth, state_of_origin, nationality
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `;

    const [result] = await connection.execute(query, [
      full_name,
      email_address,
      phone_number,
      password_hash,
      user_role,
      government_id || null,
      date_of_birth || null,
      state_of_origin || null,
      nationality || null
    ]);

    connection.release();

    res.status(201).json({
      success: true,
      message: 'Registration successful',
      user_id: result.insertId
    });
  } catch (error) {
    console.error('Registration error:', error);
    if (error.code === 'ER_DUP_ENTRY') {
      res.status(400).json({ error: 'Email already registered' });
    } else {
      res.status(500).json({ error: 'Registration failed' });
    }
  }
});

app.post('/api/login', async (req, res) => {
  try {
    const { email_address, password } = req.body;

    if (!email_address || !password) {
      return res.status(400).json({ error: 'Email and password required' });
    }

    const connection = await pool.getConnection();
    const [rows] = await connection.execute(
      'SELECT * FROM users WHERE email_address = ?',
      [email_address]
    );
    connection.release();

    if (rows.length === 0) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }

    const user = rows[0];
    const passwordMatch = await comparePassword(password, user.password_hash);

    if (!passwordMatch) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }

    req.session.user = {
      user_id: user.user_id,
      full_name: user.full_name,
      email_address: user.email_address,
      user_role: user.user_role,
      phone_number: user.phone_number
    };

    res.json({
      success: true,
      user: req.session.user
    });
  } catch (error) {
    console.error('Login error:', error);
    res.status(500).json({ error: 'Login failed' });
  }
});

app.post('/api/logout', (req, res) => {
  req.session.destroy((err) => {
    if (err) {
      return res.status(500).json({ error: 'Logout failed' });
    }
    res.json({ success: true, message: 'Logged out successfully' });
  });
});

app.get('/api/session', (req, res) => {
  if (req.session && req.session.user) {
    res.json({ success: true, user: req.session.user });
  } else {
    res.status(401).json({ error: 'Not authenticated' });
  }
});

// ============ API ROUTES - PROPERTIES ============
app.post('/api/properties', isAuthenticated, upload.single('image'), async (req, res) => {
  try {
    const {
      property_type,
      rental_cost,
      physical_address,
      location_zone,
      bedrooms,
      bathrooms,
      description
    } = req.body;

    if (!property_type || !rental_cost || !physical_address || !location_zone) {
      return res.status(400).json({ error: 'Missing required fields' });
    }

    const validZones = [
      'Cable Point',
      'Dennis Osadebay Zone',
      'Ibusa',
      'Ezennei',
      'Issele-Asagba',
      'Obiaruku',
      'Issele-Uku',
      'Ugbolu',
      'Okpanam',
      'Amachai',
      'Bonsaac'
    ];

    if (!validZones.includes(location_zone)) {
      return res.status(400).json({ error: 'Invalid location zone' });
    }

    const image_url = req.file ? `/uploads/${req.file.filename}` : null;
    const connection = await pool.getConnection();

    const query = `
      INSERT INTO properties (
        landlord_id, property_type, rental_cost, physical_address,
        location_zone, bedrooms, bathrooms, description, image_url, is_available
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 1)
    `;

    const [result] = await connection.execute(query, [
      req.session.user.user_id,
      property_type,
      rental_cost,
      physical_address,
      location_zone,
      bedrooms || null,
      bathrooms || null,
      description || null,
      image_url
    ]);

    connection.release();

    res.status(201).json({
      success: true,
      message: 'Property listed successfully',
      property_id: result.insertId
    });
  } catch (error) {
    console.error('Property creation error:', error);
    res.status(500).json({ error: 'Failed to create property listing' });
  }
});

app.get('/api/properties', async (req, res) => {
  try {
    const { zone, max_price, property_type, sort } = req.query;

    let query = `
      SELECT 
        p.property_id,
        p.property_type,
        p.rental_cost,
        p.physical_address,
        p.location_zone,
        p.bedrooms,
        p.bathrooms,
        p.description,
        p.image_url,
        p.is_available,
        u.full_name,
        u.phone_number
      FROM properties p
      JOIN users u ON p.landlord_id = u.user_id
      WHERE p.is_available = 1
    `;

    const params = [];

    if (zone) {
      query += ' AND p.location_zone = ?';
      params.push(zone);
    }

    if (max_price) {
      query += ' AND p.rental_cost <= ?';
      params.push(parseFloat(max_price));
    }

    if (property_type) {
      query += ' AND p.property_type = ?';
      params.push(property_type);
    }

    if (sort === 'price_asc') {
      query += ' ORDER BY p.rental_cost ASC';
    } else if (sort === 'price_desc') {
      query += ' ORDER BY p.rental_cost DESC';
    } else {
      query += ' ORDER BY p.created_at DESC';
    }

    const connection = await pool.getConnection();
    const [properties] = await connection.execute(query, params);
    connection.release();

    res.json({
      success: true,
      count: properties.length,
      properties
    });
  } catch (error) {
    console.error('Property fetch error:', error);
    res.status(500).json({ error: 'Failed to fetch properties' });
  }
});

app.get('/api/properties/:id', async (req, res) => {
  try {
    const { id } = req.params;

    const connection = await pool.getConnection();
    const [rows] = await connection.execute(
      `
      SELECT 
        p.*,
        u.full_name,
        u.phone_number,
        u.email_address
      FROM properties p
      JOIN users u ON p.landlord_id = u.user_id
      WHERE p.property_id = ?
      `,
      [id]
    );
    connection.release();

    if (rows.length === 0) {
      return res.status(404).json({ error: 'Property not found' });
    }

    res.json({
      success: true,
      property: rows[0]
    });
  } catch (error) {
    console.error('Property detail fetch error:', error);
    res.status(500).json({ error: 'Failed to fetch property details' });
  }
});

app.put('/api/properties/:id/toggle-availability', isAuthenticated, async (req, res) => {
  try {
    const { id } = req.params;
    const { is_available } = req.body;

    if (typeof is_available !== 'number' || ![0, 1].includes(is_available)) {
      return res.status(400).json({ error: 'is_available must be 0 or 1' });
    }

    const connection = await pool.getConnection();
    const [result] = await connection.execute(
      'UPDATE properties SET is_available = ? WHERE property_id = ? AND landlord_id = ?',
      [is_available, id, req.session.user.user_id]
    );
    connection.release();

    if (result.affectedRows === 0) {
      return res.status(404).json({ error: 'Property not found or unauthorized' });
    }

    res.json({
      success: true,
      message: `Property marked as ${is_available ? 'available' : 'occupied'}`
    });
  } catch (error) {
    console.error('Availability toggle error:', error);
    res.status(500).json({ error: 'Failed to toggle availability' });
  }
});

app.get('/api/landlord-properties', isAuthenticated, async (req, res) => {
  try {
    const connection = await pool.getConnection();
    const [properties] = await connection.execute(
      'SELECT * FROM properties WHERE landlord_id = ? ORDER BY created_at DESC',
      [req.session.user.user_id]
    );
    connection.release();

    res.json({
      success: true,
      count: properties.length,
      properties
    });
  } catch (error) {
    console.error('Landlord properties fetch error:', error);
    res.status(500).json({ error: 'Failed to fetch properties' });
  }
});

// ============ API ROUTES - RANDOM ADS ============
app.post('/api/random-ads', upload.single('image'), async (req, res) => {
  try {
    const {
      submitter_name,
      submitter_phone,
      submitter_email,
      property_type,
      rental_cost,
      physical_address,
      location_zone,
      bedrooms,
      bathrooms,
      description
    } = req.body;

    if (!submitter_name || !submitter_phone || !property_type || !rental_cost || !physical_address || !location_zone) {
      return res.status(400).json({ error: 'Missing required fields' });
    }

    const image_url = req.file ? `/uploads/${req.file.filename}` : null;
    const connection = await pool.getConnection();

    const query = `
      INSERT INTO random_ads (
        submitter_name, submitter_phone, submitter_email, property_type,
        rental_cost, physical_address, location_zone, bedrooms, bathrooms,
        description, image_url, is_available
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)
    `;

    const [result] = await connection.execute(query, [
      submitter_name,
      submitter_phone,
      submitter_email || null,
      property_type,
      rental_cost,
      physical_address,
      location_zone,
      bedrooms || null,
      bathrooms || null,
      description || null,
      image_url
    ]);

    connection.release();

    res.status(201).json({
      success: true,
      message: 'Ad posted successfully',
      ad_id: result.insertId
    });
  } catch (error) {
    console.error('Random ad creation error:', error);
    res.status(500).json({ error: 'Failed to post ad' });
  }
});

app.get('/api/random-ads', async (req, res) => {
  try {
    const { zone, max_price, property_type } = req.query;

    let query = 'SELECT * FROM random_ads WHERE is_available = 1';
    const params = [];

    if (zone) {
      query += ' AND location_zone = ?';
      params.push(zone);
    }

    if (max_price) {
      query += ' AND rental_cost <= ?';
      params.push(parseFloat(max_price));
    }

    if (property_type) {
      query += ' AND property_type = ?';
      params.push(property_type);
    }

    query += ' ORDER BY created_at DESC';

    const connection = await pool.getConnection();
    const [ads] = await connection.execute(query, params);
    connection.release();

    res.json({
      success: true,
      count: ads.length,
      ads
    });
  } catch (error) {
    console.error('Random ads fetch error:', error);
    res.status(500).json({ error: 'Failed to fetch ads' });
  }
});

// ============ API ROUTES - UTILITIES ============
app.get('/api/zones', (req, res) => {
  const zones = [
    'Cable Point',
    'Dennis Osadebay Zone',
    'Ibusa',
    'Ezennei',
    'Issele-Asagba',
    'Obiaruku',
    'Issele-Uku',
    'Ugbolu',
    'Okpanam',
    'Amachai',
    'Bonsaac'
  ];

  res.json({ success: true, zones });
});

app.get('/api/property-types', (req, res) => {
  const types = [
    'Residential Flat',
    'Self-Contained',
    'Duplex',
    'Commercial Shop',
    'Office Space',
    'Warehouse'
  ];

  res.json({ success: true, types });
});

// ============ ERROR HANDLING ============
app.use((err, req, res, next) => {
  console.error('Unhandled error:', err);
  if (err instanceof multer.MulterError) {
    res.status(400).json({ error: 'File upload error: ' + err.message });
  } else {
    res.status(500).json({ error: 'Internal server error' });
  }
});

// ============ START SERVER ============
app.listen(PORT, () => {
  console.log(`
🏘️  RIVER Property Agency Server
🌍 http://${HOST}:${PORT}
📍 Serving Asaba, Delta State and environs
🔒 Zero Online Payments | Direct Landlord Contact | Mobile-First
💚 Built with Node.js, Express & MySQL

`);
});

module.exports = app;
