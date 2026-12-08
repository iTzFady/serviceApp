import assert from "node:assert/strict";
import test from "node:test";
import { bookingTimestamp } from "../utility/bookingSchedule.mjs";

test("native booking combines the selected day and the independently selected time", () => {
  assert.equal(bookingTimestamp(new Date(2030, 2, 5, 9, 20), new Date(2030, 2, 8, 14, 35)),
    "2030-03-05T14:35:00");
});

test("web booking preserves wall-clock time without adding a timezone", () => {
  assert.equal(bookingTimestamp("2030-03-05", "09:07"), "2030-03-05T09:07:00");
});

test("booking rejects missing values and impossible dates or times", () => {
  for (const [day, clock] of [["", "09:07"], ["2030-03-05", ""], ["2030-02-30", "09:07"], ["2030-03-05", "25:00"]]) {
    assert.equal(bookingTimestamp(day, clock), null);
  }
});
