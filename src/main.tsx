import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router'
import App from './App'
import './styles.css'
import './accounts.css'
import { AccountProvider } from './components/Accounts'
import { setupEquipmentCatalog } from './data/catalogSetup'

// Merge missing demo units before React reads the shared data.
setupEquipmentCatalog()

const root = document.getElementById('root')
if (!root) throw new Error('Missing root element.')

createRoot(root).render(
  <StrictMode>
    <BrowserRouter>
      <AccountProvider>
        <App />
      </AccountProvider>
    </BrowserRouter>
  </StrictMode>,
)