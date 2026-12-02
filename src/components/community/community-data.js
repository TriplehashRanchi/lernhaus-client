"use client";

import { createContext, useContext } from "react";

// What the community screens share: who is looking, the menu, and what the creator needs for the windows that
// create and edit channels. Set once by the community layout.
//   canManage   the creator (can create, edit, delete, drag)
//   basePath    "/dashboard/community" or "/learn/community"
//   creator     { name, avatarUrl } of the person who posts (the creator)
//   courses     [{ id, title, status }]   the creator's courses (for who can join a channel)
//   groups      [{ id, name }]            the menu's groups
//   channels    [{ id, name, emoji, visibility }]   every channel the creator has (for choosing where to post)
const CommunityContext = createContext(null);

export function CommunityProvider({ value, children }) {
  return <CommunityContext.Provider value={value}>{children}</CommunityContext.Provider>;
}

export function useCommunity() {
  return useContext(CommunityContext) ?? { canManage: false, basePath: "/learn/community", creator: null, courses: [], groups: [], channels: [] };
}
