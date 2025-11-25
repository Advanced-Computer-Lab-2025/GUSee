import React, { useEffect, useState } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import { authAPI } from '../services/api';
import { Button, Card } from '../components/ui';
import './AuthPage.css';

import Logo from '../assets/images/gusee_final_logo_transparent.png';

const VerifyEmailPage = () => {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const [status, setStatus] = useState('verifying'); // 'verifying' | 'success' | 'error'
  const [message, setMessage] = useState('Verifying your email...');

  useEffect(() => {
    const verifyEmail = async () => {
      const token = searchParams.get('token');
      
      if (!token) {
        setStatus('error');
        setMessage('Invalid verification link. No token provided.');
        return;
      }

      try {
        await authAPI.verifyEmail(token);
        setStatus('success');
        setMessage('Your email has been verified successfully!');
      } catch (error) {
        setStatus('error');
        setMessage(error.message || 'Failed to verify email. The link may have expired.');
      }
    };

    verifyEmail();
  }, [searchParams]);

  return (
    <div className="auth-page">
      <div className="auth-container">
        <div className="auth-logo">
          <img src={Logo} alt="GUSee" />
        </div>

        <Card className="verify-card" padding="lg">
          <div className="verify-content">
            {status === 'verifying' && (
              <>
                <div className="verify-spinner">
                  <div className="loading-spinner"></div>
                </div>
                <h2>Verifying Email</h2>
                <p>{message}</p>
              </>
            )}

            {status === 'success' && (
              <>
                <div className="verify-icon success">
                  <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
                    <polyline points="22 4 12 14.01 9 11.01" />
                  </svg>
                </div>
                <h2>Email Verified!</h2>
                <p>{message}</p>
                <Button variant="primary" onClick={() => navigate('/')}>
                  Go to Login
                </Button>
              </>
            )}

            {status === 'error' && (
              <>
                <div className="verify-icon error">
                  <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <circle cx="12" cy="12" r="10" />
                    <line x1="15" y1="9" x2="9" y2="15" />
                    <line x1="9" y1="9" x2="15" y2="15" />
                  </svg>
                </div>
                <h2>Verification Failed</h2>
                <p>{message}</p>
                <Button variant="primary" onClick={() => navigate('/')}>
                  Back to Login
                </Button>
              </>
            )}
          </div>
        </Card>
      </div>
    </div>
  );
};

export default VerifyEmailPage;
