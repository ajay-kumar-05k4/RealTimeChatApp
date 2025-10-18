// server.js
const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const bodyParser = require('body-parser');
const { Pool } = require('pg');
const bcrypt = require('bcrypt');

const app = express();
const server = http.createServer(app);
const io = new Server(server);

// PostgreSQL connection
const pool = new Pool({
  user: 'postgres',
  host: 'localhost',
  database: 'user',
  password: 'ajay123', // Change this to your actual password
  port: 5432,
});

// Middleware
app.use(express.static('public'));
app.use(bodyParser.json());

// Register route
app.post('/register', async (req, res) => {
  const { username, password } = req.body;
  try {
    const hashedPassword = await bcrypt.hash(password, 10);
    await pool.query('INSERT INTO users (username, password_hash) VALUES ($1, $2)', [username, hashedPassword]);
    res.json({ success: true });
  } catch (err) {
    if (err.code === '23505') { // Unique violation
      res.json({ success: false, message: 'Username already exists' });
    } else {
      res.json({ success: false, message: 'Registration failed' });
    }
  }
});

// Login route
app.post('/login', async (req, res) => {
  const { username, password } = req.body;
  try {
    const result = await pool.query('SELECT password_hash FROM users WHERE username = $1', [username]);
    if (result.rows.length > 0) {
      const isValid = await bcrypt.compare(password, result.rows[0].password_hash);
      if (isValid) {
        res.json({ success: true });
      } else {
        res.json({ success: false, message: 'Invalid credentials' });
      }
    } else {
      res.json({ success: false, message: 'Invalid credentials' });
    }
  } catch (err) {
    res.json({ success: false, message: 'Login failed' });
  }
});

//  Default Namespace
io.on('connection', (socket) => {
  console.log('User connected to default namespace');

  socket.on('disconnect', () => {
    console.log('User disconnected');
  });
});

//  Chat Namespace
const chatNamespace = io.of('/chat');
chatNamespace.on('connection', (socket) => {
  console.log('User connected to /chat namespace');

  // Join room
  socket.on('joinRoom', ({ roomName, username }) => {
    socket.join(roomName);
    socket.username = username; // Store username in socket
    console.log(`User ${username} joined room: ${roomName}`);
    socket.emit('message', `Welcome to ${roomName} room!`);
  });

  // Send message to room
  socket.on('sendRoomMessage', ({ room, message }) => {
    const username = socket.username || 'Anonymous';
    chatNamespace.to(room).emit('message', { username, message });
  });

  socket.on('disconnect', () => {
    console.log('User disconnected from /chat namespace');
  });
});

//  News Namespace (optional)
const newsNamespace = io.of('/news');
newsNamespace.on('connection', (socket) => {
  console.log('User connected to /news namespace');
  socket.emit('news', 'Breaking: New features added!');
});

server.listen(3000, () => console.log('Server running on http://localhost:3000'));
