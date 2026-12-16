"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const provider = require("../src/index.js");

test("requires apiKey on init", () => {
  assert.throws(() => provider.init({}, {}), /requires providerOptions\.apiKey/);
});

test("sends HTML email with defaults, attachments, and strict receipt check", async () => {
  let captured;
  const mockFetch = async (url, init) => {
    captured = { url, init, body: JSON.parse(init.body) };
    return new Response(JSON.stringify({ success: true, emailSendId: "send_123" }), { status: 200 });
  };

  const client = provider.init(
    { apiKey: "sq_test_key", fetch: mockFetch },
    { defaultFrom: "App <noreply@example.com>", defaultReplyTo: "help@example.com" }
  );

  const res = await client.send({
    to: "user@example.com",
    subject: "Welcome",
    html: "<p>Hello</p>",
    attachments: [{ filename: "hello.txt", content: Buffer.from("hello"), contentType: "text/plain" }],
    idempotencyKey: "welcome-1",
  });

  assert.equal(captured.url, "https://api.sequenzy.com/api/v1/transactional/send");
  assert.equal(captured.init.headers.Authorization, "Bearer sq_test_key");
  assert.equal(captured.init.headers["Idempotency-Key"], "welcome-1");
  assert.equal(captured.init.redirect, "error");
  assert.deepEqual(captured.body, {
    to: "user@example.com",
    from: "App <noreply@example.com>",
    replyTo: "help@example.com",
    subject: "Welcome",
    body: "<p>Hello</p>",
    attachments: [{ filename: "hello.txt", content: "aGVsbG8=", contentType: "text/plain" }],
  });
  assert.equal(res.emailSendId, "send_123");
});

test("escapes plain text fallback and rejects missing emailSendId receipt", async () => {
  const calls = [];
  const mockFetch = async (_url, init) => {
    calls.push(JSON.parse(init.body));
    return new Response(JSON.stringify({ success: true }), { status: 200 });
  };

  const client = provider.init({ apiKey: "sq_test_key", fetch: mockFetch }, {});
  await assert.rejects(
    () => client.send({ to: "u@example.com", subject: "Plain", text: "Hi <team> & co" }),
    /missing emailSendId/
  );
  assert.equal(calls[0].body, "<pre>Hi &lt;team&gt; &amp; co</pre>");
});
