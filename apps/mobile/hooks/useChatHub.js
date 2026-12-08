import * as SignalR from "@microsoft/signalr";
import * as ImagePicker from "expo-image-picker";
import { useEffect, useRef, useState } from "react";
import Toast from "react-native-toast-message";
import { useApi } from "./useApi";
import { mergeChatMessages } from "@/utility/chatMessages.mjs";

export default function useChatHub({ apiUrl, token, userId, receiverId }) {
  const [connection, setConnection] = useState(null);
  const [messages, setMessages] = useState([]);
  const [isTyping, setIsTyping] = useState(false);
  const [loading, setLoading] = useState(false);
  const [historyFailed, setHistoryFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [imageUploading, setImageUploading] = useState(false);
  const [sending, setSending] = useState(false);
  const api = useApi();
  const typingTimeout = useRef(null);
  const lastTyping = useRef(0);
  const pendingRead = useRef(new Set());
  const pendingSend = useRef(false);
  const pendingImage = useRef(false);

  useEffect(() => {
    setConnection(null);
    setMessages([]);
    setIsTyping(false);
    setHistoryFailed(false);
    setLoading(false);
    const readRequests = pendingRead.current;
    readRequests.clear();
    if (!token || !userId || !receiverId) return;

    const abort = new AbortController();

    let hubConnection = new SignalR.HubConnectionBuilder()
      .withUrl(`${apiUrl}/hubs/chat`, {
        accessTokenFactory: () => token.trim(),
      })
      .withAutomaticReconnect()
      .build();

    hubConnection.keepAliveIntervalInMilliseconds = 15000;
    hubConnection.serverTimeoutInMilliseconds = 30000;

    const handleReceiveMessage = (
      senderId,
      recId,
      message,
      messageId,
      isImage = false
    ) => {
      if ((senderId === receiverId && recId === userId) ||
          (senderId === userId && recId === receiverId)) {
        setMessages((prev) => prev.some((entry) => entry.id === messageId) ? prev : [
          ...prev,
          { id: messageId, senderId, receiverId: recId, message, isImage },
        ]);
      }
    };

    const handleMessageRead = (messageId) => {
      readRequests.delete(messageId);
      setMessages((prev) =>
        prev.map((msg) =>
          msg.id === messageId ? { ...msg, isRead: true } : msg
        )
      );
    };
    const handleUserTyping = (senderId) => {
      if (senderId === receiverId) {
        setIsTyping(true);
        clearTimeout(typingTimeout.current);
        typingTimeout.current = setTimeout(() => setIsTyping(false), 3000);
      }
    };

    hubConnection.on("ReceiveMessage", handleReceiveMessage);
    hubConnection.on("MessageRead", handleMessageRead);
    hubConnection.on("UserTyping", handleUserTyping);

    const loadHistory = async () => {
      try {
        const response = await api.get(`/api/chat/${userId}/${receiverId}`, { signal: abort.signal });
        if (!abort.signal.aborted) {
          setMessages((live) => mergeChatMessages(response.data, live));
          setHistoryFailed(false);
        }
      } catch {
        if (!abort.signal.aborted) setHistoryFailed(true);
      }
    };

    hubConnection.onreconnected(loadHistory);
    setLoading(true);
    void (async () => {
      try {
        await hubConnection.start();
        if (abort.signal.aborted) return;
        setConnection(hubConnection);
        await loadHistory();
      } catch {
        if (!abort.signal.aborted) setHistoryFailed(true);
      } finally {
        if (!abort.signal.aborted) setLoading(false);
      }
    })();

    return () => {
      abort.abort();
      clearTimeout(typingTimeout.current);
      hubConnection.off("ReceiveMessage");
      hubConnection.off("MessageRead");
      hubConnection.off("UserTyping");
      void hubConnection.stop().catch(() => {});
    };
  }, [api, apiUrl, token, userId, receiverId, attempt]);

  useEffect(() => {
    if (!connection) return;
    messages.forEach((msg) => {
      if (msg.senderId !== receiverId || msg.isRead || pendingRead.current.has(msg.id)) return;
      pendingRead.current.add(msg.id);
      void connection.invoke("MarkAsRead", msg.id).catch(() => pendingRead.current.delete(msg.id));
    });
  }, [messages, connection, receiverId]);

  const showSendError = () => Toast.show({
    type: "error",
    text1: "تعذر الإرسال",
    text2: "تحقق من الاتصال وحاول مرة أخرى.",
  });

  const sendMessage = async (text) => {
    if (!text.trim() || pendingSend.current) return false;
    pendingSend.current = true;
    setSending(true);
    try {
      if (!connection) throw new Error("Chat unavailable");
      await connection.invoke("SendMessage", userId, receiverId, text.trim(), false);
      return true;
    } catch {
      showSendError();
      return false;
    } finally {
      pendingSend.current = false;
      setSending(false);
    }
  };

  const sendTyping = async () => {
    if (!connection || Date.now() - lastTyping.current < 1500) return;
    lastTyping.current = Date.now();
    await connection.invoke("Typing", userId, receiverId).catch(() => {});
  };
  const sendFileMessage = async () => {
    if (!connection || pendingImage.current) return;
    pendingImage.current = true;
    try {
      const { status } =
        await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (status !== "granted") {
        Toast.show({
          type: "info",
          text1: "تنبيه",
          text2: "برجاء الموافقة علي الاذونات لاستكمال العملية",
          text1Style: {
            textAlign: "right",
          },
          text2Style: {
            textAlign: "right",
          },
        });
        return;
      }
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: "images",
        allowsEditing: true,
        quality: 0.8,
      });
      if (result.canceled) return;
      const asset = result.assets[0];

      const formData = new FormData();
      formData.append("file", {
        uri: asset.uri,
        type: asset.mimeType || "application/octet-stream",
        name: asset.fileName || "upload",
      });
      setImageUploading(true);
      const res = await api.post(`/api/chat/upload`, formData, {
        headers: {
          "Content-Type": "multipart/form-data",
        },
      });
      const fileUrl = res.data.url;
      await connection.invoke("SendMessage", userId, receiverId, fileUrl, true);
    } catch {
      showSendError();
    } finally {
      pendingImage.current = false;
      setImageUploading(false);
    }
  };
  return {
    messages,
    isTyping,
    sendMessage,
    sending,
    sendTyping,
    sendFileMessage,
    messagesLoading: loading,
    historyFailed,
    retryHistory: () => setAttempt((value) => value + 1),
    imageUploading: imageUploading,
  };
}
