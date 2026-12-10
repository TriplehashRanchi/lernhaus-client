import { useEffect, useRef } from "react";
import { AppState } from "react-native";
import { api } from "@/lib/api";

// Live chat signals, the same ones the website listens to: Supabase Realtime broadcasts a "ping" on a topic
// ("chat-dm-<id>", "chat-channel-<id>", or the student's own "chat-user-<id>") whenever something changes there. A ping
// carries nothing; the screen then asks our API for what is new. One WebSocket is shared by every screen, speaking
// Realtime's small Phoenix protocol directly. When the connection drops it reconnects; screens also check by themselves
// now and then, so a lost signal only means a short delay.

let config = null; // { url, key, userTopic } from the API
let configLoading = null;
let socket = null;
let ref = 0;
let heartbeat = null;
let retry = null;
let retryDelay = 1000;
const topics = new Map(); // topic -> Set of listeners

async function loadConfig() {
  if (config) return config;
  configLoading ??= api.liveConfig().then((res) => {
    configLoading = null;
    if (res.ok && res.data.url && res.data.key) config = res.data;
    return config;
  });
  return configLoading;
}

const send = (message) => socket?.readyState === 1 && socket.send(JSON.stringify(message));
const join = (topic) =>
  send({ topic: `realtime:${topic}`, event: "phx_join", payload: { config: { broadcast: { self: false }, presence: { key: "" }, private: false } }, ref: String(++ref), join_ref: String(ref) });
const leave = (topic) => send({ topic: `realtime:${topic}`, event: "phx_leave", payload: {}, ref: String(++ref) });

async function connect() {
  if (socket || topics.size === 0) return;
  const c = await loadConfig();
  if (!c || socket || topics.size === 0) return;
  const address = `${c.url.replace(/^http/, "ws")}/realtime/v1/websocket?apikey=${encodeURIComponent(c.key)}&vsn=1.0.0`;
  const ws = new WebSocket(address);
  socket = ws;
  ws.onopen = () => {
    retryDelay = 1000;
    for (const topic of topics.keys()) join(topic);
    heartbeat = setInterval(() => send({ topic: "phoenix", event: "heartbeat", payload: {}, ref: String(++ref) }), 25000);
  };
  ws.onmessage = (e) => {
    let m;
    try {
      m = JSON.parse(e.data);
    } catch {
      return;
    }
    if (m.event !== "broadcast" || m.payload?.event !== "ping") return;
    const topic = String(m.topic ?? "").replace(/^realtime:/, "");
    for (const listener of topics.get(topic) ?? []) listener();
  };
  ws.onclose = () => {
    if (socket !== ws) return;
    socket = null;
    clearInterval(heartbeat);
    if (topics.size === 0) return;
    clearTimeout(retry);
    retry = setTimeout(connect, retryDelay);
    retryDelay = Math.min(retryDelay * 2, 30000);
  };
  ws.onerror = () => ws.close();
}

function disconnect() {
  const ws = socket;
  socket = null;
  clearInterval(heartbeat);
  clearTimeout(retry);
  ws?.close();
}

function subscribe(topic, listener) {
  if (!topics.has(topic)) {
    topics.set(topic, new Set());
    join(topic);
  }
  topics.get(topic).add(listener);
  connect();
  return () => {
    const set = topics.get(topic);
    set?.delete(listener);
    if (set && set.size === 0) {
      topics.delete(topic);
      leave(topic);
      if (topics.size === 0) disconnect();
    }
  };
}

// The app going to the background closes the connection; coming back opens it again (and screens refresh).
AppState.addEventListener("change", (state) => {
  if (state === "active") connect();
  else disconnect();
});

// The student's own topic name ("chat-user-<id>"), once known.
export async function myTopic() {
  return (await loadConfig())?.userTopic ?? null;
}

// Calls onSignal when something may have changed in one of `topicNames` (falsy names are skipped), and also every
// `everyMs` as a fallback, and when the app comes back to the front.
export function useLiveSignal(topicNames, onSignal, { everyMs = 30000, enabled = true } = {}) {
  const latest = useRef(onSignal);
  useEffect(() => {
    latest.current = onSignal;
  });
  const key = topicNames.filter(Boolean).join("|");
  useEffect(() => {
    if (!enabled) return;
    const fire = () => latest.current();
    const offs = key ? key.split("|").map((t) => subscribe(t, fire)) : [];
    const timer = setInterval(fire, everyMs);
    const app = AppState.addEventListener("change", (s) => s === "active" && fire());
    return () => {
      offs.forEach((off) => off());
      clearInterval(timer);
      app.remove();
    };
  }, [key, everyMs, enabled]);
}

// After signing out: forget the old student's topic and close the connection.
export function resetLive() {
  config = null;
  configLoading = null;
  disconnect();
}
