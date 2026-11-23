import React from "react";
import { useNavigate } from "react-router-dom";
import API_URL, { bypassHeaders } from "../../apiConfig";
import "./Chatbot.css";

const quickMessages = ["Find products", "Find an idol", "Track my order"];

function Chatbot() {
  const navigate = useNavigate();
  const [isOpen, setIsOpen] = React.useState(false);
  const [message, setMessage] = React.useState("");
  const [isSending, setIsSending] = React.useState(false);
  const [messages, setMessages] = React.useState([
    {
      role: "assistant",
      message: "Vanakkam! How can I help you today?",
      suggestions: quickMessages,
    },
  ]);
  const messagesEndRef = React.useRef(null);

  React.useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, isOpen]);

  const sendMessage = async (text) => {
    const outgoing = String(text || message).trim();
    if (!outgoing || isSending) return;

    setMessages((current) => [...current, { role: "user", message: outgoing }]);
    setMessage("");
    setIsSending(true);

    try {
      const response = await fetch(`${API_URL}/api/chatbot`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...bypassHeaders,
        },
        body: JSON.stringify({ message: outgoing }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || "Unable to send message.");
      setMessages((current) => [...current, { role: "assistant", ...data }]);
    } catch (error) {
      setMessages((current) => [
        ...current,
        { role: "assistant", message: error.message || "The assistant is unavailable right now." },
      ]);
    } finally {
      setIsSending(false);
    }
  };

  const handleSubmit = (event) => {
    event.preventDefault();
    sendMessage();
  };

  const openAction = (path) => {
    navigate(path);
    setIsOpen(false);
  };

  return (
    <div className="chatbot-root">
      {isOpen && (
        <section className="chatbot-panel" aria-label="Devaloka assistant">
          <header className="chatbot-header">
            <div>
              <span className="chatbot-status-dot" />
              <strong>Devaloka Assistant</strong>
            </div>
            <button type="button" onClick={() => setIsOpen(false)} aria-label="Close chatbot">×</button>
          </header>

          <div className="chatbot-messages" aria-live="polite">
            {messages.map((item, index) => (
              <div key={`${item.role}-${index}`} className={`chatbot-message-row ${item.role}`}>
                <div className="chatbot-message">
                  <p>{item.message}</p>

                  {item.products?.length > 0 && (
                    <div className="chatbot-products">
                      {item.products.map((product) => (
                        <button
                          type="button"
                          key={product.id}
                          onClick={() => openAction(`/product/${product.id}`)}
                          className="chatbot-product"
                        >
                          <span>{product.name}</span>
                          <strong>₹{Number(product.price).toLocaleString("en-IN")}</strong>
                        </button>
                      ))}
                    </div>
                  )}

                  {item.action && (
                    <button
                      type="button"
                      className="chatbot-action"
                      onClick={() => openAction(item.action.path)}
                    >
                      {item.action.label}
                    </button>
                  )}

                  {item.suggestions?.length > 0 && (
                    <div className="chatbot-suggestions">
                      {item.suggestions.map((suggestion) => (
                        <button type="button" key={suggestion} onClick={() => sendMessage(suggestion)}>
                          {suggestion}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            ))}
            {isSending && (
              <div className="chatbot-message-row assistant">
                <div className="chatbot-message chatbot-typing"><span /><span /><span /></div>
              </div>
            )}
            <div ref={messagesEndRef} />
          </div>

          <form className="chatbot-input" onSubmit={handleSubmit}>
            <input
              value={message}
              onChange={(event) => setMessage(event.target.value)}
              placeholder="Ask about products or orders..."
              aria-label="Chat message"
              disabled={isSending}
            />
            <button type="submit" disabled={!message.trim() || isSending} aria-label="Send message">
              &#8593;
            </button>
          </form>
        </section>
      )}

      <button
        type="button"
        className={`chatbot-launcher ${isOpen ? "open" : ""}`}
        onClick={() => setIsOpen((current) => !current)}
        aria-label={isOpen ? "Close assistant" : "Open Devaloka assistant"}
      >
        {isOpen ? "×" : (
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M12 3C7.03 3 3 6.58 3 11c0 2.15 1.02 4.08 2.64 5.47L5 21l4.74-2.37c.73.14 1.48.37 2.26.37 4.97 0 9-3.58 9-8S16.97 3 12 3Zm-4 8.5h8v2H8v-2Zm0-4h8v2H8v-2Z" />
          </svg>
        )}
      </button>
    </div>
  );
}

export default Chatbot;
