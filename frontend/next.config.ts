import path from 'node:path';
import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  // Standalone: imagen Docker mínima con el servidor embebido
  output: 'standalone',
  // Raíz de trazado fija en este proyecto: sin esto, Next sube buscando el
  // workspace root y anida la salida en .next/standalone/<ruta-hacia-arriba>
  // (rompe el COPY del Dockerfile). Así server.js queda siempre en la raíz.
  outputFileTracingRoot: path.resolve(__dirname),
};

export default nextConfig;
