
const mineflayer = require('mineflayer');
const { pathfinder } = require('mineflayer-pathfinder');

// === CONFIGURATION ===
const config = {
  host: 'pyrteksmp.play.hosting',
  port: 25930,
  username: 'pyrteksmp',
  version: '1.21.3',

  autoNightSkip: false,
  antiAfk: true,
  antiAfkInterval: 60 * 1000
};

let reconnectTimer;
let bot;

function createBot() {
  console.log('Connecting to Minecraft server...');

  bot = mineflayer.createBot({
    host: config.host,
    port: config.port,
    username: config.username,
    version: config.version,
    auth: 'offline'
  });

  bot.loadPlugin(pathfinder);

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

    startAntiAfk();
  });

  // === ANTI-AFK ===
  function startAntiAfk() {
    if (!config.antiAfk || afkInterval) return;

    afkInterval = setInterval(() => {
      if (!bot.entity) return;

      bot.setControlState('jump', true);

      if (jumpTimeout) clearTimeout(jumpTimeout);

      jumpTimeout = setTimeout(() => {
        if (bot.entity) {
          bot.setControlState('jump', false);
        }
      }, 500);

      bot.look(
        Math.random() * Math.PI * 2,
        0,
        true
      ).catch(err => {
        console.log('Look error:', err.message);
      });

    }, config.antiAfkInterval);
  }

  function stopAntiAfk() {
    if (afkInterval) {
      clearInterval(afkInterval);
      afkInterval = null;
    }

    if (jumpTimeout) {
      clearTimeout(jumpTimeout);
      jumpTimeout = null;
    }

    if (bot.entity) {
      bot.setControlState('jump', false);
    }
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
      startAntiAfk();
      bot.chat('Anti-AFK enabled.');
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
