import { google } from 'googleapis';

function getAuthClient() {
  const clientEmail = process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL;
  const rawKey = process.env.GOOGLE_PRIVATE_KEY;

  if (!clientEmail || !rawKey) {
    throw new Error('GOOGLE_SERVICE_ACCOUNT_EMAIL ya GOOGLE_PRIVATE_KEY .env mein missing hai');
  }

  const privateKey = rawKey.replace(/^"|"$/g, '').replace(/\\n/g, '\n');

  return new google.auth.GoogleAuth({
    credentials: {
      client_email: clientEmail,
      private_key: privateKey,
    },
    scopes: ['https://www.googleapis.com/auth/spreadsheets'],
  });
}

export async function appendToGoogleSheet({ name, email, message }) {
  const spreadsheetId = process.env.GOOGLE_SHEET_ID;

  if (!spreadsheetId || spreadsheetId === 'your_google_sheet_id_from_url') {
    throw new Error('GOOGLE_SHEET_ID .env mein sahi set nahi hai');
  }

  const auth = getAuthClient();
  const sheets = google.sheets({ version: 'v4', auth });

  const row = [
    new Date().toISOString(),
    name,
    email,
    message,
  ];

  const response = await sheets.spreadsheets.values.append({
    spreadsheetId,
    range: 'Sheet1!A:D',
    valueInputOption: 'USER_ENTERED',
    requestBody: {
      values: [row],
    },
  });

  console.log('Google Sheet Row Added:', response.data.updates?.updatedRange);
  return response.data;
}