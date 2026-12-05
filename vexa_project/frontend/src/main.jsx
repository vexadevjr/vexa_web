import React from 'react'
import ReactDOM from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import App from './App.jsx'
import MaintenanceGate from './components/MaintenanceGate.jsx'
import { AppProvider } from './context/AppContext.jsx'
import { SiteProvider } from './context/SiteContext.jsx'
import { applyBrand } from './lib/brand.js'
import './index.css'
import './styles/vx-refresh.css'
import './styles/vx-polish.css'
import './styles/vx-theme.css'
import './styles/vx-mobile.css'
import './styles/vx-storefront-light.css'

applyBrand()

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <BrowserRouter>
      <SiteProvider>
        <AppProvider>
          <MaintenanceGate>
            <App />
          </MaintenanceGate>
        </AppProvider>
      </SiteProvider>
    </BrowserRouter>
  </React.StrictMode>
)
