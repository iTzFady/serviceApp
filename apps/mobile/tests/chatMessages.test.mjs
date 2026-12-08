import assert from "node:assert/strict";
import test from "node:test";
import { mergeChatMessages } from "../utility/chatMessages.mjs";

test("keeps live messages that arrived before history finished", () => {
  const first = { id: "first", message: "Hello", timestamp: "2030-01-01" };
  const second = { id: "second", message: "New message", isRead: false };
  assert.deepEqual(mergeChatMessages([first], [second]), [first, second]);
});

test("deduplicates persisted messages without reverting read receipts", () => {
  const history = [{ id: "first", message: "Hello", isRead: true, timestamp: "2030-01-01" }];
  const live = [{ id: "first", message: "Hello", isRead: false }];
  assert.deepEqual(mergeChatMessages(history, live), history);
});
