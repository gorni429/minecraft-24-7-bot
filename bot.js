
const mineflayer = require('mineflayer');
const { pathfinder } = require('mineflayer-pathfinder');
const autoAuth = require('mineflayer-auto-auth');

// === CONFIGURATION ===
const config = {
  host: 'pyrteksmp.play.hosting',
  port: 25930,
  username: 'pyrteksmp',
  version: '1.21.3',

  autoNightSkip: false,
  antiAfk: true,
  antiAfkInterval: 60 * 1000,

  password: process.env.MC_PASSWORD
};

let reconnectTimer;
let bot;

function createBot() {
  if (!config.password) {
    console.error('ERROR: MC_PASSWORD environment variable is missing!');
    process.exit(1);
  }

  console.log('Connecting to Minecraft server...');

  bot = mineflayer.createBot({
    host: config.host,
    port: config.port,
    username: config.username,
    version: config.version,
    auth: 'offline'
  });

  bot.loadPlugin(pathfinder);

  // Auto authentication
  bot.loadPlugin(autoAuth, {
    password: config.password,
    logging: false
  });

  let afkInterval;
  let jumpTimeout;
  let reconnectScheduled = false;

  // === SPAWN ===
  bot.on('spawn', () => {
    console.log('Bot spawned in the world!');

    setTimeout(() => {
      if (bot.player) {
        bot.chat('xpcraft programmed me');
      }
    }, 2000);

    // Anti-AFK
    if (config.antiAfk) {
      if (afkInterval) clearInterval(afkInterval);

      afkInterval = setInterval(() => {
        if (!bot.entity) return;

        bot.setControlState('jump', true);

        if (jumpTimeout) clearTimeout(jumpTimeout);

        jumpTimeout = setTimeout(() => {
          if (bot.entity) {
            bot.setControlState('jump', false);
          }
        }, 500);

        bot.look(Math.random() * Math.PI * 2, 0, true)
          .catch(err => console.log('Look error:', err.message));

      }, config.antiAfkInterval);
    }
  });

  // === ANTI-AFK CLEANUP ===
  function stopAntiAfk() {
    if (afkInterval) clearInterval(afkInterval);
    if (jumpTimeout) clearTimeout(jumpTimeout);
  }

  // === AUTO-RESPAWN ===
  bot.on('death', () => {
    console.log('Bot died. Waiting to respawn...');

    setTimeout(() => {
      if (bot && bot.entity) {
        bot.respawn();
      }
    }, 1000);
  });

  // === NIGHT SKIPPING ===
  bot.on('time', () => {
    if (config.autoNightSkip && bot.time?.isNight) {
      bot.chat('/time set day');
    }
  });

  // === CHAT COMMANDS ===
  bot.on('chat', (username, message) => {
    if (username === bot.username) return;

    if (message === ';pos' && bot.entity) {
      const pos = bot.entity.position;

      bot.chat(
        `I am at ${pos.x.toFixed(1)}, ${pos.y.toFixed(1)}, ${pos.z.toFixed(1)}`
      );
    }

    if (message === ';start') {
      config.antiAfk = true;
      bot.chat('Anti-AFK enabled.');

      if (bot.entity && !afkInterval) {
        afkInterval = setInterval(() => {
          if (!bot.entity) return;
          bot.setControlState('jump', true);

          setTimeout(() => {
            if (bot.entity) bot.setControlState('jump', false);
          }, 500);
        }, config.antiAfkInterval);
      }
    }

    if (message === ';stop') {
      config.antiAfk = false;
      stopAntiAfk();
      bot.chat('Anti-AFK disabled.');
    }
  });

  // === LOGGING ===
  bot.on('login', () => {
    console.log('Bot logged in!');
  });

  bot.on('kicked', reason => {
    console.log('Bot kicked:', reason);
  });

  bot.on('error', err => {
    console.log('Bot error:', err.message);
  });

  // === DISCONNECT & RECONNECT ===
  bot.on('end', () => {
    console.log('Bot disconnected.');

    stopAntiAfk();

    if (!reconnectScheduled) {
      reconnectScheduled = true;

      console.log('Reconnecting in 5 seconds...');

      reconnectTimer = setTimeout(() => {
        createBot();
      }, 5000);
    }
  });
}

createBot();
