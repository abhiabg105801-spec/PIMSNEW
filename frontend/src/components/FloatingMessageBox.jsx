// src/components/FloatingMessageBox.jsx
import React, { useState, useEffect, useRef } from "react";
import axios from "axios";
import { MessageSquare, X, Pin, Trash2, RefreshCw, Users, Send, Smile } from "lucide-react";

/* ---------------- SETTINGS ---------------- */
const API_BASE = "http://localhost:8080";
const WS_BASE = "ws://localhost:8080";

/* ---------------- HELPERS ---------------- */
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
    "bg-gradient-to-br from-fuchsia-500 to-fuchsia-600",
    "bg-gradient-to-br from-violet-500 to-violet-600",
    "bg-gradient-to-br from-teal-500 to-teal-600",
  ];
  let h = 0;
  for (let i = 0; i < name.length; i++) h = (h << 5) - h + name.charCodeAt(i);
  const idx = Math.abs(h) % colors.length;
  return colors[idx];
}

function safeParseJWT(authHeader = "") {
  try {
    const token = authHeader.replace("Bearer ", "");
    const payload = JSON.parse(atob(token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/")));
    return payload;
  } catch {
    return {};
  }
}

/* ---------------- COMPONENT ---------------- */
export default function FloatingMessageBox({ auth }) {
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState([]);
  const [text, setText] = useState("");
  const [unread, setUnread] = useState(0);
  const [typingUsers, setTypingUsers] = useState({});
  const [onlineMap, setOnlineMap] = useState({});
  const [isRefreshing, setIsRefreshing] = useState(false);
  
  const wsRef = useRef(null);
  const scrollRef = useRef(null);
  const typingTimeoutRef = useRef(null);
  const presenceIntervalRef = useRef(null);
  const audioRef = useRef(null);
  const processedMessageIds = useRef(new Set()); // Track processed messages

  const api = axios.create({
    baseURL: `${API_BASE}/messages`,
    headers: { Authorization: auth },
  });

  const jwtPayload = safeParseJWT(auth || "");
  const me = jwtPayload.sub || jwtPayload.username || "User";
  const isAdmin = me === "admin";

  /* ---------------- NOTIFICATION SOUND ---------------- */
  useEffect(() => {
    audioRef.current = new Audio("data:audio/wav;base64,UklGRnoGAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQoGAACBhYqFbF1fdJivrJBhNjVgodDbq2EcBj+a2/LDciUFLIHO8tiJNwgZaLvt559NEAxQp+PwtmMcBjiR1/LMeSwFJHfH8N2QQAoUXrTp66hVFApGn+DyvmwhBTGH0fPTgjMGHm7A7+OZSA0PVqzn77BZGAhBmuPxwXEfBSyAz/PaiTcIGGS57OihUBELTKXh8bllHAU0itLz0H4qBSd+zPDckUAJE12z6uqnVRQLRp/g8r1sIQQtiM/y1oU1BxxqvO7mnEsMEFWs5/CvWRgIQprl8b9xHwUsgs/z2Ik3Bxdkvuzoq1MQC0qk4PG7aR8FMIjP8tWENQcfbL7s5ptLDA9TrOjwr1oXCEOb5fG+cR8FLILPo");
    audioRef.current.load();
  }, []);

  /* ---------------- SCROLL TO BOTTOM ---------------- */
  const scrollToBottom = () => {
    if (!scrollRef.current) return;
    requestAnimationFrame(() => {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    });
  };

  useEffect(() => {
    if (open) scrollToBottom();
  }, [messages, open]);

  /* ---------------- LOAD MESSAGES ---------------- */
  const loadMessages = async () => {
    setIsRefreshing(true);
    try {
      const res = await api.get("/");
      const arr = res.data || [];
      arr.sort((a, b) => new Date(a.created_at) - new Date(b.created_at));
      
      // Mark all loaded messages as processed
      arr.forEach(msg => processedMessageIds.current.add(msg.id));
      
      setMessages(arr);
      if (open) setUnread(0);
    } catch (err) {
      console.error("load messages", err);
    } finally {
      setTimeout(() => setIsRefreshing(false), 500);
    }
  };

  /* ---------------- WEBSOCKET CONNECTION ---------------- */
  useEffect(() => {
    if (!auth) return;

    try { wsRef.current?.close(); } catch {}

    loadMessages();

    const wsUrl = `${WS_BASE.replace(/\/$/, "")}/messages/ws`;
    let ws;

    function connect() {
      try {
        ws = new WebSocket(wsUrl);
        wsRef.current = ws;

        ws.onopen = () => {
          console.log("WebSocket connected");
          sendPresence("online");
        };

        ws.onmessage = (ev) => {
          try {
            handleWsEvent(JSON.parse(ev.data));
          } catch (err) {
            console.error("WS message error:", err);
          }
        };

        ws.onerror = (err) => {
          console.error("WebSocket error:", err);
        };

        ws.onclose = () => {
          console.log("WebSocket closed, reconnecting...");
          setTimeout(connect, 2000);
        };
      } catch (err) {
        console.error("WebSocket connection failed:", err);
        setTimeout(connect, 2000);
      }
    }

    connect();

    presenceIntervalRef.current = setInterval(() => {
      sendPresence("online");
      const now = Date.now();
      setOnlineMap((prev) => {
        const next = {};
        for (const k in prev) if (now - prev[k] < 35000) next[k] = prev[k];
        return next;
      });
    }, 20000);

    return () => {
      clearInterval(presenceIntervalRef.current);
      try { wsRef.current?.close(); } catch {}
    };
  }, [auth]);

  const sendPresence = (status = "online") => {
    const ws = wsRef.current;
    if (!ws || ws.readyState !== WebSocket.OPEN) return;
    ws.send(JSON.stringify({ type: "presence", username: me, status }));
  };

  /* ---------------- WS EVENT HANDLER - FIXED DOUBLE COUNT ---------------- */
  const handleWsEvent = (payload) => {
    if (!payload || !payload.type) return;

    if (payload.type === "message:new") {
      const m = payload.message;

      // Check if we've already processed this message
      if (processedMessageIds.current.has(m.id)) {
        return; // Skip if already processed
      }

      // Mark as processed immediately
      processedMessageIds.current.add(m.id);

      // Add message to state
      setMessages((prev) => [...prev, m]);

      // Handle unread count and notifications ONLY for other users' messages
      if (m.username !== me) {
        if (!open) {
          setUnread((u) => u + 1);

          // Play sound
          if (audioRef.current) {
            audioRef.current.currentTime = 0;
            audioRef.current.play().catch(() => {});
          }

          // Browser notification
          if (window.Notification && Notification.permission === "granted") {
            new Notification(`New message from ${m.username}`, {
              body: m.content.slice(0, 100),
              icon: "/favicon.ico",
              tag: `msg-${m.id}`,
            });
          }
        }
      }

      scrollToBottom();
    }

    if (payload.type === "message:deleted") {
      processedMessageIds.current.delete(payload.id);
      setMessages((prev) => prev.filter((m) => m.id !== payload.id));
    }

    if (payload.type === "message:pin") {
      const pm = payload.message;
      setMessages((prev) =>
        prev.map((m) =>
          m.id === pm.id ? { ...m, pinned: pm.pinned, pinned_at: pm.pinned_at } : m
        )
      );
    }

    if (payload.type === "typing") {
      const { username, typing } = payload;
      if (username === me) return; // Ignore own typing

      setTypingUsers((t) => {
        const copy = { ...t };
        if (typing) copy[username] = Date.now();
        else delete copy[username];
        return copy;
      });

      setTimeout(() => {
        setTypingUsers((t) => {
          const now = Date.now();
          const next = {};
          for (const k in t) if (now - t[k] < 4000) next[k] = t[k];
          return next;
        });
      }, 4500);
    }

    if (payload.type === "presence") {
      const { username, status } = payload;
      setOnlineMap((prev) => {
        const next = { ...prev };
        if (status === "online") next[username] = Date.now();
        else delete next[username];
        return next;
      });
    }
  };

  /* ---------------- TYPING ---------------- */
  const sendTyping = (isTyping) => {
    const ws = wsRef.current;
    if (!ws || ws.readyState !== WebSocket.OPEN) return;
    ws.send(JSON.stringify({ type: "typing", username: me, typing: !!isTyping }));
  };

  const onTextChange = (v) => {
    setText(v);
    sendTyping(true);
    clearTimeout(typingTimeoutRef.current);
    typingTimeoutRef.current = setTimeout(() => sendTyping(false), 1000);
  };

  /* ---------------- SEND MESSAGE ---------------- */
  const sendMessage = async () => {
    const trimmed = text.trim();
    if (!trimmed) return;

    try {
      const res = await api.post("/", { content: trimmed });
      
      // Mark our own message as processed to prevent double count
      processedMessageIds.current.add(res.data.id);
      
      setText("");
      sendTyping(false);
      scrollToBottom();
    } catch (err) {
      console.error("post failed", err);
      alert("Failed to send message");
    }
  };

  /* ---------------- DELETE / PIN ---------------- */
  const deleteMsg = async (id) => {
    if (!confirm("Delete this message?")) return;
    try {
      await api.delete(`/${id}`);
    } catch (err) {
      console.error(err);
      alert("Delete failed");
    }
  };

  const togglePin = async (id, pin) => {
    try {
      await api.post(`/${id}/pin?pin=${pin}`);
    } catch (err) {
      console.error(err);
      alert("Pin operation failed");
    }
  };

  /* ---------------- NOTIFICATIONS PERMISSION ---------------- */
  useEffect(() => {
    if (!("Notification" in window)) return;
    if (Notification.permission === "default") {
      Notification.requestPermission();
    }
  }, []);

  /* ---------------- TYPING / ONLINE TEXTS ---------------- */
  const typingList = Object.keys(typingUsers).filter((u) => u !== me);
  const typingText = typingList.length
    ? `${typingList.slice(0, 2).join(", ")} ${typingList.length > 1 ? "are" : "is"} typing...`
    : "";

  const onlineUsersList = Object.keys(onlineMap).filter(Boolean);
  const pinnedMessages = messages.filter((m) => m.pinned);
  const regularMessages = messages.filter((m) => !m.pinned);

  /* ---------------- RENDER ---------------- */
  return (
    <>
      <style>{`
        @keyframes slideIn {
          from { transform: translateX(100%); opacity: 0; }
          to { transform: translateX(0); opacity: 1; }
        }
        @keyframes msgFadeIn {
          from { transform: translateY(10px); opacity: 0; }
          to { transform: translateY(0); opacity: 1; }
        }
        @keyframes pulse {
          0%, 100% { opacity: 1; }
          50% { opacity: 0.6; }
        }
        @keyframes spin {
          to { transform: rotate(360deg); }
        }
        .slide-in { animation: slideIn 0.3s cubic-bezier(0.25, 0.46, 0.45, 0.94); }
        .msg-fade-in { animation: msgFadeIn 0.3s ease-out; }
        .pulse-anim { animation: pulse 2s cubic-bezier(0.4, 0, 0.6, 1) infinite; }
        .spin-anim { animation: spin 1s linear infinite; }
        
        .message-scroll::-webkit-scrollbar { width: 6px; }
        .message-scroll::-webkit-scrollbar-track { background: transparent; }
        .message-scroll::-webkit-scrollbar-thumb { 
          background: rgba(0,0,0,0.2); 
          border-radius: 3px; 
        }
        .message-scroll::-webkit-scrollbar-thumb:hover { background: rgba(0,0,0,0.3); }
      `}</style>

{/* Floating Button - ULTRA SLIM VERSION */}
<button
  onClick={() => {
    setOpen((v) => !v);
    if (!open) {
      setUnread(0);
      sendPresence("online");
    }
  }}
  className={`
    fixed bottom-6 right-0 z-50
    text-white
    rounded-l-lg shadow-xl
    flex items-center justify-center
    transition-all duration-500 ease-out
    ${open 
      ? "right-[360px] bg-orange-600 w-8 h-12" 
      : "bg-orange-500 hover:bg-orange-600 w-7 h-16 hover:w-8"
    }
  `}
>
  <div className="flex flex-col items-center gap-1">
    <MessageSquare size={14} className={open ? "" : "pulse-anim"} />
    {unread > 0 && (
      <div className="w-4 h-4 bg-red-500 text-white text-[8px] font-bold flex items-center justify-center rounded-full shadow-lg pulse-anim">
        {unread > 9 ? "9+" : unread}
      </div>
    )}
  </div>
</button>

      {/* Message Panel */}
      <div
        className={`
          fixed bottom-6 right-6 z-50
          w-[350px] h-[600px]
          bg-white
          shadow-2xl rounded-2xl
          flex flex-col overflow-hidden
          transition-all duration-500 ease-out
          border border-gray-200
          ${open
            ? "translate-x-0 opacity-100 scale-100 pointer-events-auto slide-in"
            : "translate-x-full opacity-0 scale-95 pointer-events-none"
          }
        `}
      >
        {/* Header */}
        <div className="bg-gradient-to-r from-orange-500 to-orange-600 text-white p-4">
          <div className="flex items-center justify-between mb-2">
            <div className="flex items-center gap-2">
              <MessageSquare size={20} />
              <div>
                <h3 className="font-bold text-[14px] tracking-wide">Message Board</h3>
                <p className="text-[10px] text-orange-100 font-medium">
                  {pinnedMessages.length} pinned • {onlineUsersList.length} online
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                onClick={() => loadMessages()}
                disabled={isRefreshing}
                className="p-1.5 hover:bg-white/20 rounded-lg transition-colors"
                title="Refresh messages"
              >
                <RefreshCw size={14} className={isRefreshing ? "spin-anim" : ""} />
              </button>
              <button
                onClick={() => setOpen(false)}
                className="p-1.5 hover:bg-white/20 rounded-lg transition-colors"
              >
                <X size={16} />
              </button>
            </div>
          </div>

          {/* Online Users */}
          {onlineUsersList.length > 0 && (
            <div className="flex items-center gap-2 pt-2 border-t border-white/20">
              <Users size={12} className="text-orange-100" />
              <div className="flex -space-x-2">
                {onlineUsersList.slice(0, 8).map((u) => (
                  <div
                    key={u}
                    className={`w-7 h-7 rounded-full ring-2 ring-white flex items-center justify-center text-white text-[10px] font-bold shadow-md ${colorFromName(u)}`}
                    title={u}
                  >
                    {initialsFromName(u)}
                  </div>
                ))}
                {onlineUsersList.length > 8 && (
                  <div className="w-7 h-7 rounded-full ring-2 ring-white bg-gray-600 flex items-center justify-center text-white text-[9px] font-bold">
                    +{onlineUsersList.length - 8}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Messages Area */}
        <div
          ref={scrollRef}
          className="flex-1 overflow-y-auto p-4 space-y-3 bg-gradient-to-b from-gray-50 to-white message-scroll"
        >
          {/* Pinned Messages */}
          {pinnedMessages.length > 0 && (
            <div className="mb-4">
              <div className="flex items-center gap-2 mb-2 text-[10px] font-bold text-yellow-700 uppercase tracking-wide">
                <Pin size={12} />
                Pinned Messages
              </div>
              {pinnedMessages.map((m) => (
                <div key={`pin-${m.id}`} className="msg-fade-in mb-2">
                  <MessageCard
                    m={m}
                    me={me}
                    isAdmin={isAdmin}
                    deleteMsg={deleteMsg}
                    togglePin={togglePin}
                    isPinned
                  />
                </div>
              ))}
            </div>
          )}

          {/* Regular Messages */}
          {regularMessages.map((m) => (
            <div key={m.id} className="msg-fade-in">
              <MessageCard
                m={m}
                me={me}
                isAdmin={isAdmin}
                deleteMsg={deleteMsg}
                togglePin={togglePin}
              />
            </div>
          ))}

          {messages.length === 0 && (
            <div className="text-center text-gray-400 text-[12px] py-8">
              <MessageSquare size={32} className="mx-auto mb-2 opacity-50" />
              <p>No messages yet</p>
              <p className="text-[10px]">Be the first to post!</p>
            </div>
          )}
        </div>

        {/* Typing Indicator */}
        {typingText && (
          <div className="px-4 py-2 text-[11px] text-gray-500 italic bg-gray-50 border-t border-gray-100">
            {typingText}
          </div>
        )}

        {/* Input Area */}
        <div className="p-3 border-t border-gray-200 bg-white">
          <div className="flex gap-2 items-end">
            <EmojiPicker onSelect={(e) => onTextChange(text + e)} />

            <div className="flex-1 min-w-0">
              <textarea
                className="w-full min-w-0 border border-gray-300 rounded-lg px-3 py-2 text-[13px] resize-none focus:outline-none focus:ring-2 focus:ring-orange-500 focus:border-transparent"
                placeholder="Type your message..."
                value={text}
                onChange={(e) => onTextChange(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault();
                    sendMessage();
                  }
                }}
                rows={2}
              />
            </div>

            <button
              onClick={sendMessage}
              disabled={!text.trim()}
              className="flex-none bg-gradient-to-br from-orange-500 to-orange-600 hover:from-orange-600 hover:to-orange-700 disabled:from-gray-300 disabled:to-gray-400 disabled:cursor-not-allowed text-white p-3 rounded-lg transition-all shadow-md"
            >
              <Send size={16} />
            </button>
          </div>
        </div>
      </div>
    </>
  );
}

/* ---------------- Emoji Picker ---------------- */
function EmojiPicker({ onSelect }) {
  const emojis = [
    "😀", "😃", "😄", "😁", "😅", "😂", "🤣", "😊", "😇", "🙂",
    "😉", "😌", "😍", "🥰", "😘", "😗", "😙", "😚", "😋", "😛",
    "😝", "😜", "🤪", "🤨", "🧐", "🤓", "😎", "🤩", "🥳", "😏",
    "👍", "👎", "👏", "🙌", "🤝", "💪", "🔥", "✨", "⭐", "🎉",
    "❤️", "🧡", "💛", "💚", "💙", "💜", "🖤", "🤍", "🤎", "💔",
    "✅", "❌", "⚠️", "📌", "📢", "💡", "🎯", "🚀", "⚡", "🌟"
  ];
  
  const [open, setOpen] = useState(false);

  return (
    <div className="relative flex-none">
      <button
        onClick={() => setOpen((v) => !v)}
        className="p-2.5 rounded-lg border border-gray-300 hover:bg-gray-50 transition-colors"
        title="Add emoji"
      >
        <Smile size={16} className="text-gray-600" />
      </button>

      {open && (
        <>
          <div
            className="fixed inset-0 z-40"
            onClick={() => setOpen(false)}
          />
          <div className="absolute bottom-12 left-0 bg-white border border-gray-200 p-3 rounded-lg shadow-xl z-50 w-64">
            <div className="grid grid-cols-8 gap-1 max-h-48 overflow-y-auto">
              {emojis.map((e) => (
                <button
                  key={e}
                  onClick={() => {
                    onSelect(e);
                    setOpen(false);
                  }}
                  className="text-xl hover:bg-gray-100 rounded p-1 transition-colors"
                >
                  {e}
                </button>
              ))}
            </div>
          </div>
        </>
      )}
    </div>
  );
}

/* ---------------- Message Card ---------------- */
function MessageCard({ m, me, isAdmin, deleteMsg, togglePin, isPinned }) {
  const mine = m.username === me;
  const isAdminMsg = m.username === "admin";

  return (
    <div className={`flex ${mine ? "justify-end" : "justify-start"}`}>
      <div className={`max-w-[85%] ${mine ? "order-2" : "order-1"}`}>
        {/* Avatar & Name (for others) */}
        {!mine && (
          <div className="flex items-center gap-2 mb-1 ml-1">
            <div className={`w-6 h-6 rounded-full flex items-center justify-center text-white text-[10px] font-bold shadow ${colorFromName(m.username)}`}>
              {initialsFromName(m.username)}
            </div>
            <span className={`text-[11px] font-semibold ${isAdminMsg ? "text-red-600" : "text-gray-700"}`}>
              {m.username}
            </span>
          </div>
        )}

        {/* Message Bubble */}
        <div
          className={`
            px-4 py-2.5 rounded-2xl shadow-sm
            ${mine
              ? "bg-gradient-to-br from-orange-500 to-orange-600 text-white rounded-tr-sm"
              : isPinned
              ? "bg-gradient-to-br from-yellow-50 to-yellow-100 border-2 border-yellow-300 text-gray-800 rounded-tl-sm"
              : "bg-white border border-gray-200 text-gray-800 rounded-tl-sm"
            }
          `}
        >
          {/* Pinned Badge */}
          {isPinned && !mine && (
            <div className="flex items-center gap-1 mb-1">
              <Pin size={10} className="text-yellow-600" />
              <span className="text-[9px] font-bold text-yellow-700 uppercase tracking-wide">Pinned</span>
            </div>
          )}

          {/* Message Content */}
          <div className={`text-[13px] leading-relaxed ${mine ? "text-white" : ""} break-words whitespace-pre-wrap`}>
            {m.content}
          </div>

          {/* Time & Actions */}
          <div className="flex items-center justify-between mt-2 gap-2">
            <span className={`text-[10px] ${mine ? "text-orange-100" : "text-gray-400"} font-medium`}>
              {new Date(m.created_at).toLocaleTimeString('en-IN', {
                hour: '2-digit',
                minute: '2-digit'
              })}
            </span>

            {/* Admin Actions */}
            {isAdmin && (
              <div className="flex gap-1">
                <button
                  onClick={() => togglePin(m.id, !m.pinned)}
                  className={`p-1 rounded hover:bg-black/10 transition-colors ${mine ? "text-white" : "text-gray-500"}`}
                  title={m.pinned ? "Unpin message" : "Pin message"}
                >
                  <Pin size={12} className={m.pinned ? "fill-current" : ""} />
                </button>
                <button
                  onClick={() => deleteMsg(m.id)}
                  className={`p-1 rounded hover:bg-black/10 transition-colors ${mine ? "text-white" : "text-gray-500"}`}
                  title="Delete message"
                >
                  <Trash2 size={12} />
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}