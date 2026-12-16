# strapi-provider-email-sequenzy

Official [Sequenzy](https://sequenzy.com) email provider for Strapi v4 and v5. Zero runtime dependencies (uses native Node.js `fetch`).

## Installation

```bash
npm install strapi-provider-email-sequenzy
```

Or install directly from GitHub until published to npm:

```bash
npm install github:Sequenzy/strapi-provider-email-sequenzy
```

## Configuration

Add the provider to `config/plugins.ts` (or `config/plugins.js`):

```ts
export default ({ env }) => ({
  email: {
    config: {
      provider: "strapi-provider-email-sequenzy",
      providerOptions: {
        apiKey: env("SEQUENZY_API_KEY"),
      },
      settings: {
        defaultFrom: "Your App <no-reply@example.com>",
        defaultReplyTo: "support@example.com",
      },
    },
  },
});
```

## Usage

```ts
await strapi.plugins["email"].services.email.send({
  to: "user@example.com",
  subject: "Welcome to our app",
  html: "<p>Your account is ready.</p>",
});
```

You can also pass Sequenzy saved template slugs via `slug` and `variables`, Base64/Buffer `attachments`, and `idempotencyKey`.

## Issues & Support

Report bugs at [Sequenzy/strapi-provider-email-sequenzy/issues](https://github.com/Sequenzy/strapi-provider-email-sequenzy/issues). See the [Sequenzy documentation](https://docs.sequenzy.com).

## License

MIT
