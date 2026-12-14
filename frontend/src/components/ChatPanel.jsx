import { useState } from "react";

function ChatPanel({ messages, disabled, onSend, title = "Temps réel" }) {
  const [message, setMessage] = useState("");

  function handleSubmit(event) {
    event.preventDefault();

    if (!message.trim()) {
      return;
    }

    onSend(message);
    setMessage("");
  }

  return (
    <section className="panel chat-panel">
      <div className="panel__header">
        <p className="eyebrow">Chat</p>
        <strong>{title}</strong>
      </div>

      <div className="chat-feed">
        {messages?.length ? (
          messages.map((entry, index) => (
            <article key={`${entry.createdAt}-${index}`} className="chat-message">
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
          onChange={(event) => setMessage(event.target.value)}
          placeholder="Écrire un message"
          disabled={disabled}
        />
        <button type="submit" className="button button--primary" disabled={disabled}>
          Envoyer
        </button>
      </form>
    </section>
  );
}

export default ChatPanel;
