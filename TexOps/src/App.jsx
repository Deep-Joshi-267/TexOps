import React from 'react'
import Sidebar from './components/Sidebar'
import './App.css'

function App() {
  return (
    <div className="app-container">
      <Sidebar />
      <main className="main-content">
        <header className="top-header">
          <div className="header-title">
            <h1>TexOps ERP Dashboard</h1>
            <p>Textile operations management system</p>
          </div>
        </header>
        <div className="content-body">
          {/* Main content placeholder */}
        </div>
      </main>
    </div>
  )
}

export default App
