import React, { useState, useEffect, useRef } from "react";
import axios from "axios";
import { MessageSquare, Send, Pin, Trash2, AlertCircle, RefreshCw, Users } from "lucide-react";

function safeParseJWT(authHeader = "") {
  try {
    const token = authHeader.replace("Bearer ", "");
    const payload = JSON.parse(atob(token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/")));
    return payload;
  } catch {
    return {};
  }
}

function initialsFromName(name = "") {
  if (!name) return "U";
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) return parts[0].charAt(0).toUpperCase();
  return (parts[0].charAt(0) + parts[1].charAt(0)).toUpperCase();
}

function colorFromName(name = "") {
  const colors = [
    "bg-gradient-to-br from-indigo-500 to-indigo-600",
    "bg-gradient-to-br from-rose-500 to-rose-600",
    "bg-gradient-to-br from-emerald-500 to-emerald-600",
    "bg-gradient-to-br from-sky-500 to-sky-600",
    "bg-gradient-to-br from-amber-500 to-amber-600",
    "bg-gradient-to-br from-purple-500 to-purple-600",
    "bg-gradient-to-br from-teal-500 to-teal-600",
  ];
  let h = 0;
  for (let i = 0; i < name.length; i++) h = (h << 5) - h + name.charCodeAt(i);
  return colors[Math.abs(h) % colors.length];
}

export default function MessageBoard({ auth }) {
  const [messages, setMessages] = useState([]);
  const [text, setText] = useState("");
  const [loading, setLoading] = useState(true);
  const [posting, setPosting] = useState(false);
  const [error, setError] = useState("");
  const scrollRef = useRef(null);

  const api = axios.create({
    baseURL: "http://localhost:8080/messages",
    headers: { Authorization: auth },
  });

  const jwtPayload = safeParseJWT(auth || "");
  const currentUser = jwtPayload.sub || jwtPayload.username || "User";
  const isAdmin = currentUser === "admin";

  const scrollToBottom = () => {
    if (scrollRef.current) {
      requestAnimationFrame(() => {
        scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
      });
    }
  };

  const loadMessages = async () => {
    setLoading(true);
    setError("");
    try {
      const res = await api.get("/");
      const sorted = (res.data || []).sort((a, b) => 
        new Date(a.created_at) - new Date(b.created_at)
      );
      setMessages(sorted);
      setTimeout(scrollToBottom, 100);
    } catch (err) {
      console.error("Message load failed", err);
      setError("Failed to load messages");
    } finally {
      setLoading(false);
    }
  };

  const sendMessage = async () => {
    const trimmed = text.trim();
    if (!trimmed) return;
    
    setPosting(true);
    setError("");
    try {
      await api.post("/", { content: trimmed });
      setText("");
      await loadMessages();
    } catch (err) {
      console.error("Post failed", err);
      setError("Failed to send message");
    } finally {
      setPosting(false);
    }
  };

  const deleteMessage = async (id) => {
    if (!confirm("Delete this message?")) return;
    try {
      await api.delete(`/${id}`);
      setMessages(prev => prev.filter(m => m.id !== id));
    } catch (err) {
      console.error("Delete failed", err);
      setError("Failed to delete message");
    }
  };

  const togglePin = async (id, pinned) => {
    try {
      await api.post(`/${id}/pin?pin=${!pinned}`);
      await loadMessages();
    } catch (err) {
      console.error("Pin failed", err);
      setError("Failed to pin/unpin message");
    }
  };

  useEffect(() => {
    loadMessages();
    const interval = setInterval(loadMessages, 30000); // Auto-refresh every 30s
    return () => clearInterval(interval);
  }, []);

  const pinnedMessages = messages.filter(m => m.pinned);
  const regularMessages = messages.filter(m => !m.pinned);

  return (
    <div className="bg-white border border-gray-200 rounded-lg shadow-md overflow-hidden max-w-4xl mx-auto">
      <style>{`
        @keyframes fadeIn {
          from { opacity: 0; transform: translateY(10px); }
          to { opacity: 1; transform: translateY(0); }
        }
        @keyframes spin {
          to { transform: rotate(360deg); }
        }
        .fade-in { animation: fadeIn 0.3s ease-out; }
        .spin { animation: spin 1s linear infinite; }
        .message-scroll::-webkit-scrollbar { width: 8px; }
        .message-scroll::-webkit-scrollbar-track { background: #f1f1f1; }
        .message-scroll::-webkit-scrollbar-thumb { 
          background: #d1d5db; 
          border-radius: 4px; 
        }
        .message-scroll::-webkit-scrollbar-thumb:hover { background: #9ca3af; }
      `}</style>

      {/* Header */}
      <div className="bg-gradient-to-r from-orange-500 to-orange-600 px-6 py-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-white/20 rounded-lg">
              <MessageSquare size={24} className="text-white" />
            </div>
            <div>
              <h2 className="text-[16px] font-bold text-white tracking-wide">Notice Board</h2>
              <p className="text-[11px] text-orange-100 font-medium">
                {messages.length} messages • {pinnedMessages.length} pinned
              </p>
            </div>
          </div>
          <button
            onClick={loadMessages}
            disabled={loading}
            className="p-2 hover:bg-white/20 rounded-lg transition-colors"
            title="Refresh"
          >
            <RefreshCw size={18} className={`text-white ${loading ? "spin" : ""}`} />
          </button>
        </div>
      </div>

      {/* Error Alert */}
      {error && (
        <div className="mx-6 mt-4 p-3 bg-red-50 border border-red-200 rounded-lg flex items-center gap-2 text-red-700">
          <AlertCircle size={16} />
          <span className="text-[12px] font-medium">{error}</span>
          <button onClick={() => setError("")} className="ml-auto text-red-500 hover:text-red-700">
            ×
          </button>
        </div>
      )}

      {/* Input Area */}
      <div className="p-6 border-b border-gray-200 bg-gray-50">
        <div className="flex gap-3">
          <div className="flex-1">
            <textarea
              value={text}
              onChange={(e) => setText(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  sendMessage();
                }
              }}
              placeholder="Write a message to all users..."
              className="w-full border border-gray-300 rounded-lg px-4 py-3 text-[13px] resize-none focus:outline-none focus:ring-2 focus:ring-orange-500 focus:border-transparent"
              rows={3}
              disabled={posting}
            />
            <div className="flex items-center justify-between mt-2">
              <span className="text-[11px] text-gray-500">
                Press Enter to send, Shift+Enter for new line
              </span>
              <span className={`text-[11px] ${text.length > 500 ? "text-red-500" : "text-gray-500"}`}>
                {text.length}/500
              </span>
            </div>
          </div>
          <button
            onClick={sendMessage}
            disabled={!text.trim() || posting || text.length > 500}
            className="self-start bg-gradient-to-br from-orange-500 to-orange-600 hover:from-orange-600 hover:to-orange-700 disabled:from-gray-300 disabled:to-gray-400 disabled:cursor-not-allowed text-white px-6 py-3 rounded-lg transition-all shadow-md flex items-center gap-2 font-semibold text-[13px]"
          >
            {posting ? (
              <>
                <RefreshCw size={16} className="spin" />
                Posting...
              </>
            ) : (
              <>
                <Send size={16} />
                Post
              </>
            )}
          </button>
        </div>
      </div>

      {/* Messages Area */}
      <div
        ref={scrollRef}
        className="p-6 max-h-[500px] overflow-y-auto message-scroll bg-gradient-to-b from-white to-gray-50"
      >
        {loading && messages.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-12 text-gray-400">
            <RefreshCw size={32} className="spin mb-3" />
            <p className="text-[13px] font-medium">Loading messages...</p>
          </div>
        ) : messages.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-12 text-gray-400">
            <MessageSquare size={48} className="mb-3 opacity-50" />
            <p className="text-[14px] font-semibold">No messages yet</p>
            <p className="text-[12px] mt-1">Be the first to post a message!</p>
          </div>
        ) : (
          <div className="space-y-4">
            {/* Pinned Messages */}
            {pinnedMessages.length > 0 && (
              <div>
                <div className="flex items-center gap-2 mb-3 text-[11px] font-bold text-yellow-700 uppercase tracking-wide">
                  <Pin size={14} />
                  Pinned Messages
                </div>
                <div className="space-y-3">
                  {pinnedMessages.map((m) => (
                    <MessageCard
                      key={m.id}
                      message={m}
                      currentUser={currentUser}
                      isAdmin={isAdmin}
                      onDelete={deleteMessage}
                      onTogglePin={togglePin}
                      isPinned
                    />
                  ))}
                </div>
                <div className="my-4 border-t border-gray-200" />
              </div>
            )}

            {/* Regular Messages */}
            <div className="space-y-3">
              {regularMessages.map((m) => (
                <MessageCard
                  key={m.id}
                  message={m}
                  currentUser={currentUser}
                  isAdmin={isAdmin}
                  onDelete={deleteMessage}
                  onTogglePin={togglePin}
                />
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

/* Message Card Component */
function MessageCard({ message, currentUser, isAdmin, onDelete, onTogglePin, isPinned }) {
  const isOwn = message.username === currentUser;
  const isAdminMsg = message.username === "admin";

  return (
    <div className="fade-in">
      <div
        className={`
          rounded-xl shadow-sm border transition-all hover:shadow-md
          ${isPinned
            ? "bg-gradient-to-br from-yellow-50 to-yellow-100 border-yellow-300"
            : "bg-white border-gray-200"
          }
        `}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-4 pt-3 pb-2">
          <div className="flex items-center gap-3">
            <div className={`w-10 h-10 rounded-full flex items-center justify-center text-white text-[13px] font-bold shadow-md ${colorFromName(message.username)}`}>
              {initialsFromName(message.username)}
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className={`font-bold text-[13px] ${isAdminMsg ? "text-red-600" : "text-gray-800"}`}>
                  {message.username}
                </span>
                {isOwn && (
                  <span className="px-2 py-0.5 bg-orange-100 text-orange-700 rounded-full text-[9px] font-bold">
                    YOU
                  </span>
                )}
                {isPinned && (
                  <Pin size={12} className="text-yellow-600 fill-current" />
                )}
              </div>
              <span className="text-[11px] text-gray-500 font-medium">
                {new Date(message.created_at).toLocaleString('en-IN', {
                  day: '2-digit',
                  month: 'short',
                  year: 'numeric',
                  hour: '2-digit',
                  minute: '2-digit'
                })}
              </span>
            </div>
          </div>

          {/* Admin Actions */}
          {isAdmin && (
            <div className="flex gap-1">
              <button
                onClick={() => onTogglePin(message.id, message.pinned)}
                className="p-2 hover:bg-gray-100 rounded-lg transition-colors"
                title={message.pinned ? "Unpin" : "Pin"}
              >
                <Pin size={14} className={`text-gray-500 ${message.pinned ? "fill-current" : ""}`} />
              </button>
              <button
                onClick={() => onDelete(message.id)}
                className="p-2 hover:bg-red-50 rounded-lg transition-colors"
                title="Delete"
              >
                <Trash2 size={14} className="text-red-500" />
              </button>
            </div>
          )}
        </div>

        {/* Message Content */}
        <div className="px-4 pb-3">
          <p className="text-[13px] text-gray-700 leading-relaxed whitespace-pre-wrap break-words">
            {message.content}
          </p>
        </div>
      </div>
    </div>
  );
}