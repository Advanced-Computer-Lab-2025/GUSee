import React, { useState } from 'react';
import { authAPI } from '../services/api';

const AuthPage = () => {
  const [isLogin, setIsLogin] = useState(true);
  const [formData, setFormData] = useState({
    email: '',
    password: '',
    role: '',
    
    firstName: '',
    lastName: '',
    idNumber: '',
    
    companyName: '',
    taxCard: '',
    logo: ''
  });
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState('');

  // Compress image before converting to base64
  const compressImage = (file, maxWidth = 1200, maxHeight = 1200, quality = 0.8) => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = (e) => {
        const img = new Image();
        img.onload = () => {
          const canvas = document.createElement('canvas');
          let width = img.width;
          let height = img.height;

          // Calculate new dimensions
          if (width > height) {
            if (width > maxWidth) {
              height = (height * maxWidth) / width;
              width = maxWidth;
            }
          } else {
            if (height > maxHeight) {
              width = (width * maxHeight) / height;
              height = maxHeight;
            }
          }

          canvas.width = width;
          canvas.height = height;
          const ctx = canvas.getContext('2d');
          ctx.drawImage(img, 0, 0, width, height);

          // Convert to base64 with compression
          canvas.toBlob(
            (blob) => {
              if (!blob) {
                reject(new Error('Failed to compress image'));
                return;
              }
              const reader = new FileReader();
              reader.onloadend = () => resolve(reader.result);
              reader.onerror = () => reject(new Error('Failed to read compressed image'));
              reader.readAsDataURL(blob);
            },
            'image/jpeg',
            quality
          );
        };
        img.onerror = () => reject(new Error('Failed to load image'));
        img.src = e.target.result;
      };
      reader.onerror = () => reject(new Error('Failed to read file'));
      reader.readAsDataURL(file);
    });
  };

  // Handle file upload for tax card or logo
  const handleFileUpload = async (field, file) => {
    if (!file) return;
    
    // Validate file type
    if (!file.type.startsWith('image/')) {
      setMessage('Please upload a valid image file.');
      return;
    }
    
    // Validate file size (max 10MB before compression)
    if (file.size > 10 * 1024 * 1024) {
      setMessage('Image size must be less than 10MB.');
      return;
    }
    
    try {
      setMessage('');
      // Compress the image before converting to base64
      const compressedBase64 = await compressImage(file);
      setFormData({ ...formData, [field]: compressedBase64 });
    } catch (err) {
      setMessage('Failed to process image. Please try again.');
      console.error('Image compression error:', err);
    }
  };

  // Test backend connection
  const testConnection = async () => {
    try {
      setMessage('Testing connection...');
      const response = await fetch('http://localhost:4000/', {
        method: 'GET',
        credentials: 'include'
      });
      
      if (response.ok) {
        const data = await response.text();
        setMessage(`✅ Backend is running! Response: ${data.substring(0, 100)}...`);
      } else {
        setMessage(`❌ Backend responded with status: ${response.status}`);
      }
    } catch (error) {
      console.error('Connection test failed:', error);
      setMessage(`❌ Cannot connect to backend: ${error.message}`);
    }
  };

  const handleChange = (e) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value
    });
  };

  // email placeholder based on role
  const getEmailPlaceholder = (role) => {
    if (role === 'student') return 'username@student.guc.edu.eg';
    if (role === 'vendor') return 'company@email.com';
    if (role && role !== 'vendor') return 'username@guc.edu.eg';
    return 'Email';
  };

  const getEmailWarning = (email, role) => {
    if (!email || role === 'vendor') return null;
    
    if (role === 'student' && !email.endsWith('@student.guc.edu.eg')) {
      return 'Students must use @student.guc.edu.eg';
    }
    
    if (role && role !== 'student' && role !== 'vendor' && !email.endsWith('@guc.edu.eg')) {
      return `${role.charAt(0).toUpperCase() + role.slice(1)} must use @guc.edu.eg`;
    }
    
    return null;
  };

  // Hardcoded account hints for login
  const getAccountHint = (role) => {
    if (role === 'admin') {
      return 'Use: admin@guc.edu.eg / admin123';
    }
    if (role === 'event_office') {
      return 'Use: events@guc.edu.eg / events123';
    }
    return null;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setMessage('');

    try {
      let response;
      
      if (isLogin) {
        response = await authAPI.login({
          email: formData.email,
          password: formData.password,
          role: formData.role
        });
        
        setMessage('Login successful! Redirecting...');
        
        localStorage.setItem('sessionId', response.sessionId);
        localStorage.setItem('userRole', formData.role);
        localStorage.setItem('userData', JSON.stringify(response.user || response.vendor));
        
        setTimeout(() => {
          window.location.href = `/${formData.role}-dashboard`;
        }, 1000);
        
      } else {
        // Signup 
        if (formData.role === 'vendor') {
          // Validate that tax card and logo are uploaded
          if (!formData.taxCard || !formData.logo) {
            setMessage('Please upload both tax card and logo to complete registration.');
            setLoading(false);
            return;
          }
          response = await authAPI.signup({
            companyName: formData.companyName,
            email: formData.email,
            password: formData.password,
            role: formData.role,
            taxCard: formData.taxCard,
            logo: formData.logo
          });
        } else {
          response = await authAPI.signup({
            firstName: formData.firstName,
            lastName: formData.lastName,
            email: formData.email,
            password: formData.password,
            idNumber: formData.idNumber,
            role: formData.role
          });
        }

        // UPDATED: Show different messages based on role
        if (formData.role === 'student') {
          setMessage('Student account created! Please check your email for verification link before logging in.');
        } else if (['staff', 'ta', 'professor'].includes(formData.role)) {
          setMessage('Registration request submitted! Please wait for admin approval. You will receive a verification email after approval.');
        } else {
          setMessage('Registration request submitted! Please wait for admin approval.');
        }
        
        setIsLogin(true); 
      }
      
    } catch (error) {
      console.error('Login/Signup error:', error);
      
      // Handle network connectivity issues
      if (error.name === 'TypeError' && error.message.includes('fetch')) {
        setMessage('Network error: Unable to connect to server. Please check if the backend is running on port 4000.');
      } else if (error.message.includes('Failed to fetch')) {
        setMessage('Connection failed: Cannot reach the server. Please ensure the backend is running and accessible.');
      } else if (error.message.includes('verify your email') || error.message.includes('verification')) {
        setMessage(`${error.message} Please check your email for the verification link.`);
      } else if (error.message.includes('pending admin approval')) {
        setMessage('Your account is pending admin approval. Please wait for approval and check your email afterwards.');
      } else {
        setMessage(error.message || 'Something went wrong');
      }
    } finally {
      setLoading(false);
    }
  };

  const toggleMode = () => {
    setIsLogin(!isLogin);
    setMessage('');
    setFormData({
      email: '',
      password: '',
      role: '',
      firstName: '',
      lastName: '',
      idNumber: '',
      companyName: '',
      taxCard: '',
      logo: ''
    });
  };

  const emailWarning = getEmailWarning(formData.email, formData.role);
  const accountHint = getAccountHint(formData.role);

  const showUserFields = !isLogin && formData.role && formData.role !== 'vendor' && formData.role !== 'admin' && formData.role !== 'event_office';
  const showVendorField = !isLogin && formData.role === 'vendor';

  return (
    <div className="auth-container">
      <div className="auth-card">
        <h2>{isLogin ? 'Login' : 'Sign Up'}</h2>
        
        {/* ADDED: Verification info note */}
        {!isLogin && (
          <div className="verification-note" style={{
            backgroundColor: '#e3f2fd',
            padding: '10px',
            borderRadius: '4px',
            marginBottom: '15px',
            fontSize: '14px'
          }}>
            <strong>Note:</strong> {formData.role === 'student' 
              ? 'Students will receive verification email immediately' 
              : 'Staff/TA/Professor will receive verification email after admin approval'}
          </div>
        )}

        <form onSubmit={handleSubmit}>
          {/* Role Selection */}
          <div className="form-group">
            <label>I am a:</label>
            <select 
              name="role" 
              value={formData.role} 
              onChange={handleChange} 
              required
            >
              <option value="">Select Role</option>
              <option value="student">Student</option>
              <option value="staff">Staff</option>
              <option value="ta">TA</option>
              <option value="professor">Professor</option>
              <option value="vendor">Vendor</option>
              {isLogin && (
                <>
                  <option value="admin">Admin</option>
                  <option value="event_office">Event Office</option>
                </>
              )}
            </select>
            {!isLogin && (
              <small className="note">
                Note: Admin and Event Office accounts are created by system administrators
              </small>
            )}
          </div>

          {isLogin && accountHint && (
            <div className="account-hint">
              <small>{accountHint}</small>
            </div>
          )}

          {/* User Fields (Signup only) */}
          {showUserFields && (
            <>
              <div className="form-group">
                <input
                  type="text"
                  name="firstName"
                  placeholder="First Name"
                  value={formData.firstName}
                  onChange={handleChange}
                  required
                />
              </div>
              <div className="form-group">
                <input
                  type="text"
                  name="lastName"
                  placeholder="Last Name"
                  value={formData.lastName}
                  onChange={handleChange}
                  required
                />
              </div>
              <div className="form-group">
                <input
                  type="text"
                  name="idNumber"
                  placeholder="ID Number"
                  value={formData.idNumber}
                  onChange={handleChange}
                  required
                />
              </div>
            </>
          )}

          {/* Vendor Fields (Signup only) */}
          {showVendorField && (
            <>
              <div className="form-group">
                <input
                  type="text"
                  name="companyName"
                  placeholder="Company Name"
                  value={formData.companyName}
                  onChange={handleChange}
                  required
                />
              </div>
              <div className="form-group">
                <label style={{ display: 'block', marginBottom: '8px', fontWeight: '600' }}>
                  Tax Card (Required)
                </label>
                <input
                  type="file"
                  accept="image/*"
                  onChange={(e) => {
                    const file = e.target.files[0];
                    if (file) handleFileUpload('taxCard', file);
                  }}
                  style={{ width: '100%', padding: '8px' }}
                  required
                />
                {formData.taxCard && (
                  <div style={{ marginTop: '8px' }}>
                    <img 
                      src={formData.taxCard} 
                      alt="Tax Card Preview" 
                      style={{ maxWidth: '200px', maxHeight: '150px', border: '1px solid #ddd', borderRadius: '4px' }}
                    />
                    <p style={{ fontSize: '12px', color: '#28a745', marginTop: 4 }}>✓ Tax card uploaded</p>
                  </div>
                )}
              </div>
              <div className="form-group">
                <label style={{ display: 'block', marginBottom: '8px', fontWeight: '600' }}>
                  Company Logo (Required)
                </label>
                <input
                  type="file"
                  accept="image/*"
                  onChange={(e) => {
                    const file = e.target.files[0];
                    if (file) handleFileUpload('logo', file);
                  }}
                  style={{ width: '100%', padding: '8px' }}
                  required
                />
                {formData.logo && (
                  <div style={{ marginTop: '8px' }}>
                    <img 
                      src={formData.logo} 
                      alt="Logo Preview" 
                      style={{ maxWidth: '200px', maxHeight: '150px', border: '1px solid #ddd', borderRadius: '4px' }}
                    />
                    <p style={{ fontSize: '12px', color: '#28a745', marginTop: 4 }}>✓ Logo uploaded</p>
                  </div>
                )}
              </div>
            </>
          )}

          {/* Email and Password */}
          <div className="form-group">
            <input
              type="email"
              name="email"
              placeholder={getEmailPlaceholder(formData.role)}
              value={formData.email}
              onChange={handleChange}
              required
            />
            {emailWarning && (
              <small className="warning">{emailWarning}</small>
            )}
          </div>

          <div className="form-group">
            <input
              type="password"
              name="password"
              placeholder="Password"
              value={formData.password}
              onChange={handleChange}
              required
              minLength="6"
            />
          </div>

          <button type="submit" disabled={loading}>
            {loading ? 'Processing...' : (isLogin ? 'Login' : 'Sign Up')}
          </button>
        </form>

        {/* Test Connection Button */}
        <div style={{ marginTop: '10px', textAlign: 'center' }}>
          <button 
            type="button" 
            onClick={testConnection}
            style={{
              padding: '8px 16px',
              fontSize: '12px',
              backgroundColor: '#f0f0f0',
              border: '1px solid #ccc',
              borderRadius: '4px',
              cursor: 'pointer'
            }}
          >
            Test Backend Connection
          </button>
        </div>

        {message && (
          <div className={`message ${message.includes('successful') || message.includes('created') || message.includes('submitted') || message.includes('✅') ? 'success' : 'error'}`}>
            {message}
          </div>
        )}

        <p className="toggle-mode">
          {isLogin ? "Don't have an account? " : "Already have an account? "}
          <button type="button" onClick={toggleMode} className="link-btn">
            {isLogin ? 'Sign Up' : 'Login'}
          </button>
        </p>
      </div>
    </div>
  );
};

export default AuthPage;