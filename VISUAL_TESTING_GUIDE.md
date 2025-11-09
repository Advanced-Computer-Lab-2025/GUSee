# Visual Testing Guide - Favorites & Filters

## 🎯 Quick Testing Checklist

### Prerequisites
- ✅ Backend running on `http://localhost:4000`
- ✅ Frontend running on `http://localhost:5174`
- ✅ User logged in with valid session

---

## 1️⃣ Test Favorites Functionality

### Step 1: View All Events
1. Open browser to `http://localhost:5174`
2. Navigate to Events Explore Page
3. You should see three tabs at the top:
   - 🌟 **All Events** (default)
   - 📋 **My Registered**
   - ❤️ **My Favorites** (NEW!)

### Step 2: Add Event to Favorites
1. Scroll through the event cards
2. Each card should have action buttons at the bottom
3. Look for the **"🤍 Favorite"** button
4. Click it on any event
5. **Expected Result**:
   - Alert: "Added to favorites!"
   - Button changes to **"❤️ Favorited"**
   - Button color changes to red/pink

### Step 3: View Favorites List
1. Click the **"❤️ My Favorites"** tab at the top
2. **Expected Result**:
   - Only favorited events are displayed
   - Each event still shows **"❤️ Favorited"** button

### Step 4: Remove from Favorites
1. While in "My Favorites" view
2. Click **"❤️ Favorited"** button on any event
3. **Expected Result**:
   - Alert: "Removed from favorites!"
   - Event disappears from the list
   - If you go back to "All Events", button shows **"🤍 Favorite"** again

### Step 5: Test Multiple Event Types
1. Go back to **"🌟 All Events"**
2. Favorite different event types:
   - 🎪 Bazaar
   - ✈️ Trip
   - 📚 Workshop
   - 🎤 Conference
   - 💪 Gym Session
3. Go to **"❤️ My Favorites"**
4. **Expected Result**: All favorited events appear regardless of type

---

## 2️⃣ Test Filter Functionality

### Test Search Filter
1. Go to **"🌟 All Events"** tab
2. Find the search input box at the top
3. Type an event name (e.g., "Workshop")
4. **Expected Result**: Only events matching the search appear

### Test Event Type Filter
1. Find the "Event Type" dropdown
2. Select a specific type (e.g., "Workshop")
3. **Expected Result**: Only workshops are displayed

### Test Professor Filter
1. Find the "Professor" input field
2. Type a professor name
3. **Expected Result**: Only events by that professor appear

### Test Location Filter
1. Find the "Location" input field
2. Type a location (e.g., "GUC Cairo")
3. **Expected Result**: Only events at that location appear

### Test Date Range Filter
1. Find the "Date From" and "Date To" inputs
2. Select a date range
3. **Expected Result**: Only events within that date range appear

### Test Rating Filter
1. Find the "Minimum Rating" selector
2. Select a rating (e.g., 4 stars)
3. **Expected Result**: Only events with rating ≥ 4 appear

### Test Combined Filters
1. Apply multiple filters at once:
   - Search: "Workshop"
   - Type: "Workshop"
   - Location: "GUC Cairo"
2. **Expected Result**: Results match ALL criteria

### Test Sort Order
1. Find the "Sort By" dropdown
2. Try different options:
   - Date (Ascending)
   - Date (Descending)
3. **Expected Result**: Events reorder accordingly

---

## 3️⃣ Test UI/UX Elements

### Event Card Visual Check
Each event card should display:
- ✅ Event name and type badge
- ✅ Location and date information
- ✅ Description
- ✅ Rating stars (if rated)
- ✅ Action buttons:
  - **⭐ Rate** (for past events)
  - **💬 Comment** (for past events)
  - **🤍 Favorite / ❤️ Favorited** (always visible)
  - **Register Now** (for workshops/trips)

### Button States
- **Favorite button** should change appearance when:
  - Not favorited: Light pink background, "🤍 Favorite"
  - Favorited: Darker pink background, "❤️ Favorited"
- Hover effects should work smoothly

### Loading States
- When switching tabs, you might see a loading spinner
- When favoriting/unfavoriting, button should be disabled briefly

---

## 4️⃣ Test Error Scenarios

### Test Without Login
1. Logout (if logged in)
2. Try to access Events Explore Page
3. **Expected Result**: Redirect to login or show error

### Test Invalid Event
1. Try to favorite an event that doesn't exist (via API)
2. **Expected Result**: Error message displayed

### Test Duplicate Favorite
1. Favorite an event
2. Try to favorite it again (via API)
3. **Expected Result**: Should handle gracefully (already favorited)

---

## 5️⃣ Test Persistence

### Test Session Persistence
1. Favorite several events
2. Refresh the page (F5)
3. **Expected Result**: 
   - Favorites are still marked with ❤️
   - "My Favorites" tab still shows all favorited events

### Test Cross-Tab Sync
1. Open the app in two browser tabs
2. Favorite an event in Tab 1
3. Refresh Tab 2
4. **Expected Result**: Favorite appears in Tab 2

---

## 6️⃣ Test Different User Roles

### Test as Student
1. Login as student
2. Verify can favorite all event types
3. Verify can view favorites

### Test as Professor
1. Login as professor
2. Verify can favorite events
3. Verify can view favorites

### Test as Admin
1. Login as admin
2. Verify can favorite events
3. Verify can view favorites

---

## 🐛 Common Issues to Check

### If Favorites Don't Save:
- Check browser console for errors
- Verify backend is running
- Check session ID is valid
- Verify User model has favorites field

### If Favorite Button Doesn't Appear:
- Check event card has `onToggleFavorite` prop
- Verify `isFavorited` prop is passed correctly
- Check browser console for React errors

### If Filters Don't Work:
- Verify backend filter endpoint is working
- Check network tab for API calls
- Verify filter parameters are being sent

### If UI Looks Broken:
- Check for CSS conflicts
- Verify all styles are applied
- Check browser console for errors

---

## 📊 Expected Behavior Summary

| Action | Expected Result |
|--------|----------------|
| Click "🤍 Favorite" | Button changes to "❤️ Favorited", alert shown |
| Click "❤️ Favorited" | Button changes to "🤍 Favorite", alert shown |
| Click "My Favorites" tab | Shows only favorited events |
| Apply search filter | Results filtered by search term |
| Apply type filter | Results filtered by event type |
| Apply location filter | Results filtered by location |
| Apply date filter | Results filtered by date range |
| Refresh page | Favorites persist |
| Logout and login | Favorites persist |

---

## ✅ Testing Complete Checklist

- [ ] Can add events to favorites
- [ ] Can remove events from favorites
- [ ] Can view favorites list
- [ ] Favorites persist after refresh
- [ ] Favorite button shows correct state
- [ ] Search filter works
- [ ] Type filter works
- [ ] Professor filter works
- [ ] Location filter works
- [ ] Date range filter works
- [ ] Rating filter works
- [ ] Sort order works
- [ ] Combined filters work
- [ ] UI looks correct
- [ ] No console errors
- [ ] Works for all user roles

---

## 🎉 Success Criteria

The implementation is successful if:
1. ✅ All checklist items pass
2. ✅ No console errors
3. ✅ UI is responsive and smooth
4. ✅ Favorites persist across sessions
5. ✅ Filters work correctly
6. ✅ Works for all user roles

---

## 📞 Need Help?

If you encounter issues:
1. Check browser console for errors
2. Check network tab for failed API calls
3. Verify backend logs for errors
4. Review the implementation files:
   - `backend/server/controllers/favoritesController.js`
   - `backend/server/routes/secureEventRoutes.js`
   - `frontend/src/pages/EventsExplorePage.jsx`

---

**Happy Testing! 🚀**
