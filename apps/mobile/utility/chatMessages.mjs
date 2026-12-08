export function mergeChatMessages(history, liveMessages) {
  const messages = new Map(history.map((message) => [message.id, message]));
  for (const live of liveMessages) {
    const previous = messages.get(live.id);
    messages.set(live.id, {
      ...previous,
      ...live,
      isRead: Boolean(previous?.isRead || live.isRead),
    });
  }
  return Array.from(messages.values());
}
