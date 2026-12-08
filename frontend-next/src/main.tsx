import { MockDataProvider } from './simulation/provider';
import { ProviderContext } from './store';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import './styles.css';
const provider = new MockDataProvider();
createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ProviderContext.Provider value={provider}>
      <App />
    </ProviderContext.Provider>
  </StrictMode>,
);
