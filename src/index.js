"use strict";

const DEFAULT_BASE_URL = "https://api.sequenzy.com/api/v1";
const DEFAULT_TIMEOUT_MS = 15000;

function escapeHtml(text) {
  return String(text)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function normalizeAttachments(attachments) {
  if (!Array.isArray(attachments) || attachments.length === 0) {
    return undefined;
  }
  return attachments.map((att, index) => {
    const filename = att.filename || `attachment-${index + 1}`;
    let content;
    if (Buffer.isBuffer(att.content)) {
      content = att.content.toString("base64");
    } else if (typeof att.content === "string") {
      content = att.encoding === "base64" ? att.content : Buffer.from(att.content, "utf8").toString("base64");
    } else {
      throw new Error(`Unsupported attachment content for "${filename}"`);
    }
    const item = { filename, content };
    if (att.contentType) item.contentType = att.contentType;
    if (att.cid) item.contentId = att.cid;
    return item;
  });
}

module.exports = {
  init(providerOptions = {}, settings = {}) {
    const apiKey = typeof providerOptions.apiKey === "string" ? providerOptions.apiKey.trim() : "";
    if (!apiKey) {
      throw new Error("strapi-provider-email-sequenzy requires providerOptions.apiKey");
    }

    const baseUrl = (providerOptions.baseUrl || DEFAULT_BASE_URL).replace(/\/+$/, "");
    const timeoutMs =
      typeof providerOptions.timeoutMs === "number" && providerOptions.timeoutMs > 0
        ? providerOptions.timeoutMs
        : DEFAULT_TIMEOUT_MS;
    const fetchImpl = providerOptions.fetch || globalThis.fetch;

    return {
      async send(options = {}) {
        const from = options.from || settings.defaultFrom;
        const replyTo = options.replyTo || settings.defaultReplyTo;
        if (!options.to) {
          throw new Error("Sequenzy email send requires a recipient in options.to");
        }

        const bodyHtml =
          typeof options.html === "string" && options.html.length > 0
            ? options.html
            : typeof options.text === "string" && options.text.length > 0
              ? `<pre>${escapeHtml(options.text)}</pre>`
              : undefined;

        const payload = {
          to: options.to,
        };
        if (from) payload.from = from;
        if (options.cc) payload.cc = options.cc;
        if (options.bcc) payload.bcc = options.bcc;
        if (replyTo) payload.replyTo = Array.isArray(replyTo) ? replyTo[0] : replyTo;
        if (options.subject) payload.subject = options.subject;
        if (bodyHtml) payload.body = bodyHtml;
        if (options.slug) payload.slug = options.slug;
        if (options.variables) payload.variables = options.variables;
        if (options.headers) payload.headers = options.headers;
        const attachments = normalizeAttachments(options.attachments);
        if (attachments) payload.attachments = attachments;

        const headers = {
          Authorization: `Bearer ${apiKey}`,
          "Content-Type": "application/json",
          Accept: "application/json",
          "User-Agent": "strapi-provider-email-sequenzy/1.0.0",
        };
        if (typeof options.idempotencyKey === "string" && options.idempotencyKey.trim()) {
          headers["Idempotency-Key"] = options.idempotencyKey.trim();
        }

        const res = await fetchImpl(`${baseUrl}/transactional/send`, {
          method: "POST",
          headers,
          body: JSON.stringify(payload),
          redirect: "error",
          signal: AbortSignal.timeout(timeoutMs),
        });

        const text = await res.text();
        let data = {};
        if (text) {
          try {
            data = JSON.parse(text);
          } catch {
            data = { raw: text };
          }
        }

        if (!res.ok) {
          const message = (data && (data.error || data.message)) || `Sequenzy API error (HTTP ${res.status})`;
          const err = new Error(message);
          err.statusCode = res.status;
          err.response = data;
          throw err;
        }

        if (data.success !== true || typeof data.emailSendId !== "string" || data.emailSendId.length === 0) {
          const err = new Error("Sequenzy transactional send response missing emailSendId receipt");
          err.statusCode = 502;
          err.response = data;
          throw err;
        }

        return data;
      },
    };
  },
};
