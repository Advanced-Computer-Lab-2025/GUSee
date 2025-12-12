import React from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Card, Button } from '../components/ui';
import { Icons } from '../utils/icons';
import NotificationsPanel from '../components/notifications/NotificationsPanel';
import './VendorHomePage.css';

const VendorHomePage = () => {
  const navigate = useNavigate();
  const { t } = useTranslation();

  return (
    <div className="vendor-home-page">
      <NotificationsPanel />
      <div className="action-cards">
        <Card
          variant="default"
          padding="lg"
          className="action-card"
          onClick={() => navigate('/vendor/upcoming-bazaars')}
        >
          <div className="card-icon-wrapper">
            <Icons.bazaar size={48} />
          </div>
          <h3>{t('vendor.home.viewBazaars')}</h3>
          <p>{t('vendor.home.browseAndApply')}</p>
          <Button variant="primary" fullWidth style={{ marginTop: '1rem' }}>
            {t('vendor.home.viewBazaarsButton')}
          </Button>
        </Card>
      </div>
    </div>
  );
};

export default VendorHomePage;

