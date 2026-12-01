import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { ErrorBoundary } from '../components/ErrorBoundary'
import RarityApp from './RarityApp'
import '../styles.css'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ErrorBoundary>
      <RarityApp />
    </ErrorBoundary>
  </StrictMode>,
)
