# SuvarnSetu

**Digital Interest & Loan Management System for jewellery businesses**

SuvarnSetu is a secure, multilingual web application built to manage jewellery pledge loans, monthly interest, customers, receipts, account data and backups across devices.

[![Live Demo](https://img.shields.io/badge/Live%20Demo-SuvarnSetu-10b981?style=for-the-badge&logo=netlify&logoColor=white)](https://suvarnsetu.netlify.app/)
[![Version](https://img.shields.io/badge/version-v14.1.1-0e7490?style=for-the-badge)](#)
[![Status](https://img.shields.io/badge/status-live-success?style=for-the-badge)](#)

## Features

- Secure email signup, login and OTP verification
- Jewellery pledge loan management
- Monthly interest calculation with business-specific rules
- Customer and receipt management
- Loan and payment receipts
- English, Hindi and Gujarati interface
- Supabase cloud database and authentication
- Row Level Security for user-owned data
- Automatic cloud backups
- Multi-device data sync
- Secure account deletion flow
- Responsive interface for desktop and mobile
- Netlify deployment with HTTPS
- Google Search Console indexing support

## Tech Stack

- HTML5
- CSS3
- JavaScript
- Supabase Auth
- Supabase PostgreSQL
- Supabase Realtime
- Netlify

## Project Structure

```text
SuvarnSetu/
├── css/
│   ├── final.css
│   ├── style.css
│   └── urban.css
├── js/
│   ├── auth.js
│   ├── calculator.js
│   ├── cloud.js
│   ├── dashboard.js
│   ├── loans.js
│   ├── receipt.js
│   ├── storage.js
│   ├── supabase-config.js
│   └── ...
├── dashboard.html
├── history.html
├── index.html
├── loans.html
├── login.html
├── profile.html
├── manifest.json
├── robots.txt
└── sitemap.xml
```



## Screenshots

### Dashboard
![SuvarnSetu Dashboard](assets/screenshots/dashboard.webp)

### Loan Workspace
![SuvarnSetu Loans](assets/screenshots/loans.webp)

### Interest Calculator
![SuvarnSetu Interest Calculator](assets/screenshots/calculator.webp)

### History & Records
![SuvarnSetu History](assets/screenshots/history.webp)

### Profile & Account Settings
![SuvarnSetu Profile](assets/screenshots/profile-safe.jpg)

> Demo values are used in the profile screenshot. Personal contact details are intentionally hidden for privacy.


## Live Application

**https://suvarnsetu.netlify.app/**

The live version can be opened directly in a browser. New users can create an account and use the application from multiple devices.

## Security Notes

- The frontend contains only the Supabase publishable key, which is intended for client-side use.
- Database access is protected using Supabase Row Level Security policies.
- Privileged account deletion logic is handled server-side using a protected Supabase Edge Function.
- HTTPS is provided by Netlify.
- Authentication rate limits are configured in Supabase.

## Run Locally

Because this project is a static HTML/CSS/JavaScript application, no package installation is required.

1. Clone the repository.
2. Open the project folder.
3. Serve it using a local web server.
4. Open `login.html` in the browser through that local server.

Example with VS Code: use the **Live Server** extension.

## Main Modules

| Module | Purpose |
|---|---|
| Dashboard | Business overview and statistics |
| Loans | Create, manage and update pledge loans |
| Calculator | Calculate interest independently |
| History | View saved transaction/history records |
| Receipts | Generate loan and payment receipts |
| Profile | User/business profile and account settings |
| Cloud Sync | Store and restore user-owned application state |

## Languages

- English
- Hindi
- Gujarati

## Current Version

**v14.1.1**

This repository represents the current production-ready web deployment of SuvarnSetu.

## Author

**Sujal Panchal**  
BCA Final Year | Aspiring QA Engineer  
Manual Testing | SQL | API Testing | Web Projects

---

> Built as a practical real-world project combining software development, cloud integration and QA-focused testing.