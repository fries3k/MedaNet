import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router'
import App from './App'
import './styles.css'
import './accounts.css'
import { AccountProvider } from './components/Accounts'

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
