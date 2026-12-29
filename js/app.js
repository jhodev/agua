import { acceso } from './modules/config.js';

import './modules/gestion.js';
import './modules/socios.js';
import './modules/tarjeta.js';
import './modules/cobros.js';

if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js');
acceso();
