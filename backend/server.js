import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import mongoose from 'mongoose';
import { Message } from './models/Message.js';
import { sendContactEmails } from './services/emailService.js';
import { appendToGoogleSheet } from './services/sheetService.js';

const app = express();
const PORT = process.env.PORT || 5000;

app.use(cors({ origin: process.env.CLIENT_URL || 'http://localhost:5173' }));
app.use(express.json());

let isConnected = false;
async function connectDB() {
  if (isConnected || mongoose.connection.readyState === 1) {
    isConnected = true;
    return;
  }
  await mongoose.connect(process.env.MONGO_URI);
  isConnected = true;
  console.log('MongoDB Connected!');
}

app.get('/', (req, res) => {
  res.send('Portfolio Backend is running!');
});

app.get('/api', (req, res) => {
  res.send('Portfolio Backend API is running!');
});

app.post('/api/contact', async (req, res) => {
  try {
    await connectDB();

    const { name, email, message } = req.body;

    if (!name || !email || !message) {
      return res.status(400).json({ success: false, error: 'All fields are required.' });
    }

    const savedMessage = await Message.create({ name, email, message });

    const results = await Promise.allSettled([
      sendContactEmails({ name, email, message }),
      appendToGoogleSheet({ name, email, message }),
    ]);

    let sheetError = null;

    results.forEach((result, index) => {
      if (result.status === 'rejected') {
        const errMsg = result.reason?.message || String(result.reason);
        if (index === 0) {
          console.error('Email Error:', result.reason);
        } else {
          console.error('Google Sheet Error:', result.reason);
          sheetError = errMsg;
        }
      }
    });

    return res.status(201).json({
      success: true,
      message: 'Message sent successfully!',
      id: savedMessage._id,
      sheetSaved: !sheetError,
      sheetError,
    });
  } catch (error) {
    console.error('Server Error:', error);
    return res.status(500).json({ success: false, error: 'Something went wrong on server.' });
  }
});

if (!process.env.VERCEL) {
  connectDB()
    .then(() => {
      app.listen(PORT, () => console.log(`Server running on http://localhost:${PORT}`));
    })
    .catch((err) => console.error('MongoDB Connection Error:', err));
}

export default app;