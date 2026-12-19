import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router'
import App from './App.jsx'
import './styles.css'
import './accounts.css'
import { AccountProvider } from './components/Accounts'
import { setupEquipmentCatalog } from './data/catalogSetup'

// Merge missing demo units before React reads the shared data.
setupEquipmentCatalog()

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <BrowserRouter>
      <AccountProvider>
        <App />
      </AccountProvider>
    </BrowserRouter>
  </StrictMode>,
)