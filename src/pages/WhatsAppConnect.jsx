import { useState, useEffect } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { FaWhatsapp, FaCheckCircle, FaTimesCircle, FaSpinner } from 'react-icons/fa';
import { API_BASE_URL } from '../config';

function WhatsAppConnect() {
  const [status, setStatus] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    fetchStatus();
    const interval = setInterval(fetchStatus, 3000); // Poll every 3 seconds
    return () => clearInterval(interval);
  }, []);

  const fetchStatus = async () => {
    try {
      const token = localStorage.getItem('token');
      const res = await fetch(`${API_BASE_URL}/api/channels/whatsapp/qr`, {
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });
      
      if (!res.ok) {
        throw new Error('Failed to fetch status');
      }
      
      const data = await res.json();
      setStatus(data);
      setLoading(false);
      setError(null);
    } catch (error) {
      console.error('Error fetching WhatsApp status:', error);
      setError(error.message);
      setLoading(false);
    }
  };

  const handleLogout = async () => {
    try {
      const token = localStorage.getItem('token');
      const res = await fetch(`${API_BASE_URL}/api/channels/whatsapp/logout`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });
      
      if (!res.ok) {
        throw new Error('Failed to logout');
      }
      
      await fetchStatus();
    } catch (error) {
      console.error('Error logging out:', error);
      setError(error.message);
    }
  };

  if (loading) {
    return (
      <div className="whatsapp-connect">
        <div className="loading-state">
          <FaSpinner className="spinner" />
          <p>Loading WhatsApp status...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="whatsapp-connect">
        <div className="error-state">
          <FaTimesCircle className="error-icon" />
          <h2>Error</h2>
          <p>{error}</p>
          <button onClick={fetchStatus} className="btn-primary">
            Retry
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="whatsapp-connect">
      <div className="header">
        <FaWhatsapp className="whatsapp-icon" />
        <h1>WhatsApp Connection</h1>
        <p>Connect your WhatsApp to chat with your bots from mobile</p>
      </div>

      <div className="status-card">
        {status.connected ? (
          <div className="connected-state">
            <FaCheckCircle className="success-icon" />
            <h2>Connected</h2>
            <p className="phone-number">
              Phone: <strong>{status.phoneNumber}</strong>
            </p>
            <p className="status-text">
              Your WhatsApp is connected! You can now chat with your bots from your mobile phone.
            </p>
            
            <div className="instructions">
              <h3>How to use:</h3>
              <ol>
                <li>Open WhatsApp on your phone</li>
                <li>Send a message to your own number</li>
                <li>The bot will respond automatically</li>
                <li>Try commands like:
                  <ul>
                    <li>"create 3 bots for data analysis"</li>
                    <li>"write about AI trends"</li>
                    <li>"list my bots"</li>
                  </ul>
                </li>
              </ol>
            </div>

            <button onClick={handleLogout} className="btn-danger">
              Disconnect WhatsApp
            </button>
          </div>
        ) : status.qrCode ? (
          <div className="qr-code-state">
            <h2>Scan QR Code</h2>
            <p className="instructions-text">
              Open WhatsApp on your phone and scan this QR code:
            </p>
            
            <div className="qr-code-container">
              <QRCodeSVG 
                value={status.qrCode} 
                size={300}
                level="H"
                includeMargin={true}
              />
            </div>

            <div className="scan-instructions">
              <h3>Steps to connect:</h3>
              <ol>
                <li>Open WhatsApp on your phone</li>
                <li>Tap <strong>Menu</strong> or <strong>Settings</strong></li>
                <li>Tap <strong>Linked Devices</strong></li>
                <li>Tap <strong>Link a Device</strong></li>
                <li>Point your phone at this screen to scan the QR code</li>
              </ol>
            </div>

            <div className="auto-refresh">
              <FaSpinner className="spinner-small" />
              <span>Auto-refreshing...</span>
            </div>
          </div>
        ) : (
          <div className="initializing-state">
            <FaSpinner className="spinner" />
            <h2>Initializing...</h2>
            <p>Setting up WhatsApp connection. Please wait...</p>
          </div>
        )}
      </div>

      <style>{`
        .whatsapp-connect {
          max-width: 800px;
          margin: 0 auto;
          padding: 2rem;
        }

        .header {
          text-align: center;
          margin-bottom: 2rem;
        }

        .whatsapp-icon {
          font-size: 4rem;
          color: #25D366;
          margin-bottom: 1rem;
        }

        .header h1 {
          font-size: 2rem;
          margin-bottom: 0.5rem;
        }

        .header p {
          color: #666;
        }

        .status-card {
          background: white;
          border-radius: 12px;
          padding: 2rem;
          box-shadow: 0 2px 8px rgba(0,0,0,0.1);
        }

        .connected-state,
        .qr-code-state,
        .initializing-state,
        .error-state,
        .loading-state {
          text-align: center;
        }

        .success-icon {
          font-size: 4rem;
          color: #25D366;
          margin-bottom: 1rem;
        }

        .error-icon {
          font-size: 4rem;
          color: #dc3545;
          margin-bottom: 1rem;
        }

        .spinner {
          font-size: 3rem;
          color: #25D366;
          animation: spin 1s linear infinite;
        }

        @keyframes spin {
          from { transform: rotate(0deg); }
          to { transform: rotate(360deg); }
        }

        .phone-number {
          font-size: 1.2rem;
          margin: 1rem 0;
        }

        .status-text {
          color: #666;
          margin-bottom: 2rem;
        }

        .instructions {
          text-align: left;
          background: #f8f9fa;
          padding: 1.5rem;
          border-radius: 8px;
          margin: 2rem 0;
        }

        .instructions h3 {
          margin-bottom: 1rem;
        }

        .instructions ol {
          margin-left: 1.5rem;
        }

        .instructions li {
          margin-bottom: 0.5rem;
        }

        .instructions ul {
          margin-top: 0.5rem;
          margin-left: 1rem;
        }

        .qr-code-container {
          display: flex;
          justify-content: center;
          margin: 2rem 0;
          padding: 1rem;
          background: white;
          border-radius: 8px;
        }

        .scan-instructions {
          text-align: left;
          background: #f8f9fa;
          padding: 1.5rem;
          border-radius: 8px;
          margin-top: 2rem;
        }

        .scan-instructions h3 {
          margin-bottom: 1rem;
        }

        .scan-instructions ol {
          margin-left: 1.5rem;
        }

        .scan-instructions li {
          margin-bottom: 0.5rem;
        }

        .auto-refresh {
          display: flex;
          align-items: center;
          justify-content: center;
          gap: 0.5rem;
          margin-top: 2rem;
          color: #666;
          font-size: 0.9rem;
        }

        .spinner-small {
          font-size: 1rem;
          animation: spin 1s linear infinite;
        }

        .btn-primary,
        .btn-danger {
          padding: 0.75rem 2rem;
          border: none;
          border-radius: 8px;
          font-size: 1rem;
          cursor: pointer;
          transition: all 0.3s;
          margin-top: 1rem;
        }

        .btn-primary {
          background: #25D366;
          color: white;
        }

        .btn-primary:hover {
          background: #1fb855;
        }

        .btn-danger {
          background: #dc3545;
          color: white;
        }

        .btn-danger:hover {
          background: #c82333;
        }
      `}</style>
    </div>
  );
}

export default WhatsAppConnect;
