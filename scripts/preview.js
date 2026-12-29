// Shows the Mini App with sample data at http://localhost:5173. Needs no bot: the endpoints run
// here against the stand-ins the tests use, and nothing is sent anywhere.
import { readdirSync } from 'node:fs';
import { mock } from 'node:test';
import { createServer } from 'vite';
import { EndpointError } from 'sdk';
import { OWNER, botChat, connect, ownerSays, receive, reset, tick } from '../tests/support/helpers.js';

const load = (name) => import(`../tgcloud/endpoints/${name}.js`);
const names = readdirSync(new URL('../tgcloud/endpoints', import.meta.url)).map((file) => file.replace(/\.js$/, ''));

const today = Date.now(); // the test helpers set their own clock
reset({
  keywords: { rules: [{ id: 'price', match: 'contains', words: ['price', 'cost'], reply: { text: 'Our prices start at ₹500, {first_name}.' }, cooldown: 0 }] },
  orders: { items: [{ name: 'Cake', price: '₹500' }] },
});
mock.timers.setTime(today - 3 * 86400000);
await connect();
const person = (id, first_name) => ({ from: { id, is_bot: false, first_name }, chat: { id, type: 'private', first_name } });
await receive('What is the price?');
tick(400);
await ownerSays('Let me check');
tick(86400);
for (const text of ['Hello', 'Are you there?', 'I have a question']) await receive(text, person(51, 'Gina'));
tick(86400);
await receive('price please', person(52, 'Arjun'));
await botChat('/save address 12 Lake Road, open 10:00 to 18:00');
mock.timers.reset();

const api = {
  name: 'telemate-preview',
  transformIndexHtml: () => [{ tag: 'script', children: `
    Telegram.WebApp = Object.create(Telegram.WebApp, { Serverless: { value: { call: (name, input, done) => fetch('/api/' + name, { method: 'POST', body: JSON.stringify(input) })
      .then((r) => r.json()).then((r) => (r.error ? done(new Error(r.error), null) : done(null, r.result)), (e) => done(e, null)) } } });`, injectTo: 'body-prepend' }],
  configureServer(server) {
    server.middlewares.use('/api', async (req, res) => {
      let body = '';
      for await (const chunk of req) body += chunk;
      const name = req.url.slice(1);
      try {
        if (!names.includes(name)) throw new EndpointError('Unknown endpoint');
        const result = await (await load(name)).default(JSON.parse(body || '{}'), { initData: { user: { ...OWNER, is_premium: true } } });
        res.end(JSON.stringify({ result }));
      } catch (error) {
        res.end(JSON.stringify({ error: error instanceof EndpointError ? error.message : 'Internal error' }));
      }
    });
  },
};
const server = await createServer({ configFile: 'vite.config.js', plugins: [api], server: { host: '127.0.0.1', port: 5173, strictPort: true } });
await server.listen();
server.printUrls();
