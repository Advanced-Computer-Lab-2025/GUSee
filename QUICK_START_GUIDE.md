# 🚀 Quick Start Guide - New Features

## 📦 Installation (5 minutes)

### Step 1: Install Dependencies
```bash
# Backend
cd backend
npm install stripe uuid

# Frontend (already has everything needed)
cd ../frontend
npm install
```

### Step 2: Configure Stripe (Optional for testing)
Add to `backend/.env`:
```env
STRIPE_SECRET_KEY=sk_test_51234567890abcdef
STRIPE_PUBLISHABLE_KEY=pk_test_51234567890abcdef
```

**Note:** The system works without Stripe keys for demo purposes!

### Step 3: Start Servers
```bash
# Terminal 1 - Backend
cd backend
npm start

# Terminal 2 - Frontend
cd frontend
npm run dev
```

---

## 🎯 Quick Test Scenarios

### Test 1: Payment System (2 minutes)

1. **Add Wallet Funds (Admin):**
   ```bash
   curl -X POST http://localhost:4000/api/payments/wallet/add-funds \
     -H "Content-Type: application/json" \
     -H "Authorization: Session YOUR_SESSION_ID" \
     -d '{
       "userId": "YOUR_USER_ID",
       "amount": 100
     }'
   ```

2. **Register for Paid Event:**
   - Go to Events Explorer
   - Find a workshop/trip with a price
   - Click "Register Now"
   - Complete payment using wallet or card

3. **View Wallet:**
   - Check wallet balance
   - View payment history

### Test 2: Loyalty Partners (2 minutes)

1. **Create Partner (Admin):**
   ```bash
   curl -X POST http://localhost:4000/api/loyalty/partners \
     -H "Content-Type: application/json" \
     -H "Authorization: Session YOUR_SESSION_ID" \
     -d '{
       "name": "Campus Cafe",
       "description": "Best coffee on campus",
       "category": "restaurant",
       "discount": "15% off all drinks",
       "location": "Building A, Ground Floor"
     }'
   ```

2. **View Partners:**
   - Navigate to Loyalty Partners section
   - Browse by category
   - Click on a partner to see details

### Test 3: Vendor Voting (2 minutes)

1. **Create Poll (Admin):**
   ```bash
   curl -X POST http://localhost:4000/api/polls \
     -H "Content-Type: application/json" \
     -H "Authorization: Session YOUR_SESSION_ID" \
     -d '{
       "title": "Choose Food Vendors",
       "description": "Vote for your favorite food vendors",
       "vendors": [
         {
           "vendorId": "VENDOR_ID_1",
           "description": "Amazing burgers"
         },
         {
           "vendorId": "VENDOR_ID_2",
           "description": "Fresh sushi"
         }
       ],
       "endDate": "2025-12-31",
       "maxVotesPerUser": 2
     }'
   ```

2. **Vote:**
   - View active polls
   - Vote for your preferred vendor
   - View results

---

## 🎨 UI Components Available

### 1. PaymentModal
Shows payment interface with wallet and card options.

### 2. WalletDisplay
Shows wallet balance and transaction history.

### 3. LoyaltyPartners
Displays all loyalty program partners with filtering.

### 4. VendorPollCard
Shows vendor polls with voting interface.

---

## 📱 Where to Find Features

### For Students/Staff/TA/Professors:

1. **Payments:**
   - Triggered when registering for paid events
   - Wallet visible in dashboard (add WalletDisplay component)

2. **Loyalty Partners:**
   - Add LoyaltyPartners component to dashboard
   - Or create dedicated page

3. **Vendor Polls:**
   - Add VendorPollCard to Events Explorer
   - Or create dedicated voting page

4. **Gym Sessions:**
   - Already in Gym page
   - Now supports payment if session has fee

---

## 🔧 Integration Examples

### Add Wallet to Dashboard
```jsx
import WalletDisplay from './components/WalletDisplay';

function StudentDashboard() {
  return (
    <div>
      {/* Existing content */}
      <WalletDisplay compact={false} />
    </div>
  );
}
```

### Add Loyalty Partners Section
```jsx
import LoyaltyPartners from './components/LoyaltyPartners';

function EventsExplorePage() {
  return (
    <div>
      {/* Existing content */}
      <LoyaltyPartners compact={false} />
    </div>
  );
}
```

### Add Vendor Polls
```jsx
import VendorPollCard from './components/VendorPollCard';
import { useState, useEffect } from 'react';

function VotingPage() {
  const [polls, setPolls] = useState([]);

  useEffect(() => {
    fetchActivePolls();
  }, []);

  const fetchActivePolls = async () => {
    const res = await fetch('http://localhost:4000/api/polls/active', {
      headers: authHeaders
    });
    const data = await res.json();
    setPolls(data.polls);
  };

  return (
    <div>
      {polls.map(poll => (
        <VendorPollCard 
          key={poll._id} 
          poll={poll}
          onVoteSuccess={fetchActivePolls}
        />
      ))}
    </div>
  );
}
```

---

## 🎯 Key Features Summary

### ✅ Payment System
- Wallet balance for users
- Stripe card payments
- Mixed payments (wallet + card)
- Payment history tracking
- Beautiful payment UI

### ✅ Loyalty Program
- Partner management
- Category filtering
- Automatic notifications
- Discount tracking
- Validity periods

### ✅ Vendor Voting
- Create polls
- Vote for vendors
- Vote limits
- Real-time results
- Poll management

### ✅ Session Registration
- Register for gym sessions
- Payment integration
- Attendance tracking

---

## 📊 Admin Functions

### Add Funds to Wallet
```javascript
POST /api/payments/wallet/add-funds
{
  "userId": "user_id",
  "amount": 100
}
```

### Create Loyalty Partner
```javascript
POST /api/loyalty/partners
{
  "name": "Partner Name",
  "description": "Description",
  "category": "restaurant",
  "discount": "20% off",
  "location": "Location"
}
```

### Create Vendor Poll
```javascript
POST /api/polls
{
  "title": "Poll Title",
  "description": "Description",
  "vendors": [...],
  "endDate": "2025-12-31",
  "maxVotesPerUser": 2
}
```

---

## 🐛 Common Issues

### Issue: "Payment service not configured"
**Fix:** Add STRIPE_SECRET_KEY to .env (or ignore for demo)

### Issue: Cannot vote
**Fix:** Check if poll is active and not expired

### Issue: Wallet balance not showing
**Fix:** Add funds using admin endpoint first

---

## 📞 Need Help?

Check these files:
- `IMPLEMENTATION_COMPLETE.md` - Full documentation
- `PAYMENT_AND_FEATURES_IMPLEMENTATION.md` - Technical details
- Component files for usage examples

---

## 🎉 You're Ready!

All features are implemented and ready to use. Start testing and integrating into your application!

**Happy Coding! 🚀**
