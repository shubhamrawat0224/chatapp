export default function MessageList({ items, myId }) {
  return (
    <div className="messages">
      {items.map((m) => (
        <div key={m.id} className={`message ${((m.fromId || m.userId) === myId) ? "me" : ""}`}>
          <div className="meta">
            <span className="author">{m.name}</span>
            <span className="ts">{new Date(m.ts).toLocaleTimeString()}</span>
          </div>
          <div className="text">{m.text}</div>
        </div>
      ))}
      <div data-anchor="end" />
    </div>
  );
}
