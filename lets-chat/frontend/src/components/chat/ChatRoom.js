import { useState, useEffect, useRef } from "react";

import { getMessagesOfChatRoom, sendMessage } from "../../services/ChatService";

import Message from "./Message";
import Contact from "./Contact";
import ChatForm from "./ChatForm";

export default function ChatRoom({ currentChat, currentUser, socket }) {
  const [messages, setMessages] = useState([]);
  const [incomingMessage, setIncomingMessage] = useState(null);
  const [isTyping, setIsTyping] = useState(false);
  const receiverId = currentChat.members.find((member) => member !== currentUser.uid);

  const scrollRef = useRef();

  useEffect(() => {
    const fetchData = async () => {
      const res = await getMessagesOfChatRoom(currentChat._id);
      setMessages(res);
    };

    fetchData();
  }, [currentChat._id]);

  useEffect(() => {
    if (messages.length > 0) {
      const unseenMessages = messages.filter(
        (msg) => !msg.seen && msg.sender !== currentUser.uid
      );

      if (unseenMessages.length > 0) {
        socket.current.emit("messageSeen", {
          senderId: unseenMessages[0].sender,
          receiverId: currentUser.uid,
          chatRoomId: currentChat._id,
        });
      }
    }
  }, [messages, currentUser.uid, socket, currentChat._id]);

  useEffect(() => {
    scrollRef.current?.scrollIntoView({
      behavior: "smooth",
    });
  }, [messages]);

  useEffect(() => {
    socket.current?.on("getMessage", (data) => {
      setIncomingMessage({
        senderId: data.senderId,
        message: data.message,
      });
    });

    socket.current?.on("typing", (senderId) => {
      if (senderId === receiverId) setIsTyping(true);
    });

    socket.current?.on("stopTyping", (senderId) => {
      if (senderId === receiverId) setIsTyping(false);
    });

    socket.current?.on("messagesSeen", ({ receiverId: id }) => {
      if (id === receiverId) {
        setMessages((prev) =>
          prev.map((msg) => {
            if (msg.sender === currentUser.uid) {
              return { ...msg, seen: true };
            }
            return msg;
          })
        );
      }
    });
  }, [socket, receiverId, currentUser.uid]);

  useEffect(() => {
    incomingMessage && setMessages((prev) => [...prev, incomingMessage]);
  }, [incomingMessage]);

  const handleFormSubmit = async (message) => {

    socket.current.emit("sendMessage", {
      senderId: currentUser.uid,
      receiverId: receiverId,
      message: message,
    });

    const messageBody = {
      chatRoomId: currentChat._id,
      sender: currentUser.uid,
      message: message,
    };
    const res = await sendMessage(messageBody);
    setMessages([...messages, res]);
  };

  return (
    <div className="lg:col-span-2 lg:block">
      <div className="w-full">
        <div className="p-3 bg-white border-b border-gray-200 dark:bg-gray-900 dark:border-gray-700">
          <Contact chatRoom={currentChat} currentUser={currentUser} />
          {isTyping && (
            <div className="text-xs text-gray-500 italic ml-2 mt-1">Typing...</div>
          )}
        </div>

        <div className="relative w-full p-6 overflow-y-auto h-[30rem] bg-white border-b border-gray-200 dark:bg-gray-900 dark:border-gray-700">
          <ul className="space-y-2">
            {messages.map((message, index) => (
              <div key={index} ref={scrollRef}>
                <Message message={message} self={currentUser.uid} />
              </div>
            ))}
          </ul>
        </div>

        <ChatForm
          handleFormSubmit={handleFormSubmit}
          socket={socket}
          currentUser={currentUser}
          receiverId={receiverId}
        />
      </div>
    </div>
  );
}
