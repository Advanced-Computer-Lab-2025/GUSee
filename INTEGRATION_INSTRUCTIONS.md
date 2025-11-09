# Integration Instructions for New Features

## Overview
The new components (PaymentModal, WalletDisplay, LoyaltyPartners, VendorPollCard) have been created but need to be integrated into the EventsExplorePage to be visible.

## Quick Integration Steps

### 1. Add New Tab for Loyalty Partners & Polls

Add these imports at the top of `EventsExplorePage.jsx`:
```jsx
import WalletDisplay from '../components/WalletDisplay';
import LoyaltyPartners from '../components/LoyaltyPartners';
import VendorPollCard from '../components/VendorPollCard';
import PaymentModal from '../components/PaymentModal';
```

### 2. Add New State for Active Tab
```jsx
const [activeTab, setActiveTab] = useState("events"); // "events", "loyalty", "polls", "wallet"
```

### 3. Update Mode Toggle Section
Replace the mode toggle buttons with tabs that include the new features:
```jsx
<div style={{ display: "flex", gap: 12, justifyContent: "center", flexWrap: "wrap" }}>
  <button onClick={() => setActiveTab("events")}>🌟 Events</button>
  <button onClick={() => setActiveTab("loyalty")}>🎁 Loyalty Partners</button>
  <button onClick={() => setActiveTab("polls")}>🗳️ Vendor Polls</button>
  <button onClick={() => setActiveTab("wallet")}>💰 My Wallet</button>
</div>
```

### 4. Conditional Rendering Based on Active Tab
```jsx
{activeTab === "events" && (
  // Existing events grid code
)}

{activeTab === "loyalty" && (
  <LoyaltyPartners compact={false} />
)}

{activeTab === "polls" && (
  <div>
    {/* Fetch and display polls using VendorPollCard */}
  </div>
)}

{activeTab === "wallet" && (
  <WalletDisplay compact={false} />
)}
```

### 5. Integrate PaymentModal into Registration Flow

When a user registers for a paid event, check if payment is required and show PaymentModal:

```jsx
const submitRegistration = async (e) => {
  e?.preventDefault?.();
  if (!regEvent) return;
  
  // Check if event requires payment
  const paymentCheck = await fetch(
    `${API_ROOT}/api/payments/check/${regEvent.kind}/${regEvent.eventId}`,
    { headers: authHeaders }
  ).then(res => res.json());
  
  if (paymentCheck.paymentRequired) {
    // Show payment modal instead of direct registration
    setPaymentModalData({
      eventId: regEvent.eventId,
      eventType: regEvent.kind,
      amount: paymentCheck.amount,
      eventName: regEvent.eventName
    });
    setShowPaymentModal(true);
  } else {
    // Proceed with free registration
    // ... existing registration code
  }
};
```

## Alternative: Create Separate Pages

Instead of tabs, you could create separate pages:
- `/events` - EventsExplorePage (existing)
- `/loyalty` - LoyaltyPartnersPage (new)
- `/polls` - VendorPollsPage (new)
- `/wallet` - WalletPage (new)

Then add navigation links in the dashboard.

## Testing the Integration

1. **Loyalty Partners:**
   - Create a partner via API (admin/event office)
   - View in Loyalty tab
   - Filter by category
   - Search for partners

2. **Vendor Polls:**
   - Create a poll via API (admin/event office)
   - View in Polls tab
   - Vote for vendors
   - See results

3. **Wallet:**
   - View wallet balance
   - See transaction history
   - Admin can add funds

4. **Payment:**
   - Register for paid event
   - Payment modal appears
   - Choose wallet/card payment
   - Complete payment

## Next Steps

Choose one of these approaches:
1. **Quick Integration** - Add tabs to EventsExplorePage (recommended for demo)
2. **Separate Pages** - Create dedicated pages for each feature (better for production)
3. **Dashboard Widgets** - Add components to user dashboards

Would you like me to implement one of these approaches?
