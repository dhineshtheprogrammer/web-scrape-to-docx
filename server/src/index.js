const express = require('express');
const cors = require('cors');
const http = require('http');
const { Server } = require('socket.io');

const browserManager = require('./browserManager');
const pickerController = require('./picker/pickerController');
const sessionRoutes = require('./routes/session');
const pickerRoutes = require('./routes/picker');
const extractRoutes = require('./routes/extract');
const exportRoutes = require('./routes/export');

const PORT = process.env.PORT || 4000;
const CLIENT_ORIGIN = process.env.CLIENT_ORIGIN || ['http://localhost:5173', 'http://localhost:5174'];

const app = express();
app.use(cors({ origin: CLIENT_ORIGIN }));
app.use(express.json({ limit: '50mb' }));

const server = http.createServer(app);
const io = new Server(server, {
  cors: { origin: CLIENT_ORIGIN },
});

app.set('io', io);
pickerController.init(io);

app.use('/api/session', sessionRoutes);
app.use('/api/picker', pickerRoutes);
app.use('/api/extract', extractRoutes);
app.use('/api/export', exportRoutes);

browserManager.setOnClosed(() => {
  io.emit('browser:closed');
});

io.on('connection', (socket) => {
  console.log('Client connected:', socket.id);
});

server.listen(PORT, () => {
  console.log(`Server listening on http://localhost:${PORT}`);
});
