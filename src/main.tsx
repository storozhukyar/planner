import React from 'react'
import ReactDOM from 'react-dom/client'
import App from "./app/App"
import { applyInitialStoredTheme } from './app/themes/applyTheme'
import './styles/index.css'

applyInitialStoredTheme()

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
)
