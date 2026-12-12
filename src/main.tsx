import React from 'react';
import ReactDOM from 'react-dom/client';
import { HashRouter } from 'react-router-dom';
import './styles/tokens.css';
import './styles/ui.css';
import { registerServiceWorker } from './registerSw';

const root = ReactDOM.createRoot(document.getElementById('root')!);

function ConfigError() {
  return (
    <main style={{ fontFamily: 'system-ui, sans-serif', maxWidth: 560, margin: '48px auto', padding: 24, lineHeight: 1.5 }}>
      <h1>Falta configurar la aplicación</h1>
      <p>No se encontraron <code>VITE_SUPABASE_URL</code> y/o <code>VITE_SUPABASE_ANON_KEY</code>.</p>
      <ul>
        <li><strong>En tu computadora:</strong> copiá <code>.env.example</code> a <code>.env.local</code>, completá los valores y reiniciá <code>npm run dev</code>.</li>
        <li><strong>En GitHub Pages:</strong> cargalos en Settings › Secrets and variables › Actions › <em>Variables</em> y volvé a ejecutar el despliegue.</li>
      </ul>
    </main>
  );
}

async function start() {
  if (!import.meta.env.VITE_SUPABASE_URL || !import.meta.env.VITE_SUPABASE_ANON_KEY) {
    root.render(<ConfigError />);
    return;
  }
  // Import dinámico: si falta configuración, ningún módulo que use Supabase llega a ejecutarse.
  const [{ default: App }, { AuthProvider }] = await Promise.all([import('./App'), import('./lib/auth')]);
  root.render(
    <React.StrictMode>
      <HashRouter>
        <AuthProvider>
          <App />
        </AuthProvider>
      </HashRouter>
    </React.StrictMode>,
  );
}

void start();
registerServiceWorker();
