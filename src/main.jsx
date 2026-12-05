import './lib/installPromptStore'; // must be first — captures beforeinstallprompt ASAP
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import './index.css';
import App from './App.jsx';
import UpdateNotifier from './components/shared/UpdateNotifier';

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <BrowserRouter>
      <AuthProvider>
        <UpdateNotifier />
        <App />
      </AuthProvider>
    </BrowserRouter>
  </StrictMode>,
);