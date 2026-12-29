import { acceso } from './modules/config.js';

if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js');
acceso();
