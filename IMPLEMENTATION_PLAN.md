# Comprehensive Implementation Plan for Requirements Fixes

## Phase 1: HIGH PRIORITY - Core Functionality Fixes

### 1.1 Payment System (Req 25, 26, 28, 29, 64, 65, 66)
**Status**: Payment controller exists but needs frontend integration
**Files to modify**:
- `frontend/src/services/api.js` - Add payment API methods
- `frontend/src/components/PaymentModal.jsx` - Enhance payment modal
- `frontend/src/pages/WalletPage.jsx` - Add wallet top-up UI
- `backend/server/controllers/paymentController.js` - Already implemented

**Tasks**:
- [x] Backend payment controller reviewed
- [ ] Add payment API methods to frontend
- [ ] Create/enhance PaymentModal for workshops and trips
- [ ] Add payment receipt generation
- [ ] Test wallet payment flow
- [ ] Test Stripe payment flow
- [ ] Add cancellation with refund logic

### 1.2 Notification System (Req 57, 58, 39, 44, 73, 74, 87)
**Status**: Backend exists, frontend partially implemented
**Files to modify**:
- `frontend/src/pages/StudentDashboard.jsx` - Add NotificationBell
- `frontend/src/pages/StaffDashboard.jsx` - Add NotificationBell
- `frontend/src/pages/TADashboard.jsx` - Add NotificationBell
- `frontend/src/components/NotificationBell.jsx` - Fix functionality
- `backend/server/controllers/notificationController.js` - Verify implementation

**Tasks**:
- [ ] Add NotificationBell to Student/Staff/TA dashboards
- [ ] Fix NotificationBell functionality in Events Office/Professor
- [ ] Implement workshop submission notifications
- [ ] Implement loyalty program notifications
- [ ] Implement gym session cancellation notifications
- [ ] Test notification delivery

### 1.3 Vendor Bazaar & Applications (Req 60, 61, 62, 63)
**Status**: Backend exists, frontend has rendering issues
**Files to modify**:
- `frontend/src/pages/VendorDashboard.jsx` - Fix bazaar viewing
- `frontend/src/services/api.js` - Fix vendor API calls
- `backend/server/controllers/vendorController.js` - Verify endpoints

**Tasks**:
- [ ] Debug vendor bazaar viewing error
- [ ] Fix bazaar application submission
- [ ] Fix booth application state persistence
- [ ] Add email notifications for applications
- [ ] Test vendor payment flow

### 1.4 Attendance Reports (Req 52, 53)
**Status**: Component exists but has errors
**Files to modify**:
- `frontend/src/components/AttendanceReport.jsx` - Fix errors
- `backend/server/controllers/reportController.js` - Verify implementation

**Tasks**:
- [ ] Debug attendance report errors
- [ ] Fix filtering functionality
- [ ] Test in both Events Office and Admin dashboards

### 1.5 Role Selection - TA (Req 50)
**Status**: TA already exists in RoleSelectionModal
**Tasks**:
- [x] Verified TA is in role list
- [ ] Test role restriction functionality

## Phase 2: MEDIUM PRIORITY - Important Features

### 2.1 Search Filters (Req 13, 14)
**Status**: EventSearch exists but missing filters
**Files to modify**:
- `frontend/src/components/EventSearch.jsx` - Add professor/location filters
- `frontend/src/pages/EventOfficeDashboard.jsx` - Integrate search

**Tasks**:
- [ ] Add professor name filter to EventSearch
- [ ] Add location filter to EventSearch
- [ ] Add event name specific filter
- [ ] Make filters more visible in Events Office

### 2.2 Workshop Deletion (Req 48)
**Status**: Delete works for most events but not workshops
**Files to modify**:
- `backend/server/controllers/eventController.js` - Fix workshop deletion
- `frontend/src/components/WorkshopManagement.jsx` - Add delete button

**Tasks**:
- [ ] Enable workshop deletion with proper validation
- [ ] Test deletion restrictions (no registrations, not started)

### 2.3 Participant List View (Req 36)
**Status**: Missing
**Files to modify**:
- `frontend/src/pages/ProfessorDashboard.jsx` - Add participant view
- `frontend/src/pages/EventOfficeDashboard.jsx` - Add participant view
- `backend/server/controllers/workshopController.js` - Add endpoint

**Tasks**:
- [ ] Create participant list component
- [ ] Add backend endpoint for workshop participants
- [ ] Display participant count and list

### 2.4 Vendor Polls Rendering (Req 82, 83)
**Status**: Polls created but don't render
**Files to modify**:
- `frontend/src/pages/VendorPollsPage.jsx` - Fix rendering
- `frontend/src/components/VendorPollCard.jsx` - Debug display

**Tasks**:
- [ ] Debug poll rendering issue
- [ ] Fix poll display after creation
- [ ] Test voting functionality

### 2.5 Document Download (Req 76)
**Status**: Can view but not download
**Files to modify**:
- `frontend/src/components/VendorApplicationsList.jsx` - Add download button
- `backend/server/controllers/vendorController.js` - Add download endpoint

**Tasks**:
- [ ] Add download functionality for uploaded documents
- [ ] Test document download

### 2.6 Certificate Generation (Req 30)
**Status**: Missing
**Files to modify**:
- `backend/server/controllers/workshopController.js` - Add certificate generation
- `backend/server/utils/emailService.js` - Add certificate email

**Tasks**:
- [ ] Implement certificate generation logic
- [ ] Send certificate via email after workshop completion
- [ ] Test certificate delivery

## Phase 3: LOW PRIORITY - Nice to Have

### 3.1 Calendar Views (Req 80, 81)
**Status**: Only in Events Office
**Files to modify**:
- `frontend/src/pages/StudentDashboard.jsx` - Add calendar view
- `frontend/src/pages/StaffDashboard.jsx` - Add calendar view
- `frontend/src/pages/TADashboard.jsx` - Add calendar view
- `frontend/src/pages/GymPage.jsx` - Add gym schedule calendar

**Tasks**:
- [ ] Create reusable calendar component
- [ ] Add calendar view to all dashboards
- [ ] Add gym schedule calendar view

### 3.2 Remove Archive Button from Conferences (Req 49)
**Status**: Button exists but should be removed
**Files to modify**:
- `frontend/src/components/ConferenceManagement.jsx` - Remove archive button

**Tasks**:
- [ ] Remove archive button from conference cards
- [ ] Test conference management

### 3.3 Workshop Status Display (Req 43)
**Status**: Needs improvement
**Files to modify**:
- `frontend/src/pages/ProfessorDashboard.jsx` - Enhance status display
- `frontend/src/components/ProfessorWorkshopsList.jsx` - Show revision notes

**Tasks**:
- [ ] Display workshop status clearly
- [ ] Show requested edits/revision notes prominently
- [ ] Test status updates

### 3.4 Cancellation Logic (Req 67)
**Status**: Backend exists, needs frontend
**Files to modify**:
- `frontend/src/pages/VendorDashboard.jsx` - Add cancellation UI

**Tasks**:
- [ ] Add vendor cancellation UI
- [ ] Test cancellation restrictions (only if not paid)

## Testing Checklist

### Payment System Testing
- [ ] Workshop payment with wallet
- [ ] Workshop payment with card
- [ ] Trip payment with wallet
- [ ] Trip payment with card
- [ ] Mixed payment (wallet + card)
- [ ] Payment receipt generation
- [ ] Wallet top-up
- [ ] Cancellation with refund (2+ weeks before)
- [ ] Cancellation rejection (< 2 weeks before)

### Notification System Testing
- [ ] Notifications appear in Student dashboard
- [ ] Notifications appear in Staff dashboard
- [ ] Notifications appear in TA dashboard
- [ ] Notifications work in Events Office
- [ ] Notifications work in Professor dashboard
- [ ] Workshop submission notifications
- [ ] Event reminders (1 day before)
- [ ] Loyalty program notifications
- [ ] Gym session cancellation notifications

### Vendor System Testing
- [ ] View upcoming bazaars
- [ ] Apply to bazaar
- [ ] Apply for booth
- [ ] Applications persist on reload
- [ ] Email notifications sent
- [ ] Payment for participation fees
- [ ] Payment receipt and QR code
- [ ] Cancellation (if not paid)

### Reports Testing
- [ ] Attendance report in Events Office
- [ ] Attendance report in Admin
- [ ] Filter attendance by event type
- [ ] Filter attendance by date range
- [ ] Sales report in Events Office
- [ ] Sales report in Admin
- [ ] Sort sales by revenue

### Search & Filters Testing
- [ ] Search by event name
- [ ] Search by professor name
- [ ] Search by location
- [ ] Filter by event type
- [ ] Filter by date range
- [ ] Combined filters

### Event Management Testing
- [ ] Delete bazaar (no registrations)
- [ ] Delete trip (no registrations)
- [ ] Delete workshop (no registrations, not approved)
- [ ] Delete conference (no registrations)
- [ ] Delete gym session
- [ ] Archive events after completion
- [ ] View ratings and comments on all events
- [ ] Export registrations

### Role & Access Testing
- [ ] Restrict events to specific roles (including TA)
- [ ] Verify role-based access
- [ ] Test TA access to restricted events

## Implementation Order

1. **Week 1**: Payment System + Notifications
2. **Week 2**: Vendor Features + Attendance Reports
3. **Week 3**: Search Filters + Workshop Management
4. **Week 4**: Participant Lists + Polls + Documents
5. **Week 5**: Calendar Views + Polish + Testing
6. **Week 6**: Final Testing + Bug Fixes

## Notes
- All backend controllers appear to be implemented
- Main issues are in frontend integration and UI
- Focus on connecting existing backend to frontend
- Test thoroughly after each fix
