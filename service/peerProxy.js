const { WebSocket, WebSocketServer } = require('ws');

const authCookieName = 'token';
const allowedOrigins = new Set([
  'http://localhost:5173',
  'http://127.0.0.1:5173',
  'https://spendhorizon.bid',
  'https://startup.spendhorizon.bid',
]);
const clientIdPattern = /^[A-Za-z0-9._-]{1,100}$/;

function getAuthToken(request) {
  const cookies = request.headers.cookie;
  if (typeof cookies !== 'string') return null;

  const authCookie = cookies
    .split(';')
    .map((cookie) => cookie.trim())
    .find((cookie) => cookie.startsWith(`${authCookieName}=`));
  return authCookie ? authCookie.slice(authCookieName.length + 1) : null;
}

function rejectUpgrade(socket, statusCode, statusText) {
  if (socket.destroyed) return;
  socket.write(`HTTP/1.1 ${statusCode} ${statusText}\r\nConnection: close\r\n\r\n`);
  socket.destroy();
}

class PeerProxy {
  constructor(httpServer, authenticate) {
    this.authenticate = authenticate;
    this.webSocketServer = new WebSocketServer({ noServer: true, maxPayload: 1024 });

    this.webSocketServer.on('connection', (socket) => {
      socket.isAlive = true;
      socket.on('pong', () => {
        socket.isAlive = true;
      });
      socket.on('message', () => {
        socket.close(1008, 'Notifications are server-pushed');
      });
      socket.on('error', (error) => {
        console.error(`WebSocket client error: ${error.message}`);
      });
    });

    this.webSocketServer.on('error', (error) => {
      console.error(`WebSocket server error: ${error.message}`);
    });

    this.pingInterval = setInterval(() => {
      for (const socket of this.webSocketServer.clients) {
        if (!socket.isAlive) {
          socket.terminate();
          continue;
        }

        socket.isAlive = false;
        socket.ping();
      }
    }, 30000);
    this.pingInterval.unref();

    this.handleUpgrade = (request, socket, head) => {
      this.upgrade(request, socket, head).catch((error) => {
        console.error(`WebSocket upgrade failed: ${error.message}`);
        rejectUpgrade(socket, 500, 'Internal Server Error');
      });
    };
    httpServer.on('upgrade', this.handleUpgrade);
  }

  async upgrade(request, socket, head) {
    const requestUrl = new URL(request.url, 'http://localhost');
    if (requestUrl.pathname !== '/ws') {
      rejectUpgrade(socket, 404, 'Not Found');
      return;
    }

    if (!allowedOrigins.has(request.headers.origin)) {
      rejectUpgrade(socket, 403, 'Forbidden');
      return;
    }

    const clientId = requestUrl.searchParams.get('clientId');
    if (!clientIdPattern.test(clientId || '')) {
      rejectUpgrade(socket, 400, 'Bad Request');
      return;
    }

    const token = getAuthToken(request);
    const user = token ? await this.authenticate(token) : null;
    if (!user || typeof user.email !== 'string') {
      rejectUpgrade(socket, 401, 'Unauthorized');
      return;
    }

    this.webSocketServer.handleUpgrade(request, socket, head, (webSocket) => {
      webSocket.userEmail = user.email;
      webSocket.clientId = clientId;
      this.webSocketServer.emit('connection', webSocket, request);
    });
  }

  notifyUserDataUpdated(email, sourceClientId) {
    const message = JSON.stringify({
      type: 'userDataUpdated',
      changedAt: new Date().toISOString(),
    });

    for (const client of this.webSocketServer.clients) {
      if (
        client.readyState === WebSocket.OPEN
        && client.userEmail === email
        && client.clientId !== sourceClientId
      ) {
        client.send(message, (error) => {
          if (error) console.error(`Unable to send WebSocket update: ${error.message}`);
        });
      }
    }
  }

  disconnectUser(email) {
    for (const client of this.webSocketServer.clients) {
      if (client.userEmail === email) {
        client.close(4001, 'Session ended');
      }
    }
  }

  close() {
    clearInterval(this.pingInterval);
    for (const client of this.webSocketServer.clients) {
      client.terminate();
    }
    this.webSocketServer.close();
  }
}

module.exports = PeerProxy;
