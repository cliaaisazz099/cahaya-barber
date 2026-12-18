
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'

import './index.css'
import App from './App.tsx'
import { AdminAuthProvider } from './components/admin/AdminAuth'
import { NotificationProvider } from './components/common/NotificationProvider'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BrowserRouter>
      <NotificationProvider>
        <AdminAuthProvider>
          <App />
        </AdminAuthProvider>
      </NotificationProvider>
    </BrowserRouter>
  </StrictMode>,
)
