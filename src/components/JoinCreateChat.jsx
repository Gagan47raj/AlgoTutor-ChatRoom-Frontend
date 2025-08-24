import React, { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Sparkles,
  Copy,
  User,
  Key,
  AlertCircle,
  CheckCircle,
} from "lucide-react";

import { createRoom } from "../services/RoomService";
import { joinRoom } from "../services/RoomService";
import useChatContext from "../context/ChatContext";
import { useNavigate } from "react-router";

const JoinCreateChat = ({ onJoinRoom, onCreateRoom }) => {
  const [name, setName] = useState("");
  const [isCreating, setIsCreating] = useState(false);
  const [isJoining, setIsJoining] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  
  const {roomId, setRoomId , currentUser , setCurrentUser, connected , setConnected}= useChatContext();

  const navigate = useNavigate();

    const clearMessages = () => {
    setTimeout(() => {
      setError("");
      setSuccess("");
    }, 3000);
  };

  const handleJoin = async () => {
    if (!name.trim()) {
      setError("Please enter your name");
      clearMessages();
      return;
    }
    if (!roomId.trim()) {
      setError("Please enter a room ID");
      clearMessages();
      return;
    }

    setIsJoining(true);

    try {
      // ✅ Verify room exists in DB
      const roomData = await joinRoom(roomId.trim().toUpperCase());
  
      // If room exists → proceed
      if (onJoinRoom) {
        onJoinRoom({ name: name.trim(), roomId: roomData.roomId });
      }
  
      setCurrentUser(name.trim());
      setRoomId(roomData.roomId); // update context with DB roomId
      setConnected(true);
      navigate("/chat");
    } catch (err) {
      // Backend returns 400 with "Room not found !"
      setError(err.response?.data || "Failed to join room. Please try again.");
      clearMessages();
    }
  
    setIsJoining(false);
  };

  // ---------------- CREATE ----------------
  const handleCreate = async () => {
    if (!name.trim()) {
      setError("Please enter your name");
      clearMessages();
      return;
    }

    setIsCreating(true);
    const newRoomId = roomId.trim()
    ? roomId.trim().toUpperCase()
    : Math.random().toString(36).substring(2, 8).toUpperCase();

    try {
      // ✅ Call backend API
      const roomData = await createRoom({
        name: name.trim(),
        roomId: newRoomId,
      });

      setRoomId(roomData.roomId); // update context
      setCurrentUser(name.trim());
      setConnected(true);

      try {
        await navigator.clipboard.writeText(roomData.roomId);
        setSuccess(`Room ${roomData.roomId} created and copied to clipboard!`);
      } catch {
        setSuccess(`Room ${roomData.roomId} created!`);
      }

      if (onCreateRoom) {
        onCreateRoom(roomData); // send back response from backend
      }
    } catch (err) {
      setError(
        err.response?.data || "Failed to create room. Please try again."
      );
    }

    setIsCreating(false);
    clearMessages();
  };

  const handleKeyPress = (e) => {
    if (e.key === "Enter") {
      if (roomId.trim()) {
        handleJoin();
      } else {
        handleCreate();
      }
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-black via-gray-900 to-black text-white p-4 md:p-6 overflow-hidden relative">
      {/* Animated background particles */}
      <div className="absolute inset-0 overflow-hidden">
        {[...Array(20)].map((_, i) => (
          <motion.div
            key={i}
            className="absolute w-1.5 h-1.5 rounded-full bg-green-400 shadow-[0_0_10px_#22c55e]"
            initial={{
              opacity: 0,
              scale: 0,
              x: Math.random() * window.innerWidth,
              y: Math.random() * window.innerHeight,
            }}
            animate={{
              opacity: [0.2, 0.8, 0.2],
              scale: [0.5, 1.2, 0.5],
              x: [
                Math.random() * window.innerWidth,
                Math.random() * window.innerWidth,
              ],
              y: [
                Math.random() * window.innerHeight,
                Math.random() * window.innerHeight,
              ],
            }}
            transition={{
              repeat: Infinity,
              duration: 5 + Math.random() * 10,
              ease: "easeInOut",
            }}
          />
        ))}
      </div>

      <motion.div
        initial={{ opacity: 0, y: 40 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.8, ease: "easeOut" }}
        className="relative w-full max-w-md bg-gray-950/90 rounded-2xl shadow-xl shadow-green-500/20 p-6 md:p-10 border border-green-400/20 backdrop-blur-md z-10"
      >
        <div className="flex flex-col items-center mb-6">
          <motion.div
            className="w-28 h-28 md:w-32 md:h-32 rounded-full bg-gradient-to-br from-blue-500 to-white-600 flex items-center justify-center shadow-[0_0_25px_#3b82f6] mb-4 overflow-hidden"
            initial={{ rotate: -20, opacity: 0 }}
            animate={{ rotate: 0, opacity: 1 }}
            transition={{ type: "spring", stiffness: 120, delay: 0.3 }}
          >
            <img
              src="src\assets\Logo.png" // Place Logo.jpg inside the public/ folder
              alt="AlgoTutor Logo"
              className="w-30 h-30 object-contain"
            />
          </motion.div>

          <h1 className="text-3xl md:text-4xl font-extrabold mt-2 flex items-center gap-2 text-blue-400 drop-shadow-[0_0_12px_#3b82f6]">
            <Sparkles className="w-6 h-6 text-blue-300 animate-pulse" />
            AlgoTutor
          </h1>

          <p className="text-gray-400 mt-2 text-center text-sm md:text-base">
            Code. Learn. Collaborate.
          </p>
        </div>

        <AnimatePresence>
          {error && (
            <motion.div
              initial={{ opacity: 0, y: -10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              className="mb-4 p-3 bg-red-900/50 border border-red-500/30 rounded-lg flex items-center gap-2"
            >
              <AlertCircle className="w-5 h-5 text-red-400" />
              <span className="text-red-200 text-sm">{error}</span>
            </motion.div>
          )}

          {success && (
            <motion.div
              initial={{ opacity: 0, y: -10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              className="mb-4 p-3 bg-green-900/50 border border-green-500/30 rounded-lg flex items-center gap-2"
            >
              <CheckCircle className="w-5 h-5 text-green-400" />
              <span className="text-green-200 text-sm">{success}</span>
            </motion.div>
          )}
        </AnimatePresence>

        <div className="flex flex-col gap-4">
          <div className="relative">
            <User className="absolute left-3 top-3.5 w-5 h-5 text-green-400/70" />
            <input
              type="text"
              placeholder="Your Name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              onKeyPress={handleKeyPress}
              className="w-full pl-10 pr-4 py-3 rounded-xl bg-black/60 border border-green-400/30 text-green-300 placeholder-green-500/70 focus:outline-none focus:ring-2 focus:ring-green-400 focus:border-green-400 shadow-[0_0_15px_#22c55e] transition duration-200"
              maxLength={20}
            />
          </div>

          <div className="relative">
            <Key className="absolute left-3 top-3.5 w-5 h-5 text-green-400/70" />
            <input
              type="text"
              placeholder="Room ID (Leave empty to create new)"
              value={roomId}
              onChange={(e) => setRoomId(e.target.value.toUpperCase())}
              onKeyPress={handleKeyPress}
              className="w-full pl-10 pr-4 py-3 rounded-xl bg-black/60 border border-green-400/30 text-green-300 placeholder-green-500/70 focus:outline-none focus:ring-2 focus:ring-green-400 focus:border-green-400 shadow-[0_0_15px_#22c55e] transition duration-200"
              maxLength={8}
            />
          </div>

          <div className="flex flex-col sm:flex-row gap-3 mt-4">
            <motion.button
              whileHover={{ scale: 1.02, boxShadow: "0px 0px 25px #22c55e" }}
              whileTap={{ scale: 0.98 }}
              onClick={handleJoin}
              disabled={isJoining || isCreating}
              className={`flex-1 px-4 py-3 rounded-xl font-bold tracking-wide flex items-center justify-center gap-2 ${
                isJoining || isCreating
                  ? "bg-gray-700 text-gray-400 cursor-not-allowed"
                  : "bg-gradient-to-r from-green-500 to-emerald-400 text-black shadow-[0_0_20px_#22c55e]"
              }`}
            >
              {isJoining ? (
                <>
                  <motion.div
                    animate={{ rotate: 360 }}
                    transition={{
                      duration: 1,
                      repeat: Infinity,
                      ease: "linear",
                    }}
                    className="w-5 h-5 rounded-full border-2 border-black border-t-transparent"
                  />
                  Joining...
                </>
              ) : (
                "Join Room"
              )}
            </motion.button>

            <motion.button
              whileHover={{ scale: 1.02, boxShadow: "0px 0px 25px #3b82f6" }}
              whileTap={{ scale: 0.98 }}
              onClick={handleCreate}
              disabled={isCreating || isJoining}
              className={`flex-1 px-4 py-3 rounded-xl font-bold tracking-wide flex items-center justify-center gap-2 ${
                isCreating || isJoining
                  ? "bg-gray-700 text-gray-400 cursor-not-allowed"
                  : "bg-gradient-to-r from-blue-500 to-indigo-400 text-black shadow-[0_0_20px_#3b82f6]"
              }`}
            >
              {isCreating ? (
                <>
                  <motion.div
                    animate={{ rotate: 360 }}
                    transition={{
                      duration: 1,
                      repeat: Infinity,
                      ease: "linear",
                    }}
                    className="w-5 h-5 rounded-full border-2 border-black border-t-transparent"
                  />
                  Creating...
                </>
              ) : (
                <>
                  <Copy className="w-4 h-4" />
                  Create Room
                </>
              )}
            </motion.button>
          </div>
        </div>

        <div className="mt-6 pt-4 border-t border-green-400/20">
          <p className="text-gray-400 text-xs text-center">
            By joining a room, you agree to our Code of Conduct
          </p>
        </div>
      </motion.div>
    </div>
  );
};

export default JoinCreateChat;
