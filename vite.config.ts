import { defineConfig } from 'vite';
import preact from '@preact/preset-vite';

// base './' lets the app run from any folder, e.g. a GitHub Pages project path.
export default defineConfig({ base: './', plugins: [preact()] });
