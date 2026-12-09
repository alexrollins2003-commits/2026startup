const clientId = globalThis.crypto?.randomUUID?.()
  ?? `${Date.now()}-${Math.random().toString(36).slice(2)}`;
const subscribers = new Set();
let socket = null;
let shouldConnect = false;
let reconnectDelay = 1000;
let reconnectTimer = null;

export const USER_DATA_UPDATED_EVENT = 'spendHorizon:userDataUpdated';

function publish(event) {
  for (const subscriber of subscribers) {
    subscriber(event);
  }
}

function scheduleReconnect() {
  if (!shouldConnect || reconnectTimer) return;

  const delay = reconnectDelay;
  reconnectDelay = Math.min(reconnectDelay * 2, 30000);
  reconnectTimer = setTimeout(() => {
    reconnectTimer = null;
    openSocket();
  }, delay);
}

function openSocket() {
  if (!shouldConnect || (socket && (
    socket.readyState === WebSocket.OPEN
    || socket.readyState === WebSocket.CONNECTING
  ))) {
    return;
  }

  const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
  const currentSocket = new WebSocket(
    `${protocol}//${window.location.host}/ws?clientId=${encodeURIComponent(clientId)}`,
  );
  socket = currentSocket;
  publish({ type: 'connection', status: 'connecting' });

  currentSocket.addEventListener('open', () => {
    if (socket !== currentSocket) return;
    reconnectDelay = 1000;
    publish({ type: 'connection', status: 'connected' });
  });

  currentSocket.addEventListener('message', (message) => {
    if (socket !== currentSocket) return;

    let event;
    try {
      event = JSON.parse(message.data);
    } catch (error) {
      console.error(`Unable to parse live update: ${error.message}`);
      return;
    }

    if (event?.type === 'userDataUpdated' && typeof event.changedAt === 'string') {
      publish(event);
    } else {
      console.error('Received an invalid live update');
    }
  });

  currentSocket.addEventListener('close', (event) => {
    if (socket !== currentSocket) return;
    socket = null;
    publish({ type: 'connection', status: 'disconnected' });

    if (event.code === 4001) {
      shouldConnect = false;
      publish({ type: 'sessionEnded' });
      return;
    }
    scheduleReconnect();
  });

  currentSocket.addEventListener('error', () => {
    if (socket === currentSocket) {
      publish({ type: 'connection', status: 'reconnecting' });
    }
  });
}

export function getLiveUpdateClientId() {
  return clientId;
}

export function subscribeLiveUpdates(subscriber) {
  subscribers.add(subscriber);
  return () => subscribers.delete(subscriber);
}

export function connectLiveUpdates() {
  shouldConnect = true;
  openSocket();

  return () => {
    shouldConnect = false;
    clearTimeout(reconnectTimer);
    reconnectTimer = null;
    const activeSocket = socket;
    socket = null;
    activeSocket?.close(1000, 'Signed out');
  };
}
