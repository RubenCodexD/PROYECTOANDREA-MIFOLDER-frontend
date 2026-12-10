import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router';

import { ErrorApi } from './api/cliente';
import { App } from './App';
import './estilos/styles.css';
import './estilos/extra.css';
import './estilos/modern.css';

const consultas = new QueryClient({
  defaultOptions: {
    queries: {
      // Reintenta una vez si se cortó la conexión, pero no si el servidor dijo "no" (401, 403, 404...).
      retry: (fallos, error) => fallos < 1 && !(error instanceof ErrorApi && error.estado >= 400 && error.estado < 500),
      refetchOnWindowFocus: false
    }
  }
});

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <QueryClientProvider client={consultas}>
      <BrowserRouter>
        <App />
      </BrowserRouter>
    </QueryClientProvider>
  </StrictMode>
);
