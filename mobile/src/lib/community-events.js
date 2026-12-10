import { api } from "@/lib/api";

// A post changed on one screen (liked, commented on): the other screens showing it update their copy.
const listeners = new Set();

export function onPostChange(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

// `change` is { id, ...fields to replace }, e.g. { id, likes, likedByMe } or { id, comments }.
export function postChanged(change) {
  for (const listener of listeners) listener(change);
}

// Likes a post (or takes the like back) at once on screen through `update`, then with the server's numbers, and tells
// the other screens.
export async function toggleLike(post, update) {
  const before = { likes: post.likes, likedByMe: post.likedByMe };
  update({ id: post.id, likedByMe: !post.likedByMe, likes: post.likes + (post.likedByMe ? -1 : 1) });
  const res = await api.like(post.id);
  const after = res.ok ? { likedByMe: res.data.liked, likes: res.data.likes } : before;
  update({ id: post.id, ...after });
  postChanged({ id: post.id, ...after });
}
