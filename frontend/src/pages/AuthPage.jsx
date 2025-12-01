import React, { useState, useEffect } from 'react';
import { authAPI } from '../services/api';
import { Button, Input, Select, Card } from '../components/ui';
import { Icons } from '../utils/icons';
import './AuthPage.css';

// Import assets
import Logo from '../assets/images/image_one_-removebg-preview.png';

// Feature slides for the carousel
const FEATURE_SLIDES = [
  {
    title: 'All Your Events in One Place',
    description: 'Discover, register, and manage all university events seamlessly from a single platform.',
    icon: Icons.calendar,
    gradient: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
    emoji: '🎯',
    stats: '1000+ Events',
    color: '#667eea'
  },
  {
    title: 'Gym & Court Reservations',
    description: 'Book your favorite sports facilities with ease. Track your sessions and stay active.',
    icon: Icons.gym,
    gradient: 'linear-gradient(135deg, #f093fb 0%, #f5576c 100%)',
    emoji: '💪',
    stats: '24/7 Available',
    color: '#f5576c'
  },
  {
    title: 'Smart Wallet System',
    description: 'Secure payments, instant refunds, and easy top-ups. Your money, your control.',
    icon: Icons.wallet,
    gradient: 'linear-gradient(135deg, #4facfe 0%, #00f2fe 100%)',
    emoji: '💰',
    stats: '100% Secure',
    color: '#4facfe'
  },
  {
    title: 'Personalized Experience',
    description: 'Tailored dashboards for students, staff, professors, and vendors. Everything you need, right where you need it.',
    icon: Icons.people,
    gradient: 'linear-gradient(135deg, #43e97b 0%, #38f9d7 100%)',
    emoji: '✨',
    stats: '7 Role Types',
    color: '#43e97b'
  },
  {
    title: 'Stay Connected',
    description: 'Get instant notifications, event reminders, and never miss an important update.',
    icon: Icons.bell,
    gradient: 'linear-gradient(135deg, #fa709a 0%, #fee140 100%)',
    emoji: '🔔',
    stats: 'Real-time Updates',
    color: '#fa709a'
  }
];

const ROLES = [
  { id: 'student', label: 'Student', icon: Icons.student, description: 'Access events, gym & more' },
  { id: 'staff', label: 'Staff', icon: Icons.staff, description: 'University staff member' },
  { id: 'ta', label: 'TA', icon: Icons.ta, description: 'Teaching Assistant' },
  { id: 'professor', label: 'Professor', icon: Icons.professor, description: 'Create & manage workshops' },
  { id: 'vendor', label: 'Vendor', icon: Icons.vendor, description: 'Apply for bazaars & booths' },
  { id: 'admin', label: 'Admin', icon: Icons.admin, description: 'System administrator', loginOnly: true },
  { id: 'event_office', label: 'Event Office', icon: Icons.eventOffice, description: 'Manage all events', loginOnly: true },
];

const AuthPage = () => {
  const [step, setStep] = useState('role'); // 'role' | 'login' | 'signup'
  const [selectedRole, setSelectedRole] = useState(null);
  const [isLogin, setIsLogin] = useState(true);
  const [formData, setFormData] = useState({
    email: '',
    password: '',
    firstName: '',
    lastName: '',
    idNumber: '',
    companyName: '',
    taxCard: '',
    logo: ''
  });
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState({ type: '', text: '' });
  const [currentSlide, setCurrentSlide] = useState(0);

  // Auto-rotate slideshow
  useEffect(() => {
    if (step === 'role') {
      const interval = setInterval(() => {
        setCurrentSlide((prev) => (prev + 1) % FEATURE_SLIDES.length);
      }, 5000);
      return () => clearInterval(interval);
    }
  }, [step]);

  const handleRoleSelect = (role) => {
    setSelectedRole(role);
    setIsLogin(true);
    setStep('login');
    setMessage({ type: '', text: '' });
  };

  const handleBack = () => {
    setStep('role');
    setSelectedRole(null);
    setMessage({ type: '', text: '' });
    setFormData({
      email: '',
      password: '',
      firstName: '',
      lastName: '',
      idNumber: '',
      companyName: '',
      taxCard: '',
      logo: ''
    });
  };

  const handleChange = (e) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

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

  const handleFileUpload = async (field, file) => {
    if (!file) return;
    
    // Check file extension
    const fileName = file.name.toLowerCase();
    const validExtensions = ['.png', '.jpg', '.jpeg'];
    const hasValidExtension = validExtensions.some(ext => fileName.endsWith(ext));
    
    // Check MIME type
    const validMimeTypes = ['image/png', 'image/jpeg', 'image/jpg'];
    const hasValidMimeType = validMimeTypes.includes(file.type);
    
    if (!hasValidExtension || !hasValidMimeType) {
      setMessage({ type: 'error', text: 'Please upload a PNG, JPG, or JPEG file only.' });
      return;
    }
    
    if (file.size > 10 * 1024 * 1024) {
      setMessage({ type: 'error', text: 'Image size must be less than 10MB.' });
      return;
    }
    try {
      setMessage({ type: '', text: '' });
      const compressedBase64 = await compressImage(file);
      setFormData({ ...formData, [field]: compressedBase64 });
    } catch (err) {
      setMessage({ type: 'error', text: 'Failed to process image. Please try again.' });
    }
  };

  const getEmailPlaceholder = () => {
    if (selectedRole?.id === 'student') return 'username@student.guc.edu.eg';
    if (selectedRole?.id === 'vendor') return 'company@email.com';
    return 'username@guc.edu.eg';
  };

  const validateEmail = (email) => {
    if (!email || selectedRole?.id === 'vendor') return null;
    if (selectedRole?.id === 'student' && !email.endsWith('@student.guc.edu.eg')) {
      return 'Students must use @student.guc.edu.eg';
    }
    if (selectedRole?.id !== 'student' && selectedRole?.id !== 'vendor' && !email.endsWith('@guc.edu.eg')) {
      return `${selectedRole?.label} must use @guc.edu.eg`;
    }
    return null;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setMessage({ type: '', text: '' });

    try {
      if (isLogin) {
        const response = await authAPI.login({
          email: formData.email,
          password: formData.password,
          role: selectedRole.id
        });
        
        setMessage({ type: 'success', text: 'Login successful! Redirecting...' });
        localStorage.setItem('sessionId', response.sessionId);
        localStorage.setItem('userRole', selectedRole.id);
        localStorage.setItem('userData', JSON.stringify(response.user || response.vendor));
        
        setTimeout(() => {
          window.location.href = '/';
        }, 1000);
      } else {
        // Signup
        let payload = {
          email: formData.email,
          password: formData.password,
          role: selectedRole.id
        };

        if (selectedRole.id === 'vendor') {
          if (!formData.companyName) {
            setMessage({ type: 'error', text: 'Company name is required.' });
            setLoading(false);
            return;
          }
          if (!formData.taxCard) {
            setMessage({ type: 'error', text: 'Tax card is required.' });
            setLoading(false);
            return;
          }
          if (!formData.logo) {
            setMessage({ type: 'error', text: 'Company logo is required.' });
            setLoading(false);
            return;
          }
          payload = {
            ...payload,
            companyName: formData.companyName,
            taxCard: formData.taxCard,
            logo: formData.logo
          };
        } else {
          payload = {
            ...payload,
            firstName: formData.firstName,
            lastName: formData.lastName,
            idNumber: formData.idNumber
          };
        }

        await authAPI.signup(payload);

        if (selectedRole.id === 'vendor') {
          setMessage({ type: 'success', text: 'Vendor account created successfully! You can now log in.' });
        } else if (selectedRole.id === 'student') {
          setMessage({ type: 'success', text: 'Account created! Please check your email for verification.' });
        } else {
          setMessage({ type: 'success', text: 'Registration submitted! Please wait for admin approval.' });
        }
        
        setTimeout(() => {
          setIsLogin(true);
        }, 2000);
      }
    } catch (error) {
      setMessage({ type: 'error', text: error.message || 'Something went wrong. Please try again.' });
    } finally {
      setLoading(false);
    }
  };

  const emailError = validateEmail(formData.email);
  const roleData = ROLES.find(r => r.id === selectedRole?.id);
  const canSignup = !roleData?.loginOnly;

  return (
    <div className="auth-page">
      <div className="auth-layout">
        {/* Left Side - Feature Showcase */}
        <div className="auth-showcase">
          <div className="auth-showcase-content">
            {/* Logo */}
            <div className="auth-logo-showcase">
              <img src={Logo} alt="GUSee" />
            </div>

            {/* Slideshow */}
            <div className="auth-slideshow">
              <div 
                className="auth-slideshow-wrapper" 
                style={{ 
                  transform: `translateX(-${currentSlide * 20}%)`,
                  transition: 'transform 0.8s cubic-bezier(0.4, 0, 0.2, 1)'
                }}
              >
                {FEATURE_SLIDES.map((slide, index) => {
                  const IconComponent = slide.icon;
                  return (
                    <div
                      key={index}
                      className="auth-slide"
                      style={{ '--slide-gradient': slide.gradient, '--slide-color': slide.color }}
                    >
                      <div className="auth-slide-content" style={{ opacity: 1, visibility: 'visible', color: 'white' }}>
                        <div className="auth-slide-emoji" style={{ fontSize: '96px', lineHeight: '1', marginBottom: '1rem', display: 'block' }}>
                          {slide.emoji}
                        </div>
                        <div className="auth-slide-icon-wrapper" style={{ display: 'flex', position: 'relative' }}>
                          <div className="auth-slide-icon-bg"></div>
                          <div className="auth-slide-icon" style={{ color: 'white', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                            {typeof IconComponent === 'function' ? (
                              <IconComponent size={72} />
                            ) : null}
                          </div>
                        </div>
                        <div className="auth-slide-stats" style={{ display: 'block', marginBottom: '1rem' }}>{slide.stats}</div>
                        <h2 className="auth-slide-title" style={{ color: 'white', display: 'block' }}>{slide.title}</h2>
                        <p className="auth-slide-description" style={{ color: 'rgba(255, 255, 255, 0.95)', display: 'block' }}>{slide.description}</p>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Slide Indicators */}
            <div className="auth-slide-indicators">
              {FEATURE_SLIDES.map((_, index) => (
                <button
                  key={index}
                  className={`auth-slide-indicator ${index === currentSlide ? 'active' : ''}`}
                  onClick={() => setCurrentSlide(index)}
                  aria-label={`Go to slide ${index + 1}`}
                />
              ))}
            </div>

            {/* Additional Features List */}
            <div className="auth-features-list">
              <div className="auth-feature-item">
                <span className="auth-feature-check">✓</span>
                <span>Real-time event updates</span>
              </div>
              <div className="auth-feature-item">
                <span className="auth-feature-check">✓</span>
                <span>Secure payment processing</span>
              </div>
              <div className="auth-feature-item">
                <span className="auth-feature-check">✓</span>
                <span>24/7 support available</span>
              </div>
            </div>
          </div>
        </div>

        {/* Right Side - Auth Forms */}
        <div className="auth-forms-container">
          <div className="auth-container">
            {/* Role Selection Step */}
            {step === 'role' && (
          <div className="auth-role-selection animate-fadeInUp">
            <h1 className="auth-title">Continue As</h1>
            <div className="auth-title-underline"></div>
            
            <div className="auth-roles-grid">
              {ROLES.filter(role => !role.loginOnly || isLogin).map((role, index) => (
                <button
                  key={role.id}
                  className={`auth-role-card stagger-${index + 1}`}
                  onClick={() => handleRoleSelect(role)}
                >
                  <div className="auth-role-icon">
                    {(() => {
                      const IconComponent = role.icon;
                      return typeof IconComponent === 'function' ? <IconComponent size={48} /> : <img src={role.icon} alt={role.label} />;
                    })()}
                  </div>
                  <span className="auth-role-label">{role.label}</span>
                </button>
              ))}
            </div>

            <p className="auth-tagline">All Bookings,for everyone.</p>
          </div>
        )}

        {/* Login/Signup Step */}
        {step === 'login' && selectedRole && (
          <div className="auth-form-container animate-fadeInUp">
            <button className="auth-back-btn" onClick={handleBack}>
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <line x1="19" y1="12" x2="5" y2="12" />
                <polyline points="12 19 5 12 12 5" />
              </svg>
              Back
            </button>

            <div className="auth-form-header">
              <div className="auth-selected-role">
                {(() => {
                  const IconComponent = roleData?.icon;
                  return typeof IconComponent === 'function' ? <IconComponent size={48} /> : (roleData?.icon ? <img src={roleData.icon} alt={roleData.label} /> : null);
                })()}
              </div>
              <h2 className="auth-form-title">
                {isLogin ? 'Welcome Back' : 'Create Account'}
              </h2>
              <p className="auth-form-subtitle">
                {isLogin 
                  ? `Sign in as ${roleData?.label}` 
                  : `Register as ${roleData?.label}`
                }
              </p>
            </div>

            {/* Login hints for admin/event_office */}
            {isLogin && (selectedRole.id === 'admin' || selectedRole.id === 'event_office') && (
              <div className="auth-hint">
                <strong>Demo Account:</strong> {selectedRole.id === 'admin' ? 'admin@guc.edu.eg' : 'events@guc.edu.eg'} / {selectedRole.id === 'admin' ? 'admin123' : 'events123'}
              </div>
            )}

            <form onSubmit={handleSubmit} className="auth-form">
              {/* Signup fields */}
              {!isLogin && (
                <>
                  {selectedRole.id === 'vendor' ? (
                    <>
                      <Input
                        label="Company Name"
                        name="companyName"
                        value={formData.companyName}
                        onChange={handleChange}
                        placeholder="Enter your company name"
                        required
                      />
                      <div className="auth-file-upload-group">
                        <label className="auth-file-upload-label">
                          Tax Card <span className="required-asterisk">*</span>
                        </label>
                        <div className="auth-file-upload-wrapper">
                          <input
                            type="file"
                            accept=".png,.jpg,.jpeg,image/png,image/jpeg,image/jpg"
                            onChange={(e) => {
                              const file = e.target.files?.[0];
                              if (file) {
                                handleFileUpload('taxCard', file);
                              }
                            }}
                            className="auth-file-input"
                            required
                          />
                          <div className="auth-file-upload-display">
                            {formData.taxCard ? (
                              <div className="auth-file-preview">
                                <img src={formData.taxCard} alt="Tax card preview" className="auth-file-preview-img" />
                                <span className="auth-file-preview-text">Tax card uploaded</span>
                              </div>
                            ) : (
                              <div className="auth-file-placeholder">
                                <Icons.download size={24} />
                                <span>Click to upload tax card</span>
                                <small>PNG, JPG, or JPEG (max 10MB)</small>
                              </div>
                            )}
                          </div>
                        </div>
                      </div>
                      <div className="auth-file-upload-group">
                        <label className="auth-file-upload-label">
                          Company Logo <span className="required-asterisk">*</span>
                        </label>
                        <div className="auth-file-upload-wrapper">
                          <input
                            type="file"
                            accept=".png,.jpg,.jpeg,image/png,image/jpeg,image/jpg"
                            onChange={(e) => {
                              const file = e.target.files?.[0];
                              if (file) {
                                handleFileUpload('logo', file);
                              }
                            }}
                            className="auth-file-input"
                            required
                          />
                          <div className="auth-file-upload-display">
                            {formData.logo ? (
                              <div className="auth-file-preview">
                                <img src={formData.logo} alt="Logo preview" className="auth-file-preview-img" />
                                <span className="auth-file-preview-text">Logo uploaded</span>
                              </div>
                            ) : (
                              <div className="auth-file-placeholder">
                                <Icons.download size={24} />
                                <span>Click to upload company logo</span>
                                <small>PNG, JPG, or JPEG (max 10MB)</small>
                              </div>
                            )}
                          </div>
                        </div>
                      </div>
                    </>
                  ) : (
                    <>
                      <div className="auth-form-row">
                        <Input
                          label="First Name"
                          name="firstName"
                          value={formData.firstName}
                          onChange={handleChange}
                          placeholder="First name"
                          required
                        />
                        <Input
                          label="Last Name"
                          name="lastName"
                          value={formData.lastName}
                          onChange={handleChange}
                          placeholder="Last name"
                          required
                        />
                      </div>
                      <Input
                        label="ID Number"
                        name="idNumber"
                        value={formData.idNumber}
                        onChange={handleChange}
                        placeholder="Enter your ID number"
                        required
                      />
                    </>
                  )}
                </>
              )}

              <Input
                label="Email"
                type="email"
                name="email"
                value={formData.email}
                onChange={handleChange}
                placeholder={getEmailPlaceholder()}
                error={emailError}
                required
              />

              <Input
                label="Password"
                type="password"
                name="password"
                value={formData.password}
                onChange={handleChange}
                placeholder="Enter your password"
                required
              />


              <Button
                type="submit"
                variant="primary"
                size="lg"
                fullWidth
                loading={loading}
              >
                {isLogin ? 'Sign In' : 'Create Account'}
              </Button>
            </form>

            {/* Message */}
            {message.text && (
              <div className={`auth-message auth-message-${message.type}`}>
                {message.text}
              </div>
            )}

            {/* Toggle login/signup */}
            {canSignup && (
              <p className="auth-toggle">
                {isLogin ? "Don't have an account? " : "Already have an account? "}
                <button 
                  type="button" 
                  onClick={() => {
                    setIsLogin(!isLogin);
                    setMessage({ type: '', text: '' });
                  }}
                  className="auth-toggle-btn"
                >
                  {isLogin ? 'Sign Up' : 'Sign In'}
                </button>
              </p>
            )}
          </div>
        )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default AuthPage;
