// Points the platform imports at local stand-ins, so tests run without a bot.
import { registerHooks } from 'node:module';

const stubs = {
  sdk: './sdk.js',
  'sdk/db': './sdk-db.js',
};

registerHooks({
  resolve(specifier, context, next) {
    const stub = stubs[specifier] ?? (specifier.endsWith('/config.js') ? './config.js' : null);
    return stub ? { url: new URL(stub, import.meta.url).href, shortCircuit: true } : next(specifier, context);
  },
});
