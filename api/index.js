import { buildApp } from '../server/app.js';
import { assertRuntimeConfig, config } from '../server/config.js';

assertRuntimeConfig(config);
const ready = buildApp({ logger: true }).then(async (app) => {
  await app.ready();
  return app;
});

export default async function handler(req, res) {
  const app = await ready;
  app.server.emit('request', req, res);
}
