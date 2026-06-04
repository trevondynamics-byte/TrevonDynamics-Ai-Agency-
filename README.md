# Memori Waitlist Landing Page

Memori is a visual SaaS waitlist page for an AI assistant that helps people remember birthdays, anniversaries, and important moments before it is too late.

## Run locally

```bash
npm start
```

Then open `http://localhost:3000`.

## Waitlist backend

The landing page posts signups to `POST /api/waitlist`. Every valid signup is saved locally as a JSON Lines record at:

```text
data/waitlist-submissions.jsonl
```

Each record includes an ID, email, optional reason, source, timestamp, user agent, and IP address.

## Email notifications

By default, submissions are collected locally. To email every signup to `danielomenje@gmail.com`, configure Resend before starting the server:

```bash
export RESEND_API_KEY="your_resend_api_key"
export MAIL_TO="danielomenje@gmail.com"
export RESEND_FROM="Memori Waitlist <your-verified-sender@example.com>"
npm start
```

`MAIL_TO` already defaults to `danielomenje@gmail.com`, so you only need to override it if you want notifications sent somewhere else.

## Checks

```bash
npm test
```
