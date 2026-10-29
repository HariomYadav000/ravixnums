# MakeCenter — Snapchat Plus Web Portal & Discord Verification Bot

A full-stack web application and Discord bot system featuring multi-channel operator routing (SFR, Bouygues Telecom, Orange, Belgium, Switzerland), Cloudflare Turnstile bot verification, and private staff claim workflows.

---

## 🛠️ Requirements
- **Node.js**: v18.0.0 or higher
- **npm**: v9.0.0 or higher
- **Discord Bot**: Created on the [Discord Developer Portal](https://discord.com/developers/applications) with `Message Content Intent` and `Server Members Intent` enabled.

---

## 🚀 Quick Setup

### 1. Configure Environment Variables
Copy `.env.example` to `.env`:
```bash
cp .env.example .env
```
Edit `.env` and fill in:
- `DISCORD_BOT_TOKEN`: Your secret bot token.
- `DISCORD_STAFF_CHANNEL_ID` / Operator channel IDs: Target Discord channels where claims are sent.
- `OWNER_PASSWORD`: Secret password for owner slash commands and API routes.
- `PORT`: Port number (default `14310`).

### 2. Install Dependencies
```bash
npm install
```

### 3. Build Frontend (React / Vite)
```bash
npm run build
```

### 4. Start the Application
To run both the web server and the Discord bot:
```bash
npm run server
```
Or use the launcher:
```bash
start.bat
```
The server will be accessible at `http://localhost:14310`.

---

## 📁 Project Architecture

- **`src/`**: Modern React 18 frontend built with Vite, Tailwind CSS, and Lucide icons.
  - `components/HomeView.jsx`: Main landing page matching snaplus.ca design, operator selection, and phone number validation.
  - `components/WaitingView.jsx`: Real-time waiting screen with spinning orbit loader, status rotation, and interactive OTP code verification.
  - `components/FaqView.jsx`: Accordion FAQ view.
  - `components/TrackView.jsx`: Live order tracking view.
- **`public/`**: Static assets (Halloween theme backgrounds, favicon, and badges).
- **`dist/`**: Compiled production assets ready to serve.
- **`server.js`**: Express backend server and Discord.js v14 bot.
  - Multi-channel operator routing: SFR (`#📱・sfr`), Bouygues (`#📱・bouygue-telecom`), Orange (`#📱・orange`), Belgium (`#📱・numbers-belgium`), Switzerland (`#📱・numbers-swiss`).
  - Privacy safeguards: Public channels only display operator and device with `⚡ Prendre le numéro`. Phone numbers and usernames are sent strictly inside private claim threads or DMs.
  - Anti-spam & DDoS protection: Rate-limiting, blacklist enforcement, and brute-force lockouts.
- **`data/`**: Persistent storage for submissions, blacklists, carrier cache, and supporter roles.
