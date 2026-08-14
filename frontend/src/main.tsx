import React from 'react'
import ReactDOM from 'react-dom/client'
// GRSIP platform shell — mounts the untouched NexaSecure app at /prevent.
import PlatformApp from './platform/PlatformApp'
import './styles/index.css'

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <PlatformApp />
  </React.StrictMode>,
)
