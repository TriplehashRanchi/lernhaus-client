import { useLocalSearchParams } from "expo-router";
import { ChatRoom } from "@/components/community/ChatRoom";

// A chat on its own screen: the conversation with the school (/chat/dm/<id>) or a channel's chat (/chat/channel/<id>).
export default function Chat() {
  const { scope, id } = useLocalSearchParams();
  return <ChatRoom scope={scope === "dm" ? "dm" : "channel"} id={String(id)} />;
}
