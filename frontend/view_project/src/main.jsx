import { BrowserRouter } from 'react-router'
import RouteScroll from './utils/RouteScroll'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.jsx'
import { WorkspaceAccessProvider } from './services/WorkspaceAccess'

createRoot(document.getElementById('root')).render(
    <BrowserRouter><WorkspaceAccessProvider><RouteScroll /><App /></WorkspaceAccessProvider></BrowserRouter>
)
