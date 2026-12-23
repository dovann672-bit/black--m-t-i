import fs from 'node:fs';
import path from 'node:path';

const VIRTUAL_ID = 'virtual:available-models';
const RESOLVED_VIRTUAL_ID = `\0${VIRTUAL_ID}`;

/**
 * Scans `<publicDir>/models` for `.glb` files and exposes their filenames via
 * `virtual:available-models` so runtime loaders never fetch missing assets (no 404s).
 */
export function modelsManifestPlugin() {
  let modelsDir = path.resolve(process.cwd(), 'public', 'models');

  const listGlbFiles = () => {
    try {
      return fs
        .readdirSync(modelsDir, { withFileTypes: true })
        .filter((entry) => entry.isFile() && entry.name.toLowerCase().endsWith('.glb'))
        .map((entry) => entry.name)
        .sort();
    } catch {
      return [];
    }
  };

  return {
    name: 'black-rain-models-manifest',
    configResolved(config) {
      modelsDir = path.join(config.publicDir, 'models');
    },
    resolveId(id) {
      if (id === VIRTUAL_ID) return RESOLVED_VIRTUAL_ID;
      return undefined;
    },
    load(id) {
      if (id !== RESOLVED_VIRTUAL_ID) return undefined;
      return `export const availableModels = ${JSON.stringify(listGlbFiles())};\n`;
    },
    configureServer(server) {
      const normalizedModelsDir = path.normalize(modelsDir + path.sep);
      const invalidate = (file) => {
        if (!file.toLowerCase().endsWith('.glb')) return;
        if (!path.normalize(file).startsWith(normalizedModelsDir)) return;
        const mod = server.moduleGraph.getModuleById(RESOLVED_VIRTUAL_ID);
        if (mod) {
          server.moduleGraph.invalidateModule(mod);
          server.ws.send({ type: 'full-reload' });
        }
      };
      server.watcher.on('add', invalidate);
      server.watcher.on('unlink', invalidate);
    },
  };
}
