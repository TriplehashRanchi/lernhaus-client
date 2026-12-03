// Tells everybody watching a chat that something new arrived, through Supabase Realtime. The signal carries no
// message text and no names: the chat then asks our server for what is new (which checks access again). So nobody who
// listens in learns anything, and a failure here only means the chat catches up a few seconds later (it also checks
// by itself now and then).

export const roomTopic = (scope, id) => `chat-${scope}-${id}`;
export const userTopic = (userId) => `chat-user-${userId}`;

export async function notifyRealtime(topics) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key || topics.length === 0) return;
  try {
    await fetch(`${url}/realtime/v1/api/broadcast`, {
      method: "POST",
      headers: { apikey: key, Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({ messages: [...new Set(topics)].map((topic) => ({ topic, event: "ping", payload: { at: Date.now() }, private: false })) }),
      signal: AbortSignal.timeout(4000),
    });
  } catch (error) {
    console.error("realtime signal failed", error.message);
  }
}
