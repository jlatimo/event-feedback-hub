import { createServer } from './server/createServer.js';

const PORT   = parseInt(process.env.PORT ?? '4000', 10);
const server = createServer();

server.listen(PORT, () => {
  const env = process.env.NODE_ENV ?? 'development';
  console.log(`\n🚀  Event Feedback Hub API [${env}]`);
  console.log(`    HTTP     → http://localhost:${PORT}/graphql`);
  console.log(`    WS       → ws://localhost:${PORT}/graphql`);
  console.log(`    Health   → http://localhost:${PORT}/healthz`);
  if (env !== 'production') {
    console.log(`    GraphiQL → http://localhost:${PORT}/graphql\n`);
  }
});

function shutdown(signal: string) {
  console.log(`\nReceived ${signal} — shutting down...`);
  server.close(() => { console.log('Server closed.'); process.exit(0); });
  setTimeout(() => process.exit(1), 5000);
}

process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT',  () => shutdown('SIGINT'));