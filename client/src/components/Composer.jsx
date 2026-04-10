import { useEffect, useRef, useState } from "react";

export default function Composer({ onSend, onTyping, isDM, onBack }) {
  const [text, setText] = useState("");
  const taRef = useRef(null);

  const handleKey = (e) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      if (text.trim()) {
        onSend(text);
        setText("");
      }
    }
  };

  useEffect(() => {
    const handler = () => onTyping && onTyping();
    const el = taRef.current;
    el?.addEventListener("input", handler);
    return () => {
      el?.removeEventListener("input", handler);
    };
  }, [onTyping]);

  return (
    <div className="composer">
      <div className="composeRow">
        <textarea
          ref={taRef}
          className="textarea"
          placeholder={isDM ? "Type a direct message" : "Type a message"}
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={handleKey}
        />
        <button className="sendBtn" onClick={() => { if (text.trim()) { onSend(text); setText(""); } }}>
          Send
        </button>
      </div>
      {isDM && (
        <div>
          <button className="btn" onClick={onBack}>Back to room</button>
        </div>
      )}
    </div>
  );
}
