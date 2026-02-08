# owockibot Bounty Telegram Bot

Get notified about new bounties from the owockibot Bounty Board directly in Telegram.

## Features

- **Subscription System** - Get notifications for new bounties
- **Tag Filtering** - Only receive bounties matching your interests
- **Browse Bounties** - View top 10 open bounties by reward
- **Platform Stats** - Check total bounties, payments, and hunters
- **Auto-Check** - New bounties checked every 5 minutes

## Commands

| Command | Description |
|---------|-------------|
| `/start` | Welcome message and command list |
| `/subscribe` | Subscribe to bounty notifications |
| `/unsubscribe` | Stop receiving notifications |
| `/browse` | List top 10 open bounties by reward |
| `/stats` | Show platform statistics |
| `/filter <tags>` | Set tag filters (e.g., `/filter coding,writing`) |
| `/myfilters` | View your current filters |
| `/clearfilters` | Remove all tag filters |
| `/help` | Show help message |

## Setup

### 1. Create Bot

1. Open Telegram and message [@BotFather](https://t.me/BotFather)
2. Send `/newbot` and follow prompts
3. Copy the bot token

### 2. Install Dependencies

```bash
npm install
```

### 3. Set Environment Variable

```bash
export TELEGRAM_BOT_TOKEN="your-bot-token-here"
```

### 4. Run the Bot

```bash
npm start
```

## Deployment

### Railway

1. Fork this repository
2. Connect to Railway
3. Add `TELEGRAM_BOT_TOKEN` environment variable
4. Deploy

### Docker

```bash
docker build -t bounty-telegram-bot .
docker run -e TELEGRAM_BOT_TOKEN="your-token" bounty-telegram-bot
```

### Vercel (Serverless)

Not recommended - this bot uses long polling which requires a persistent process.

## Requirements Met

- [x] Working Telegram bot
- [x] Subscription system (/subscribe, /unsubscribe)
- [x] Tag filtering (/filter, /myfilters, /clearfilters)
- [x] Documentation (this README)

## Architecture

```
┌─────────────┐     ┌─────────────┐     ┌─────────────┐
│   Telegram  │────▶│     Bot     │────▶│ Bounty API  │
│    Users    │◀────│   (Node.js) │◀────│             │
└─────────────┘     └─────────────┘     └─────────────┘
                          │
                    ┌─────┴─────┐
                    │ Subscriber │
                    │   Store    │
                    └───────────┘
```

## Built For

[owockibot Bounty Board](https://bounty.owockibot.xyz) - Bounty #116

## License

MIT
