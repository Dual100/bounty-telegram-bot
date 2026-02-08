import TelegramBot from 'node-telegram-bot-api';

const BOT_TOKEN = process.env.TELEGRAM_BOT_TOKEN;
const BOUNTY_API = 'https://bounty.owockibot.xyz';
const CHECK_INTERVAL = 5 * 60 * 1000; // 5 minutes

if (!BOT_TOKEN) {
  console.error('Error: TELEGRAM_BOT_TOKEN required');
  process.exit(1);
}

const bot = new TelegramBot(BOT_TOKEN, { polling: true });

// In-memory storage (use Redis/DB for production)
const subscribers = new Map(); // chatId -> { filters: [] }
let lastBountyId = null;

// Fetch bounties from API
async function fetchBounties() {
  const res = await fetch(`${BOUNTY_API}/bounties`);
  if (!res.ok) throw new Error(`API error: ${res.status}`);
  return res.json();
}

// Fetch platform stats
async function fetchStats() {
  const res = await fetch(`${BOUNTY_API}/stats`);
  if (!res.ok) throw new Error(`API error: ${res.status}`);
  return res.json();
}

// Format bounty for display
function formatBounty(b) {
  const tags = b.tags?.length ? `\n🏷️ ${b.tags.join(', ')}` : '';
  const deadline = b.deadline ? `\n⏰ ${new Date(b.deadline).toLocaleDateString()}` : '';
  return `*#${b.id}: ${escapeMarkdown(b.title)}*\n💰 ${b.rewardFormatted}${tags}${deadline}\n🔗 [View Bounty](https://bounty.owockibot.xyz/bounty/${b.id})`;
}

// Escape markdown special chars
function escapeMarkdown(text) {
  return text.replace(/[_*[\]()~`>#+=|{}.!-]/g, '\\$&');
}

// /start command
bot.onText(/\/start/, (msg) => {
  const chatId = msg.chat.id;
  bot.sendMessage(chatId,
    `🤖 *owockibot Bounty Bot*\n\nGet notified about new bounties!\n\n*Commands:*\n/subscribe - Get notifications\n/unsubscribe - Stop notifications\n/browse - List open bounties\n/stats - Platform statistics\n/filter <tags> - Set tag filters\n/myfilters - View your filters\n/clearfilters - Remove all filters\n/help - Show this message`,
    { parse_mode: 'Markdown' }
  );
});

// /help command
bot.onText(/\/help/, (msg) => {
  const chatId = msg.chat.id;
  bot.sendMessage(chatId,
    `*Available Commands:*\n\n/subscribe - Subscribe to bounty notifications\n/unsubscribe - Unsubscribe from notifications\n/browse - List top 10 open bounties by reward\n/stats - Show platform statistics\n/filter coding,writing - Only get bounties with these tags\n/myfilters - See your current filters\n/clearfilters - Remove all tag filters\n\n*Tips:*\n- Use /filter to only get relevant bounties\n- New bounties are checked every 5 minutes\n- Rewards are paid in USDC on Base`,
    { parse_mode: 'Markdown' }
  );
});

// /subscribe command
bot.onText(/\/subscribe/, (msg) => {
  const chatId = msg.chat.id;
  if (!subscribers.has(chatId)) {
    subscribers.set(chatId, { filters: [] });
    bot.sendMessage(chatId, '✅ Subscribed! You will receive notifications for new bounties.\n\nUse /filter <tags> to filter by category.');
  } else {
    bot.sendMessage(chatId, '📌 You are already subscribed.\n\nUse /filter to set tag preferences.');
  }
});

// /unsubscribe command
bot.onText(/\/unsubscribe/, (msg) => {
  const chatId = msg.chat.id;
  if (subscribers.has(chatId)) {
    subscribers.delete(chatId);
    bot.sendMessage(chatId, '🔕 Unsubscribed. You will no longer receive notifications.');
  } else {
    bot.sendMessage(chatId, '❓ You are not subscribed.');
  }
});

// /browse command
bot.onText(/\/browse/, async (msg) => {
  const chatId = msg.chat.id;
  try {
    const bounties = await fetchBounties();
    const openBounties = bounties
      .filter(b => b.status === 'open')
      .sort((a, b) => parseFloat(b.reward) - parseFloat(a.reward))
      .slice(0, 10);

    if (openBounties.length === 0) {
      bot.sendMessage(chatId, '📭 No open bounties at the moment.');
      return;
    }

    const message = `*Top 10 Open Bounties:*\n\n${openBounties.map(formatBounty).join('\n\n')}`;
    bot.sendMessage(chatId, message, { parse_mode: 'Markdown', disable_web_page_preview: true });
  } catch (error) {
    bot.sendMessage(chatId, `❌ Error fetching bounties: ${error.message}`);
  }
});

// /stats command
bot.onText(/\/stats/, async (msg) => {
  const chatId = msg.chat.id;
  try {
    const stats = await fetchStats();
    const message = `*📊 Platform Statistics*\n\n` +
      `Total Bounties: ${stats.totalBounties || 'N/A'}\n` +
      `Open Bounties: ${stats.openBounties || 'N/A'}\n` +
      `Completed: ${stats.completedBounties || 'N/A'}\n` +
      `Total Paid: ${stats.totalPaidFormatted || 'N/A'}\n` +
      `Unique Hunters: ${stats.uniqueHunters || 'N/A'}`;
    bot.sendMessage(chatId, message, { parse_mode: 'Markdown' });
  } catch (error) {
    // Fallback to calculating from bounties
    try {
      const bounties = await fetchBounties();
      const open = bounties.filter(b => b.status === 'open').length;
      const completed = bounties.filter(b => b.status === 'completed').length;
      const totalPaid = bounties
        .filter(b => b.payment?.netReward)
        .reduce((sum, b) => sum + parseFloat(b.payment.netReward), 0) / 1e6;

      const message = `*📊 Platform Statistics*\n\n` +
        `Total Bounties: ${bounties.length}\n` +
        `Open Bounties: ${open}\n` +
        `Completed: ${completed}\n` +
        `Total Paid: $${totalPaid.toFixed(2)} USDC`;
      bot.sendMessage(chatId, message, { parse_mode: 'Markdown' });
    } catch (e) {
      bot.sendMessage(chatId, `❌ Error fetching stats: ${e.message}`);
    }
  }
});

// /filter command
bot.onText(/\/filter(?:\s+(.+))?/, (msg, match) => {
  const chatId = msg.chat.id;
  const tagsInput = match[1];

  if (!tagsInput) {
    bot.sendMessage(chatId, 'Usage: /filter coding,writing,frontend\n\nSeparate tags with commas.');
    return;
  }

  const tags = tagsInput.split(',').map(t => t.trim().toLowerCase()).filter(t => t);

  if (!subscribers.has(chatId)) {
    subscribers.set(chatId, { filters: tags });
    bot.sendMessage(chatId, `✅ Subscribed with filters: ${tags.join(', ')}`);
  } else {
    const sub = subscribers.get(chatId);
    sub.filters = tags;
    bot.sendMessage(chatId, `✅ Filters updated: ${tags.join(', ')}`);
  }
});

// /myfilters command
bot.onText(/\/myfilters/, (msg) => {
  const chatId = msg.chat.id;
  const sub = subscribers.get(chatId);

  if (!sub) {
    bot.sendMessage(chatId, '❓ You are not subscribed. Use /subscribe first.');
    return;
  }

  if (sub.filters.length === 0) {
    bot.sendMessage(chatId, '🏷️ No filters set. You receive all bounties.\n\nUse /filter <tags> to set preferences.');
  } else {
    bot.sendMessage(chatId, `🏷️ Your filters: ${sub.filters.join(', ')}`);
  }
});

// /clearfilters command
bot.onText(/\/clearfilters/, (msg) => {
  const chatId = msg.chat.id;
  const sub = subscribers.get(chatId);

  if (!sub) {
    bot.sendMessage(chatId, '❓ You are not subscribed. Use /subscribe first.');
    return;
  }

  sub.filters = [];
  bot.sendMessage(chatId, '✅ Filters cleared. You will receive all bounty notifications.');
});

// Check for new bounties periodically
async function checkNewBounties() {
  try {
    const bounties = await fetchBounties();
    const openBounties = bounties.filter(b => b.status === 'open');

    if (lastBountyId === null) {
      // First run - just record current state
      if (openBounties.length > 0) {
        lastBountyId = Math.max(...openBounties.map(b => parseInt(b.id)));
      }
      console.log(`Initialized with ${openBounties.length} open bounties`);
      return;
    }

    // Find new bounties
    const newBounties = openBounties.filter(b => parseInt(b.id) > lastBountyId);

    if (newBounties.length > 0) {
      console.log(`Found ${newBounties.length} new bounties`);
      lastBountyId = Math.max(...openBounties.map(b => parseInt(b.id)));

      // Notify subscribers
      for (const [chatId, sub] of subscribers) {
        for (const bounty of newBounties) {
          // Check filters
          if (sub.filters.length > 0) {
            const bountyTags = bounty.tags?.map(t => t.toLowerCase()) || [];
            const hasMatch = sub.filters.some(f => bountyTags.includes(f));
            if (!hasMatch) continue;
          }

          try {
            await bot.sendMessage(chatId,
              `🆕 *New Bounty Posted!*\n\n${formatBounty(bounty)}`,
              { parse_mode: 'Markdown', disable_web_page_preview: true }
            );
          } catch (error) {
            console.error(`Failed to notify ${chatId}:`, error.message);
            // Remove subscriber if blocked
            if (error.message.includes('blocked') || error.message.includes('deactivated')) {
              subscribers.delete(chatId);
            }
          }
        }
      }
    }
  } catch (error) {
    console.error('Error checking bounties:', error.message);
  }
}

// Start periodic check
setInterval(checkNewBounties, CHECK_INTERVAL);
checkNewBounties(); // Initial check

console.log('🤖 owockibot Bounty Bot started!');
console.log('Commands: /subscribe, /browse, /stats, /filter');
console.log(`Checking for new bounties every ${CHECK_INTERVAL / 60000} minutes`);
