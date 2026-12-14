import { useEffect, useRef, useState } from "react";

const MAX_LENGTH = 300;

function ChatPanel({ messages, disabled, onSend, title = "Temps réel", autoFocus = false }) {
  const [message, setMessage] = useState("");
  const feedRef = useRef(null);

  // Défile vers le dernier message à chaque nouveau message.
  useEffect(() => {
    const feed = feedRef.current;
    if (feed) {
      feed.scrollTop = feed.scrollHeight;
    }
  }, [messages?.length]);

  function handleSubmit(event) {
    event.preventDefault();
    const clean = message.trim();

    if (!clean) {
      return;
    }

    onSend(clean.slice(0, MAX_LENGTH));
    setMessage("");
  }

  return (
    <section className="panel chat-panel">
      <div className="panel__header">
        <p className="eyebrow">Chat</p>
        <strong>{title}</strong>
      </div>

      <div className="chat-feed" ref={feedRef} role="log" aria-live="polite" aria-label="Messages de la partie">
        {messages?.length ? (
          messages.map((entry, index) => (
            <article key={String(entry.createdAt) + "-" + index} className="chat-message">
              <strong>{entry.username}</strong>
              <p>{entry.message}</p>
            </article>
          ))
        ) : (
          <p className="muted">Le chat s’affichera dès le premier message.</p>
        )}
      </div>

      <form className="chat-form" onSubmit={handleSubmit}>
        <input
          type="text"
          value={message}
          aria-label="Message"
          autoComplete="off"
          maxLength={MAX_LENGTH}
          autoFocus={autoFocus}
          enterKeyHint="send"
          onChange={(event) => setMessage(event.target.value)}
          placeholder={disabled ? "Chat réservé aux joueurs" : "Écrire un message"}
          disabled={disabled}
        />
        <button type="submit" className="button button--primary" disabled={disabled || !message.trim()}>
          Envoyer
        </button>
      </form>
    </section>
  );
}

export default ChatPanel;
