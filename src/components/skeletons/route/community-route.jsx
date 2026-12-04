"use client";

import { Suspense } from "react";
import { usePathname } from "next/navigation";
import { routeSkeleton } from "./pick";
import LearnFeed from "@/app/learn/(community)/community/loading";
import LearnPost from "@/app/learn/(community)/community/[postId]/loading";
import LearnChannel from "@/app/learn/(community)/community/c/[channelId]/loading";
import LearnChannelChat from "@/app/learn/(community)/community/c/[channelId]/messages/loading";
import LearnInbox from "@/app/learn/(community)/community/messages/loading";
import LearnConversation from "@/app/learn/(community)/community/messages/[conversationId]/loading";
import LearnChannelThread from "@/app/learn/(community)/community/messages/channel/[channelId]/loading";
import CreatorFeed from "@/app/dashboard/(community)/community/loading";
import CreatorPost from "@/app/dashboard/(community)/community/[postId]/loading";
import CreatorChannel from "@/app/dashboard/(community)/community/c/[channelId]/loading";
import CreatorChannelChat from "@/app/dashboard/(community)/community/c/[channelId]/messages/loading";
import CreatorInbox from "@/app/dashboard/(community)/community/messages/loading";
import CreatorConversation from "@/app/dashboard/(community)/community/messages/[conversationId]/loading";
import CreatorChannelThread from "@/app/dashboard/(community)/community/messages/channel/[channelId]/loading";

// Most specific first: "messages" and "c" are words in the address, not post ids.
const routes = (base, p) => [
  [new RegExp(`^${base}/community$`), p.feed],
  [new RegExp(`^${base}/community/messages$`), p.inbox],
  [new RegExp(`^${base}/community/messages/channel/[^/]+$`), p.channelThread],
  [new RegExp(`^${base}/community/messages/[^/]+$`), p.conversation],
  [new RegExp(`^${base}/community/c/[^/]+/messages$`), p.channelChat],
  [new RegExp(`^${base}/community/c/[^/]+$`), p.channel],
  [new RegExp(`^${base}/community/[^/]+$`), p.post],
];

const LEARN = routes("/learn", {
  feed: LearnFeed,
  post: LearnPost,
  channel: LearnChannel,
  channelChat: LearnChannelChat,
  inbox: LearnInbox,
  conversation: LearnConversation,
  channelThread: LearnChannelThread,
});
const CREATOR = routes("/dashboard", {
  feed: CreatorFeed,
  post: CreatorPost,
  channel: CreatorChannel,
  channelChat: CreatorChannelChat,
  inbox: CreatorInbox,
  conversation: CreatorConversation,
  channelThread: CreatorChannelThread,
});

function Chosen({ creator }) {
  const fallback = creator ? CreatorFeed : LearnFeed;
  return routeSkeleton(usePathname(), creator ? CREATOR : LEARN, fallback);
}

// The skeleton of the community page at the current address, for the community frame while it loads.
export function CommunityRouteSkeleton({ creator = false }) {
  const Feed = creator ? CreatorFeed : LearnFeed;
  return (
    <Suspense fallback={<Feed />}>
      <Chosen creator={creator} />
    </Suspense>
  );
}
