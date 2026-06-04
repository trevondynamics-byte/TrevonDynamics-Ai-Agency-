const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const PORT = Number(process.env.PORT || 3000);
const PUBLIC_DIR = path.join(__dirname, 'public');
const DATA_DIR = path.join(__dirname, 'data');
const SUBMISSIONS_FILE = path.join(DATA_DIR, 'waitlist-submissions.jsonl');
const MAIL_TO = process.env.MAIL_TO || 'danielomenje@gmail.com';
const RESEND_API_KEY = process.env.RESEND_API_KEY;
const RESEND_FROM = process.env.RESEND_FROM || 'Memori Waitlist <onboarding@resend.dev>';

const contentTypes = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml; charset=utf-8',
  '.ico': 'image/x-icon',
};

function sendJson(res, statusCode, payload) {
  res.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
  });
  res.end(JSON.stringify(payload));
}

function parseRequestBody(req) {
  return new Promise((resolve, reject) => {
    let body = '';
    req.on('data', chunk => {
      body += chunk;
      if (body.length > 1_000_000) {
        reject(new Error('Request body is too large.'));
        req.destroy();
      }
    });
    req.on('end', () => {
      try {
        resolve(body ? JSON.parse(body) : {});
      } catch (error) {
        reject(new Error('Invalid JSON body.'));
      }
    });
    req.on('error', reject);
  });
}

function isValidEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

async function sendEmailNotification(submission) {
  if (!RESEND_API_KEY) {
    return { sent: false, reason: 'RESEND_API_KEY is not configured' };
  }

  const response = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${RESEND_API_KEY}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      from: RESEND_FROM,
      to: [MAIL_TO],
      subject: `New Memori waitlist signup: ${submission.email}`,
      html: `
        <h1>New Memori waitlist signup</h1>
        <p><strong>Email:</strong> ${submission.email}</p>
        <p><strong>Reason:</strong> ${submission.reason || 'Not provided'}</p>
        <p><strong>Source:</strong> ${submission.source || 'Landing page'}</p>
        <p><strong>Submitted:</strong> ${submission.createdAt}</p>
      `,
    }),
  });

  if (!response.ok) {
    const details = await response.text();
    throw new Error(`Resend email failed: ${response.status} ${details}`);
  }

  return { sent: true };
}

async function handleWaitlist(req, res) {
  try {
    const payload = await parseRequestBody(req);
    const email = String(payload.email || '').trim().toLowerCase();
    const reason = String(payload.reason || '').trim().slice(0, 500);
    const source = String(payload.source || 'Memori landing page').trim().slice(0, 120);

    if (!isValidEmail(email)) {
      sendJson(res, 400, { ok: false, message: 'Please enter a valid email address.' });
      return;
    }

    await fs.promises.mkdir(DATA_DIR, { recursive: true });

    const submission = {
      id: crypto.randomUUID(),
      email,
      reason,
      source,
      createdAt: new Date().toISOString(),
      userAgent: req.headers['user-agent'] || 'unknown',
      ip: req.headers['x-forwarded-for'] || req.socket.remoteAddress || 'unknown',
    };

    await fs.promises.appendFile(SUBMISSIONS_FILE, `${JSON.stringify(submission)}\n`, 'utf8');

    let emailResult = { sent: false };
    try {
      emailResult = await sendEmailNotification(submission);
    } catch (error) {
      console.error(error.message);
      emailResult = { sent: false, reason: 'Email notification failed, but the signup was saved.' };
    }

    sendJson(res, 201, {
      ok: true,
      message: 'You are on the Memori waitlist. We will be in touch soon.',
      emailNotification: emailResult.sent,
    });
  } catch (error) {
    sendJson(res, 500, { ok: false, message: error.message || 'Something went wrong.' });
  }
}

function serveStatic(req, res) {
  const url = new URL(req.url, `http://${req.headers.host}`);
  const requestedPath = url.pathname === '/' ? '/index.html' : url.pathname;
  const normalizedPath = path.normalize(requestedPath).replace(/^([.][.][\/\\])+/, '');
  const filePath = path.join(PUBLIC_DIR, normalizedPath);

  if (!filePath.startsWith(PUBLIC_DIR)) {
    res.writeHead(403);
    res.end('Forbidden');
    return;
  }

  fs.readFile(filePath, (error, content) => {
    if (error) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Not found');
      return;
    }

    const ext = path.extname(filePath);
    res.writeHead(200, {
      'Content-Type': contentTypes[ext] || 'application/octet-stream',
      'Cache-Control': ext === '.html' ? 'no-store' : 'public, max-age=3600',
    });
    res.end(content);
  });
}

const server = http.createServer((req, res) => {
  if (req.method === 'POST' && req.url === '/api/waitlist') {
    handleWaitlist(req, res);
    return;
  }

  if (req.method === 'GET' || req.method === 'HEAD') {
    serveStatic(req, res);
    return;
  }

  sendJson(res, 405, { ok: false, message: 'Method not allowed.' });
});

server.listen(PORT, () => {
  console.log(`Memori landing page running at http://localhost:${PORT}`);
  console.log(`Waitlist submissions are saved to ${SUBMISSIONS_FILE}`);
  if (!RESEND_API_KEY) {
    console.log(`Email forwarding to ${MAIL_TO} is disabled until RESEND_API_KEY is configured.`);
  }
});
