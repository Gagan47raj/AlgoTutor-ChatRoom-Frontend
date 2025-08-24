import React, { useState, useRef, useEffect, useCallback } from "react";
import { MdSend, MdAttachFile, MdContentCopy, MdCheck } from "react-icons/md";
import { FaMoon, FaSun } from "react-icons/fa";
import { motion, AnimatePresence } from "framer-motion";
import { Prism as SyntaxHighlighter } from "react-syntax-highlighter";
import {
  atomOneDark,
  atomOneLight,
} from "react-syntax-highlighter/dist/esm/styles/hljs";
import { useNavigate } from "react-router";
import SockJS from "sockjs-client";
import { baseURL } from "../config/axiosHelper";
import toast from "react-hot-toast";
import useChatContext from "../context/ChatContext";
import { over } from "stompjs";
import { loadMessage } from "../services/RoomService";

// Utility function for time formatting
const timeAgo = (timestamp) => {
  const now = new Date();
  const diff = Math.floor((now - new Date(timestamp)) / 1000);

  if (diff < 60) return `${diff}s ago`;
  if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
  if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`;
  return `${Math.floor(diff / 86400)}d ago`;
};

const CodeBlock = ({ language = "javascript", value, darkMode }) => {
  const [copied, setCopied] = useState(false);

  const handleCopy = () => {
    navigator.clipboard.writeText(value).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    });
  };

  return (
    <div className="relative my-2 group">
      <div className="absolute right-2 top-2 flex items-center space-x-1 opacity-0 group-hover:opacity-100 transition-opacity">
        <span className="text-xs text-gray-400">{language}</span>
        <button
          onClick={handleCopy}
          className="p-1.5 bg-gray-700 rounded hover:bg-gray-600 transition"
          title="Copy code"
          aria-label="Copy code"
        >
          {copied ? (
            <MdCheck size={16} className="text-green-400" />
          ) : (
            <MdContentCopy size={16} />
          )}
        </button>
      </div>
      <SyntaxHighlighter
        language={language}
        style={darkMode ? atomOneDark : atomOneLight}
        customStyle={{
          borderRadius: "0.5rem",
          padding: "1rem",
          fontSize: "0.85rem",
          margin: 0,
        }}
        codeTagProps={{
          style: {
            fontFamily:
              'ui-monospace, SFMono-Regular, "SF Mono", Consolas, "Liberation Mono", Menlo, monospace',
          },
        }}
      >
        {value}
      </SyntaxHighlighter>
    </div>
  );
};

const MessageContent = ({ content, darkMode }) => {
  if (!content) return null;

  // Check if the message contains code blocks
  const codeBlockRegex = /```(\w+)?\n([\s\S]*?)```/g;
  const matches = [...content.matchAll(codeBlockRegex)];

  if (matches.length === 0) {
    return <p className="whitespace-pre-wrap">{content}</p>;
  }

  const elements = [];
  let lastIndex = 0;

  matches.forEach((match, index) => {
    // Text before the code block
    const beforeText = content.slice(lastIndex, match.index);
    if (beforeText.trim()) {
      elements.push(
        <p key={`text-${index}`} className="whitespace-pre-wrap mb-2">
          {beforeText}
        </p>
      );
    }

    // Code block
    const language = match[1] || "javascript";
    const code = match[2].trim();

    elements.push(
      <CodeBlock
        key={`code-${index}`}
        language={language}
        value={code}
        darkMode={darkMode}
      />
    );

    lastIndex = match.index + match[0].length;
  });

  // Text after the last code block
  const afterText = content.slice(lastIndex);
  if (afterText.trim()) {
    elements.push(
      <p key="text-after" className="whitespace-pre-wrap mt-2">
        {afterText}
      </p>
    );
  }

  return <div>{elements}</div>;
};

const ChatPage = () => {
  const {
    roomId,
    setRoomId,
    currentUser,
    setCurrentUser,
    connected,
    setConnected,
  } = useChatContext();
  const navigate = useNavigate();
  
  useEffect(() => {
    if (!connected) {
      navigate("/");
    }
  }, [connected, roomId, currentUser]);

  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState("");
  const textareaRef = useRef(null);
  const [darkMode, setDarkMode] = useState(true);
  const chatBoxRef = useRef(null);
  const fileInputRef = useRef(null);
  const [stompClient, setStompClient] = useState(null);
  const messageCounterRef = useRef(0); // Counter for unique IDs

  // Normalize message function - useCallback to prevent recreation
  const normalizeMessage = useCallback((message) => {
    return {
      id: message.id || `msg-${Date.now()}-${messageCounterRef.current++}-${Math.random().toString(36).substring(2, 5)}`,
      sender: message.sender || 'Unknown',
      content: message.content || '',
      timeStamp: message.timeStamp || new Date().toISOString(),
      roomId: message.roomId || roomId,
      type: message.type || 'text',
      ...message
    };
  }, [roomId]);

  // Load initial messages
  useEffect(() => {
    if (!roomId) return;

    async function fetchMessages() {
      try {
        const data = await loadMessage(roomId);
        const newMessages = Array.isArray(data.content)
          ? data.content
          : Array.isArray(data)
          ? data
          : [];
        
        // Normalize all loaded messages
        const normalizedMessages = newMessages.map(msg => normalizeMessage(msg));
        setMessages(normalizedMessages);
      } catch (error) {
        console.error("Failed to load messages", error);
      }
    }
    fetchMessages();
  }, [roomId, normalizeMessage]);

  // WebSocket connection - fixed dependencies
  useEffect(() => {
    if (!roomId) return;

    const socket = new SockJS(`${baseURL}/chat`);
    const client = over(socket);

    client.connect({}, () => {
      setStompClient(client);
      setConnected(true);
      toast.success("Connected to AlgoTutor");

      client.subscribe(`/topic/room/${roomId}`, (message) => {
        try {
          const newMessage = JSON.parse(message.body);
          const normalizedMessage = normalizeMessage(newMessage);
          setMessages((prev) => [...prev, normalizedMessage]);
        } catch (error) {
          console.error('Error parsing message:', error);
        }
      });
    });

    return () => {
      if (client && client.connected) {
        client.disconnect(() => {
          console.log("Disconnected from AlgoTutor");
        });
      }
    };
  }, [roomId, normalizeMessage]); // Removed messages.length dependency
  

  // Auto-resize textarea
  useEffect(() => {
    if (textareaRef.current) {
      textareaRef.current.style.height = "auto";
      textareaRef.current.style.height =
        Math.min(textareaRef.current.scrollHeight, 120) + "px";
    }
  }, [input]);

  // Auto scroll chat to bottom when new messages arrive
  useEffect(() => {
    if (chatBoxRef.current) {
      chatBoxRef.current.scrollTop = chatBoxRef.current.scrollHeight;
    }
  }, [messages]);

  const handleKeyDown = (e) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      sendMessage();
    }
  };

  const sendMessage = () => {
    if (!input.trim()) return;

    const messageRequest = {
      content: input,
      roomId: roomId,
      sender: currentUser,
    };

    if (stompClient && connected) {
      stompClient.send(
        `/app/sendMessage/${roomId}`,
        {},
        JSON.stringify(messageRequest)
      );
    }

    // DON'T add the message locally here - let the WebSocket response handle it
    // This prevents duplicate messages

    setInput("");

    // Reset textarea height
    if (textareaRef.current) {
      textareaRef.current.style.height = "auto";
    }
  };

  const handleFileUpload = (e) => {
    const file = e.target.files[0];
    if (!file) return;

    const newMessage = normalizeMessage({
      sender: currentUser,
      content: `📎 Attachment: ${file.name}`,
      timeStamp: new Date().toISOString(),
      type: "file",
      file: file.name,
    });

    setMessages((prev) => [...prev, newMessage]);
    e.target.value = "";
  };

  const handleLogout = () => {
    if (window.confirm("Are you sure you want to leave the room?")) {
      alert("You have left the room!");
      setConnected(false);
      stompClient.disconnect();
      setRoomId("");
      navigate("/");
      setCurrentUser("");
      
      // In a real app, you would navigate away or disconnect from the chat
    }
  };

  return (
    <div
      className={`min-h-screen font-sans ${
        darkMode ? "bg-gray-900 text-gray-100" : "bg-gray-50 text-gray-900"
      }`}
    >
      {/* Header */}
      <header
        className={`fixed w-full py-3 px-4 md:px-8 shadow-md flex justify-between items-center z-10 ${
          darkMode ? "bg-gray-800" : "bg-white"
        }`}
      >
        <div className="flex items-center space-x-2">
          <div
            className={`p-2 rounded-lg ${
              darkMode ? "bg-purple-900" : "bg-purple-100"
            }`}
          >
            <span className="text-purple-500 font-bold">AT</span>
          </div>
          <div>
            <h1 className="text-sm font-bold">
              Room: <span className="text-purple-400">{roomId}</span>
            </h1>
            <p className="text-xs text-gray-400">
              User: <span className="text-green-400">{currentUser}</span>
            </p>
          </div>
        </div>

        <div className="flex gap-3 items-center">
          <button
            onClick={() => setDarkMode(!darkMode)}
            className={`p-2 rounded-full ${
              darkMode ? "hover:bg-gray-700" : "hover:bg-gray-200"
            }`}
            aria-label="Toggle dark mode"
          >
            {darkMode ? (
              <FaSun className="text-yellow-400" />
            ) : (
              <FaMoon className="text-gray-700" />
            )}
          </button>

          <button
            onClick={handleLogout}
            className="bg-red-600 hover:bg-red-700 px-4 py-2 rounded-full text-sm font-semibold transition-colors"
          >
            Leave Room
          </button>
        </div>
      </header>

      {/* Chat box */}
      <main
        ref={chatBoxRef}
        className="pt-20 pb-24 px-4 md:px-8 lg:px-16 xl:px-80 h-screen overflow-y-auto"
      >
        <AnimatePresence initial={false}>
          {messages.map((message) => (
            <motion.div
              key={message.id}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, transition: { duration: 0.2 } }}
              transition={{ duration: 0.3 }}
              className={`flex my-4 ${
                message.sender === currentUser ? "justify-end" : "justify-start"
              }`}
            >
              <div
                className={`max-w-xs md:max-w-md lg:max-w-lg rounded-2xl p-4 shadow ${
                  message.sender === currentUser
                    ? "bg-gradient-to-r from-blue-600 to-purple-600 text-white rounded-br-none"
                    : message.type === "system"
                    ? "bg-gradient-to-r from-gray-600 to-gray-700 text-white"
                    : "bg-gray-700 text-gray-200 rounded-bl-none"
                }`}
              >
                <div className="flex items-start gap-3">
                  <img
                    className="h-8 w-8 rounded-full border-2 border-purple-400 flex-shrink-0"
                    src={
                      message.sender === "Mentor"
                        ? "https://avatar.iran.liara.run/public/32"
                        : "https://avatar.iran.liara.run/public/17"
                    }
                    alt={`${message.sender} avatar`}
                  />
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-bold truncate">
                      {message.sender === currentUser
                        ? "You"
                        : message.sender === "Mentor"
                        ? "👨‍🏫 Mentor"
                        : message.sender}
                    </p>
                    <div className="mt-1 text-sm">
                      <MessageContent
                        content={message.content}
                        darkMode={darkMode}
                      />
                    </div>
                    <p className="text-xs opacity-70 mt-2">
                      {timeAgo(message.timeStamp)}
                    </p>
                  </div>
                </div>
              </div>
            </motion.div>
          ))}
        </AnimatePresence>
      </main>

      {/* Input area */}
      <div className="fixed bottom-0 w-full flex justify-center p-4 bg-gradient-to-t from-gray-900/70 to-transparent">
        <div
          className={`flex items-end gap-3 rounded-2xl p-2 w-full max-w-4xl shadow-lg ${
            darkMode ? "bg-gray-800" : "bg-white border"
          }`}
        >
          <input
            type="file"
            ref={fileInputRef}
            onChange={handleFileUpload}
            className="hidden"
            accept=".txt,.js,.py,.java,.c,.cpp,.cs,.html,.css,.json,.md"
          />
          <button
            onClick={() => fileInputRef.current?.click()}
            className={`p-2 rounded-full ${
              darkMode ? "hover:bg-gray-700" : "hover:bg-gray-200"
            }`}
            aria-label="Attach file"
          >
            <MdAttachFile size={20} />
          </button>

          <div className="flex-1">
            <textarea
              ref={textareaRef}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="💬 Ask your coding doubt... (Shift+Enter for new line)"
              className={`w-full py-2 px-4 resize-none rounded-xl focus:outline-none ${
                darkMode ? "bg-gray-800 text-white" : "bg-white text-gray-900"
              }`}
              rows={1}
              aria-label="Message input"
            />
            <p className="text-xs text-gray-500 mt-1 px-2">
              Pro tip: Wrap code in ```language and ``` for syntax highlighting
            </p>
          </div>

          <button
            onClick={sendMessage}
            disabled={!input.trim()}
            className={`p-3 rounded-full flex-shrink-0 ${
              !input.trim() ? "bg-gray-600" : "bg-green-600 hover:bg-green-700"
            }`}
            aria-label="Send message"
          >
            <MdSend size={20} />
          </button>
        </div>
      </div>
    </div>
  );
};

export default ChatPage;