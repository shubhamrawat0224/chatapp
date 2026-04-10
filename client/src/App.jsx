import Header from "./components/Header.jsx";
import RoomSelector from "./components/RoomSelector.jsx";
import PresenceList from "./components/PresenceList.jsx";
import MessageList from "./components/MessageList.jsx";
import Composer from "./components/Composer.jsx";
import useChat from "./hooks/useChat.js";
import { useEffect, useRef } from "react";

export default function App() {
  const {
    connected,
    myId,
    name,
    setName,
    saveName,
    messages,
    formattedPresence,
    typingUsers,
    room,
    setRoom,
    send,
    activeDM,
    openDM,
    backToRoom,
    dmConversations,
    signalTyping
  } = useChat();
  const endRef = useRef(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, activeDM, dmConversations]);

  const visibleMessages = activeDM ? (dmConversations[activeDM] || []) : messages;
  const onSend = (text) => send(text, activeDM || undefined);

  return (
    <div className="container">
      <Header connected={connected} />
      <div className="toolbar">
        <div className="field">
          <input
            className="input"
            placeholder="Set your name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            onKeyDown={(e) => { if (e.key === "Enter") saveName(); }}
          />
          <button className="btn" onClick={saveName}>Save</button>
        </div>
        <RoomSelector room={room} onChange={setRoom} />
      </div>
      <div className="main">
        <PresenceList users={formattedPresence} myId={myId} onSelect={openDM} />
        <section className="chat">
          {!activeDM && typingUsers.length > 0 && (
            <div className="typing">
              {typingUsers.join(", ")} typing…
            </div>
          )}
          <MessageList items={visibleMessages} myId={myId} />
          <div ref={endRef} />
          <Composer onSend={onSend} onTyping={signalTyping} isDM={!!activeDM} onBack={backToRoom} />
        </section>
      </div>
    </div>
  );
}
