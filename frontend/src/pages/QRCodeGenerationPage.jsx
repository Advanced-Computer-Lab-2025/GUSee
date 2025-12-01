import React, { useState, useEffect } from 'react';
import { Card, Button, Input, Select } from '../components/ui';
import { qrCodeAPI, eventAPI } from '../services/api';
import { Icons } from '../utils/icons';
import './QRCodeGenerationPage.css';

const QRCodeGenerationPage = () => {
  const [bazaars, setBazaars] = useState([]);
  const [selectedBazaar, setSelectedBazaar] = useState('');
  const [visitorInfo, setVisitorInfo] = useState({
    visitorName: '',
    visitorEmail: '',
    visitorPhone: ''
  });
  const [generatedQR, setGeneratedQR] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState({ type: '', text: '' });

  useEffect(() => {
    fetchBazaars();
  }, []);

  const fetchBazaars = async () => {
    try {
      setLoading(true);
      const response = await eventAPI.getAllEvents();
      if (response.success) {
        // Filter only bazaars
        const bazaarList = (response.events || []).filter(event => event.type === 'bazaar');
        setBazaars(bazaarList);
      }
    } catch (err) {
      console.error('Error fetching bazaars:', err);
      setError(err.message || 'Failed to fetch bazaars');
    } finally {
      setLoading(false);
    }
  };

  const handleChange = (e) => {
    const { name, value } = e.target;
    setVisitorInfo(prev => ({
      ...prev,
      [name]: value
    }));
    // Clear messages when user types
    if (message.text) {
      setMessage({ type: '', text: '' });
    }
    if (error) {
      setError('');
    }
  };

  const handleBazaarChange = (e) => {
    setSelectedBazaar(e.target.value);
    setGeneratedQR(null);
    setMessage({ type: '', text: '' });
    setError('');
  };

  const validateForm = () => {
    if (!selectedBazaar) {
      setError('Please select a bazaar');
      return false;
    }
    if (!visitorInfo.visitorName.trim()) {
      setError('Visitor name is required');
      return false;
    }
    if (!visitorInfo.visitorEmail.trim()) {
      setError('Visitor email is required');
      return false;
    }
    // Basic email validation
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(visitorInfo.visitorEmail)) {
      setError('Please enter a valid email address');
      return false;
    }
    return true;
  };

  const handleGenerate = async (e) => {
    e.preventDefault();

    if (!validateForm()) {
      return;
    }

    try {
      setLoading(true);
      setError('');
      setMessage({ type: '', text: '' });
      setGeneratedQR(null);

      const response = await qrCodeAPI.generateQRCode(selectedBazaar, {
        visitorName: visitorInfo.visitorName.trim(),
        visitorEmail: visitorInfo.visitorEmail.trim().toLowerCase(),
        visitorPhone: visitorInfo.visitorPhone.trim() || undefined
      });

      if (response.success) {
        setGeneratedQR({
          qrCode: response.qrCode,
          visitorInfo: response.visitorInfo
        });
        setMessage({
          type: 'success',
          text: 'QR code generated successfully!'
        });
        // Reset form
        setVisitorInfo({
          visitorName: '',
          visitorEmail: '',
          visitorPhone: ''
        });
      } else {
        setError(response.message || 'Failed to generate QR code');
      }
    } catch (err) {
      console.error('Error generating QR code:', err);
      setError(err.message || 'Failed to generate QR code');
    } finally {
      setLoading(false);
    }
  };

  const handleDownload = () => {
    if (!generatedQR) return;

    const link = document.createElement('a');
    link.href = generatedQR.qrCode;
    link.download = `QR_Code_${generatedQR.visitorInfo.name.replace(/\s+/g, '_')}_${generatedQR.visitorInfo.bazaarName.replace(/\s+/g, '_')}.png`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const formatDate = (dateString) => {
    if (!dateString) return 'N/A';
    const date = new Date(dateString);
    return date.toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  return (
    <div className="qrcode-generation-page">
      <div className="page-header">
        <h1>Generate QR Code for External Visitors</h1>
        <p>Generate QR codes for external visitors to bazaars and career fairs</p>
      </div>

      <div className="qrcode-content-grid">
        {/* Form Section */}
        <Card variant="default" padding="lg" className="form-card">
          <Card.Header>
            <Card.Title>Visitor Information</Card.Title>
            <Card.Description>
              Enter visitor details to generate a QR code
            </Card.Description>
          </Card.Header>

          <Card.Content>
            <form onSubmit={handleGenerate} className="qrcode-form">
              <div className="form-group">
                <label className="input-label">Select Bazaar</label>
                <Select
                  value={selectedBazaar}
                  onChange={handleBazaarChange}
                  options={[
                    { value: '', label: 'Select a bazaar...' },
                    ...bazaars.map(bazaar => ({
                      value: bazaar.id || bazaar._id,
                      label: `${bazaar.name} - ${formatDate(bazaar.startDate)}`
                    }))
                  ]}
                  required
                />
              </div>

              <Input
                label="Visitor Name"
                name="visitorName"
                value={visitorInfo.visitorName}
                onChange={handleChange}
                placeholder="Enter visitor's full name"
                required
              />

              <Input
                label="Visitor Email"
                name="visitorEmail"
                type="email"
                value={visitorInfo.visitorEmail}
                onChange={handleChange}
                placeholder="visitor@example.com"
                required
              />

              <Input
                label="Visitor Phone (Optional)"
                name="visitorPhone"
                type="tel"
                value={visitorInfo.visitorPhone}
                onChange={handleChange}
                placeholder="+1234567890"
              />

              {error && (
                <div className="form-message form-message-error">
                  <Icons.error size={16} style={{ marginRight: '0.5rem' }} />
                  {error}
                </div>
              )}

              {message.text && (
                <div className={`form-message form-message-${message.type}`}>
                  <Icons.check size={16} style={{ marginRight: '0.5rem' }} />
                  {message.text}
                </div>
              )}

              <Button
                type="submit"
                variant="primary"
                size="lg"
                fullWidth
                loading={loading}
                disabled={loading || !selectedBazaar}
              >
                <Icons.document size={16} style={{ marginRight: '0.5rem' }} />
                Generate QR Code
              </Button>
            </form>
          </Card.Content>
        </Card>

        {/* QR Code Display Section */}
        {generatedQR && (
          <Card variant="default" padding="lg" className="qrcode-display-card">
            <Card.Header>
              <Card.Title>Generated QR Code</Card.Title>
              <Card.Description>
                QR code for external visitor
              </Card.Description>
            </Card.Header>

            <Card.Content>
              <div className="qrcode-display">
                <div className="qrcode-image-container">
                  <img 
                    src={generatedQR.qrCode} 
                    alt="QR Code" 
                    className="qrcode-image"
                  />
                </div>

                <div className="visitor-info">
                  <div className="info-row">
                    <strong>Visitor Name:</strong>
                    <span>{generatedQR.visitorInfo.name}</span>
                  </div>
                  <div className="info-row">
                    <strong>Email:</strong>
                    <span>{generatedQR.visitorInfo.email}</span>
                  </div>
                  {generatedQR.visitorInfo.phone && (
                    <div className="info-row">
                      <strong>Phone:</strong>
                      <span>{generatedQR.visitorInfo.phone}</span>
                    </div>
                  )}
                  <div className="info-row">
                    <strong>Bazaar:</strong>
                    <span>{generatedQR.visitorInfo.bazaarName}</span>
                  </div>
                </div>

                <Button
                  variant="secondary"
                  size="lg"
                  fullWidth
                  onClick={handleDownload}
                >
                  <Icons.download size={16} style={{ marginRight: '0.5rem' }} />
                  Download QR Code
                </Button>
              </div>
            </Card.Content>
          </Card>
        )}

        {!generatedQR && (
          <Card variant="default" padding="lg" className="qrcode-placeholder-card">
            <Card.Content>
              <div className="placeholder-content">
                <Icons.document size={64} style={{ opacity: 0.3, marginBottom: '1rem' }} />
                <p style={{ color: '#666', textAlign: 'center' }}>
                  Fill in the form and click "Generate QR Code" to create a QR code for an external visitor.
                </p>
              </div>
            </Card.Content>
          </Card>
        )}
      </div>
    </div>
  );
};

export default QRCodeGenerationPage;

