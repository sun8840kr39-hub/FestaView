import { AppErrorBoundary } from './components/ErrorState'
import { BrowserRouter } from 'react-router'
import RouteScroll from './utils/RouteScroll'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.jsx'
import { AnalysisCriteriaProvider } from './components/AnalysisCriteria'
import { WorkspaceAccessProvider } from './services/WorkspaceAccess'

createRoot(document.getElementById('root')).render(
    <BrowserRouter><AppErrorBoundary><WorkspaceAccessProvider><AnalysisCriteriaProvider><RouteScroll /><App /></AnalysisCriteriaProvider></WorkspaceAccessProvider></AppErrorBoundary></BrowserRouter>
)
