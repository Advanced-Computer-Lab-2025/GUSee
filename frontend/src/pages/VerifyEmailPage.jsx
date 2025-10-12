import React, { useEffect, useState } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import axios from 'axios';

const VerifyEmailPage = () => {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const [message, setMessage] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [isSuccess, setIsSuccess] = useState(false);

  useEffect(() => {
      console.log('🎯 VerifyEmailPage MOUNTED - URL:', window.location.href);
    const verifyEmail = async () => {
      const userId = searchParams.get('userId');
          
      if (!userId) {
        setMessage('Invalid verification link. No user ID provided.');
        setIsLoading(false);
        return;
      }

      try {
        console.log(' Calling backend API...'); // DEBUG
        // CALL THE BACKEND API TO VERIFY
        const response = await axios.get(`http://localhost:4000/api/verify/email?userId=${userId}`);
        
        console.log(' Backend response:', response.data); // DEBUG
        
        setMessage(response.data.message);
        setIsSuccess(true);
        
        // Redirect to login after 3 seconds
        setTimeout(() => {
          navigate('/login');
        }, 3000);
        
      } catch (error) {
        console.error('❌ Verification error:', error);
        console.error('❌ Error details:', error.response?.data); // DEBUG
        setMessage(error.response?.data?.message || 'Verification failed. Please try again.');
        setIsSuccess(false);
      } finally {
        setIsLoading(false);
      }
    };

    verifyEmail();
  }, [searchParams, navigate]);

  if (isLoading) {
    return (
      <div style={{ 
        display: 'flex', 
        justifyContent: 'center', 
        alignItems: 'center', 
        height: '100vh',
        flexDirection: 'column'
      }}>
        <div>Verifying your email...</div>
      </div>
    );
  }

  return (
    <div style={{ 
      display: 'flex', 
      justifyContent: 'center', 
      alignItems: 'center', 
      height: '100vh',
      flexDirection: 'column',
      padding: '20px',
      textAlign: 'center'
    }}>
      <div style={{
        backgroundColor: isSuccess ? '#d4edda' : '#f8d7da',
        border: `1px solid ${isSuccess ? '#c3e6cb' : '#f5c6cb'}`,
        borderRadius: '8px',
        padding: '20px',
        maxWidth: '400px',
        color: isSuccess ? '#155724' : '#721c24'
      }}>
        <h2>{isSuccess ? '✅ Email Verified!' : '❌ Verification Failed'}</h2>
        <p>{message}</p>
        {isSuccess && (
          <p>Redirecting to login page...</p>
        )}
        {!isSuccess && (
          <button 
            onClick={() => navigate('/login')}
            style={{
              marginTop: '10px',
              padding: '8px 16px',
              backgroundColor: '#007bff',
              color: 'white',
              border: 'none',
              borderRadius: '4px',
              cursor: 'pointer'
            }}
          >
            Go to Login
          </button>
        )}
      </div>
    </div>
  );
};

export default VerifyEmailPage;