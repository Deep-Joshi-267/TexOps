import React from 'react'
import Sidebar from './components/Sidebar'
import ItemsPage from './pages/ItemsPage'
import './App.css'

function App() {
  return (
    <div className="app-container">
      <Sidebar />
      <main className="main-content">
        <header className="top-header no-print">
          <div className="header-title">
            <h1>Items Management</h1>
            <p>Define master materials, yarn specs, and inventory reorder levels</p>
          </div>
        </header>
        <div className="content-body">
          <ItemsPage />
        </div>
      </main>
    </div>
  )
}

export default App
