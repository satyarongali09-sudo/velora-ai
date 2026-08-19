import assert from "node:assert/strict";
import test from "node:test";

import { listDemoEmails } from "./demo-emails.ts";

test("demo inbox is explicitly labelled and paginated", () => {
  const result = listDemoEmails({
    filter: "all",
    page: 0,
    pageSize: 10,
    query: "",
  });

  assert.equal(result.source, "demo");
  assert.equal(result.messages.length, 10);
  assert.equal(result.totalCount, 15);
  assert.equal(result.hasNextPage, true);
  assert.ok(result.messages.every((message) => message.data_source === "demo"));
});

test("demo inbox supports sender search and needs-reply filters", () => {
  const fromGitam = listDemoEmails({
    filter: "all",
    page: 0,
    pageSize: 25,
    query: "from GITAM",
  });
  const needsReply = listDemoEmails({
    filter: "needs_reply",
    page: 0,
    pageSize: 25,
    query: "",
  });

  assert.ok(fromGitam.messages.length > 0);
  assert.ok(
    fromGitam.messages.every((message) =>
      message.sender?.toLowerCase().includes("gitam"),
    ),
  );
  assert.ok(needsReply.messages.length > 0);
  assert.ok(
    needsReply.messages.every(
      (message) =>
        Array.isArray(message.categories) &&
        (message.categories as unknown[]).includes("NEEDS_REPLY"),
    ),
  );
});
