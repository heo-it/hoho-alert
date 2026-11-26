import { api } from "./api.ts";
import { watchdog } from "./app.ts";

export default {
  fetch: api.fetch,
  async scheduled(_controller, env, ctx) {
    ctx.waitUntil(watchdog(env));
  },
} satisfies ExportedHandler<Env>;
