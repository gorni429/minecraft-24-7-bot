
const mineflayer = require('mineflayer');
const { pathfinder } = require('mineflayer-pathfinder');
const http = require('http');
const net = require('net');

const socket = new net.Socket();

socket.setTimeout(5000);

socket.connect(63401, '216.75.75.48', () => {
  console.log('TCP CONNECTION SUCCESS!');
  socket.destroy();
});

socket.on('error', err => {
  console.log('TCP CONNECTION ERROR:', err.message);
});

socket.on('timeout', () => {
  console.log('TCP CONNECTION TIMEOUT');
  socket.destroy();
});
// === RENDER HTTP SERVER ===
const PORT = process.env.PORT || 3000;

const server = http.createServer((req, res) => {
  res.writeHead(200, {
    'Content-Type': 'text/plain'
  });
  res.end('Minecraft bot is running!');
});

server.listen(PORT, '0.0.0.0', () => {
  console.log(`HTTP server listening on port ${PORT}`);
});

// === CONFIGURATION ===
const config = {
  host: '216.75.75.48',
  port: 63401,
  username: 'pyrteksmp',
  version: '1.21.3',

  autoNightSkip: false,
  antiAfk: true,
  antiAfkInterval: 60 * 1000
};

let bot;
let reconnectTimer;
let reconnectAttempts = 0;

function createBot() {
  console.log('Connecting to Minecraft server...');

  let afkInterval = null;
  let jumpTimeout = null;
  let reconnectScheduled = false;

  bot = mineflayer.createBot({
    host: config.host,
    port: config.port,
    username: config.username,
    version: config.version,
    auth: 'offline'
  });

  bot.loadPlugin(pathfinder);

  // === ANTI-AFK ===
  function startAntiAfk() {
    if (!config.antiAfk || afkInterval) return;

    console.log('Anti-AFK enabled.');

    afkInterval = setInterval(() => {
      if (!bot || !bot.entity) return;

      bot.setControlState('jump', true);

      if (jumpTimeout) {
        clearTimeout(jumpTimeout);
      }

      jumpTimeout = setTimeout(() => {
        if (bot && bot.entity) {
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

  // === STOP ANTI-AFK ===
  function stopAntiAfk() {
    if (afkInterval) {
      clearInterval(afkInterval);
      afkInterval = null;
    }

    if (jumpTimeout) {
      clearTimeout(jumpTimeout);
      jumpTimeout = null;
    }

    if (bot && bot.entity) {
      bot.setControlState('jump', false);
    }
  }

  // === SPAWN ===
  bot.on('spawn', () => {
    console.log('Bot spawned in the world!');

    reconnectAttempts = 0;

    setTimeout(() => {
      if (bot && bot.entity) {
        bot.chat('xpcraft programmed me');
      }
    }, 2000);

    startAntiAfk();
  });

  // === AUTO RESPAWN ===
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

  // === LOGIN ===
  bot.on('login', () => {
    console.log('Bot logged in!');
  });

  // === KICK ===
  bot.on('kicked', reason => {
    console.log('Bot kicked:', reason);
  });

  // === ERROR ===
  bot.on('error', err => {
    console.log('Bot error:', err.message);
  });

  // === DISCONNECT ===
  bot.on('end', () => {
    console.log('Bot disconnected.');

    stopAntiAfk();

    if (!reconnectScheduled) {
      reconnectScheduled = true;
      reconnectAttempts++;

      console.log('Reconnecting in 5 seconds...');

      reconnectTimer = setTimeout(() => {
        createBot();
      }, 5000);
    }
  });
}

// === START BOT ===
createBot();

// === CLEAN SHUTDOWN ===
process.on('SIGTERM', () => {
  console.log('Shutting down...');

  clearTimeout(reconnectTimer);

  if (bot) {
    bot.quit();
  }

  server.close(() => {
    process.exit(0);
  });

  setTimeout(() => process.exit(0), 5000);
});
