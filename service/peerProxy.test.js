const assert = require('node:assert/strict');
const http = require('node:http');
const { after, test } = require('node:test');
const { WebSocket } = require('ws');
const PeerProxy = require('./peerProxy');

async function createPeerServer() {
  const server = http.createServer();
  const usersByToken = new Map([
    ['alice-token', { email: 'alice@example.com' }],
    ['bob-token', { email: 'bob@example.com' }],
  ]);
  const peerProxy = new PeerProxy(server, async (token) => usersByToken.get(token) ?? null);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));

  return {
    server,
    peerProxy,
    url: `ws://127.0.0.1:${server.address().port}/ws`,
  };
}

function openSocket(url, token, clientId, origin = 'http://localhost:5173') {
  const socket = new WebSocket(`${url}?clientId=${clientId}`, {
    headers: {
      Cookie: token ? `token=${token}` : '',
      Origin: origin,
    },
  });
  socket.on('error', () => {});
  return socket;
}

function waitForMessage(socket, timeoutMs = 1000) {
  return new Promise((resolve, reject) => {
    const timeout = setTimeout(() => reject(new Error('Timed out waiting for WebSocket message')), timeoutMs);
    socket.once('message', (message) => {
      clearTimeout(timeout);
      resolve(JSON.parse(message.toString()));
    });
  });
}

function expectNoMessage(socket, timeoutMs = 100) {
  return new Promise((resolve, reject) => {
    const onMessage = () => {
      clearTimeout(timeout);
      reject(new Error('Received an unexpected WebSocket message'));
    };
    const timeout = setTimeout(() => {
      socket.removeListener('message', onMessage);
      resolve();
    }, timeoutMs);
    socket.once('message', onMessage);
  });
}

function waitForRejection(url, token, clientId, origin, expectedStatus) {
  return new Promise((resolve, reject) => {
    const socket = openSocket(url, token, clientId, origin);
    const timeout = setTimeout(() => reject(new Error('Timed out waiting for WebSocket rejection')), 1000);
    socket.once('unexpected-response', (_request, response) => {
      clearTimeout(timeout);
      response.resume();
      assert.equal(response.statusCode, expectedStatus);
      resolve();
    });
  });
}

async function closeServer(server, peerProxy) {
  peerProxy.close();
  if (server.listening) {
    await new Promise((resolve) => server.close(resolve));
  }
}

test('rejects missing authentication and untrusted origins', async (context) => {
  const { server, peerProxy, url } = await createPeerServer();
  context.after(() => closeServer(server, peerProxy));

  await waitForRejection(url, null, 'client-a', 'http://localhost:5173', 401);
  await waitForRejection(url, 'alice-token', 'client-a', 'https://untrusted.example', 403);
});

test('accepts the production startup subdomain origin', async (context) => {
  const { server, peerProxy, url } = await createPeerServer();
  context.after(() => closeServer(server, peerProxy));

  const socket = openSocket(
    url,
    'alice-token',
    'client-a',
    'https://startup.spendhorizon.bid',
  );
  await new Promise((resolve, reject) => {
    socket.once('open', resolve);
    socket.once('error', reject);
  });
  socket.terminate();
});

test('sends updates only to other sessions for the authenticated user', async (context) => {
  const { server, peerProxy, url } = await createPeerServer();
  context.after(() => closeServer(server, peerProxy));

  const aliceSource = openSocket(url, 'alice-token', 'alice-tab');
  const alicePeer = openSocket(url, 'alice-token', 'alice-other-tab');
  const bobPeer = openSocket(url, 'bob-token', 'bob-tab');
  const sockets = [aliceSource, alicePeer, bobPeer];

  await Promise.all(sockets.map((socket) => new Promise((resolve, reject) => {
    socket.once('open', resolve);
    socket.once('error', reject);
  })));

  const updateReceived = waitForMessage(alicePeer);
  const sourceStayedQuiet = expectNoMessage(aliceSource);
  const otherUserStayedQuiet = expectNoMessage(bobPeer);
  peerProxy.notifyUserDataUpdated('alice@example.com', 'alice-tab');
  const update = await updateReceived;
  assert.equal(update.type, 'userDataUpdated');
  assert.ok(Number.isFinite(Date.parse(update.changedAt)));
  await Promise.all([sourceStayedQuiet, otherUserStayedQuiet]);

  for (const socket of sockets) socket.terminate();
});

test('disconnects the logged-out user without closing other users', async (context) => {
  const { server, peerProxy, url } = await createPeerServer();
  context.after(() => closeServer(server, peerProxy));

  const alice = openSocket(url, 'alice-token', 'alice-tab');
  const bob = openSocket(url, 'bob-token', 'bob-tab');
  await Promise.all([alice, bob].map((socket) => new Promise((resolve, reject) => {
    socket.once('open', resolve);
    socket.once('error', reject);
  })));

  const aliceClosed = new Promise((resolve) => alice.once('close', (code) => resolve(code)));
  peerProxy.disconnectUser('alice@example.com');
  assert.equal(await aliceClosed, 4001);
  assert.equal(bob.readyState, WebSocket.OPEN);

  alice.terminate();
  bob.terminate();
});
