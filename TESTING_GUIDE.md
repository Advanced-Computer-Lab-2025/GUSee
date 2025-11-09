# Testing Guide - Ratings and Comments Feature

## Prerequisites

1. **Backend Server Running**: `cd backend && npm start` (Port 4000)
2. **Frontend Server Running**: `cd frontend && npm run dev` (Port 5174)
3. **MongoDB Connected**: Ensure database connection is active
4. **User Account**: Have a valid user account with session ID

## Manual Testing Checklist

### Phase 1: Backend API Testing

#### Setup
1. Get a valid session ID by logging in through the frontend
2. Find event IDs from the database or create test events
3. Use Postman, curl, or the provided test script

#### Test Cases

##### ✅ Test 1: Mark Attendance
```bash
curl -X POST "http://localhost:4000/api/secure/events/workshop/EVENT_ID/attend" \
  -H "Authorization: Session YOUR_SESSION_ID" \
  -H "Content-Type: application/json"
```
**Expected Result**: Success message, user added to attendees

##### ✅ Test 2: Rate Event (First Time)
```bash
curl -X POST "http://localhost:4000/api/secure/events/workshop/EVENT_ID/rate" \
  -H "Authorization: Session YOUR_SESSION_ID" \
  -H "Content-Type: application/json" \
  -d '{"rating": 5, "comment": "Great event!"}'
```
**Expected Result**: Rating added, averageRating calculated

##### ✅ Test 3: Update Rating
```bash
curl -X POST "http://localhost:4000/api/secure/events/workshop/EVENT_ID/rate" \
  -H "Authorization: Session YOUR_SESSION_ID" \
  -H "Content-Type: application/json" \
  -d '{"rating": 4, "comment": "Updated review"}'
```
**Expected Result**: Rating updated, averageRating recalculated

##### ✅ Test 4: Add Comment
```bash
curl -X POST "http://localhost:4000/api/secure/events/workshop/EVENT_ID/comment" \
  -H "Authorization: Session YOUR_SESSION_ID" \
  -H "Content-Type: application/json" \
  -d '{"comment": "This was amazing!"}'
```
**Expected Result**: Comment added, totalComments incremented

##### ✅ Test 5: Get User's Rating
```bash
curl -X GET "http://localhost:4000/api/secure/events/workshop/EVENT_ID/my-rating" \
  -H "Authorization: Session YOUR_SESSION_ID"
```
**Expected Result**: User's rating data with hasAttended and hasRated flags

##### ✅ Test 6: Get All Reviews
```bash
curl -X GET "http://localhost:4000/api/secure/events/workshop/EVENT_ID/reviews" \
  -H "Authorization: Session YOUR_SESSION_ID"
```
**Expected Result**: All ratings and comments for the event

##### ✅ Test 7: Error - Rate Without Attendance
```bash
curl -X POST "http://localhost:4000/api/secure/events/workshop/NEW_EVENT_ID/rate" \
  -H "Authorization: Session YOUR_SESSION_ID" \
  -H "Content-Type: application/json" \
  -d '{"rating": 5}'
```
**Expected Result**: Error 403 - "You can only rate events you have attended"

##### ✅ Test 8: Error - Invalid Rating
```bash
curl -X POST "http://localhost:4000/api/secure/events/workshop/EVENT_ID/rate" \
  -H "Authorization: Session YOUR_SESSION_ID" \
  -H "Content-Type: application/json" \
  -d '{"rating": 6}'
```
**Expected Result**: Error 400 - "Rating must be between 1 and 5"

##### ✅ Test 9: Test All Event Types
Repeat tests 1-6 for each event type:
- `workshop`
- `trip`
- `bazaar`
- `conference`
- `gymSession`

### Phase 2: Frontend UI Testing

#### Setup
1. Open browser to `http://localhost:5174`
2. Log in with a valid account
3. Navigate to Events Explorer page

#### Test Cases

##### ✅ Test 1: View Events with Ratings
1. Navigate to Events Explorer
2. Look for events with ratings displayed
3. **Verify**: 
   - Star rating visible on cards
   - Average rating number shown
   - Total ratings count displayed
   - Comment count visible (if any)

##### ✅ Test 2: View All Reviews
1. Find an event with ratings/comments
2. Click "📊 View All" button
3. **Verify**:
   - Modal opens with event name
   - Overall rating displayed (if any)
   - Tabs show: "⭐ Ratings" and "💬 Comments"
   - Ratings list shows user IDs, stars, timestamps, and review text
   - Comments list shows user IDs, timestamps, and comment text
   - Empty states show friendly messages

##### ✅ Test 3: Rate Event (Past Event)
1. Find a past event (event that has ended)
2. Click "⭐ Rate" button
3. **Verify**:
   - Modal opens
   - If not attended: Shows "Attendance Required" message with "Mark Attendance" button
   - If attended: Shows interactive star rating
   - Can select 1-5 stars
   - Optional review text area available
   - Submit button enabled when rating selected

4. Select rating and add review
5. Click "Submit Rating"
6. **Verify**:
   - Success message appears
   - Modal closes
   - Event card updates with new rating
   - Page refreshes to show updated data

##### ✅ Test 4: Update Existing Rating
1. Find an event you've already rated
2. Click "⭐ Rate" button
3. **Verify**:
   - Modal shows existing rating pre-filled
   - Existing review text shown
   - Button says "Update Rating"
4. Change rating and/or review
5. Click "Update Rating"
6. **Verify**:
   - Success message
   - Updated rating reflected on card

##### ✅ Test 5: Add Comment
1. Find a past event you attended
2. Click "💬 Comment" button
3. **Verify**:
   - Modal opens with comment textarea
   - Character counter visible
   - Submit button disabled when empty
4. Type a comment
5. Click "Post Comment"
6. **Verify**:
   - Success message
   - Comment count increments on card
   - Can view comment in "View All" modal

##### ✅ Test 6: Mark Attendance (Testing Feature)
1. Find a past event you haven't attended
2. Try to rate or comment
3. **Verify**:
   - Shows "Attendance Required" message
4. Click "Mark Attendance"
5. **Verify**:
   - Success message
   - Can now rate and comment

##### ✅ Test 7: Upcoming Events
1. Find an upcoming event (hasn't started yet)
2. **Verify**:
   - No "Rate" or "Comment" buttons visible
   - Only "View All" button if event has existing reviews
   - "Register Now" button visible (for workshops/trips)

##### ✅ Test 8: Empty States
1. Find an event with no ratings/comments
2. Click "📊 View All"
3. **Verify**:
   - Friendly empty state messages
   - "No ratings yet" message with star icon
   - "No comments yet" message with comment icon

##### ✅ Test 9: Multiple Event Types
Test rating/commenting on:
- ✅ Workshop
- ✅ Trip
- ✅ Bazaar
- ✅ Conference
- ✅ Gym Session

##### ✅ Test 10: Real-time Updates
1. Rate an event
2. **Verify**: Average rating updates immediately
3. Add a comment
4. **Verify**: Comment count updates immediately
5. View all reviews
6. **Verify**: New rating and comment appear in lists

### Phase 3: Integration Testing

#### Test Scenario 1: Complete User Journey
1. **Login** as a student
2. **Browse** events in Events Explorer
3. **Find** a past workshop
4. **Mark attendance** (if needed)
5. **Rate** the workshop (5 stars with review)
6. **Add comment** separately
7. **View all reviews** to see your contributions
8. **Update rating** to 4 stars
9. **View all reviews** again to verify update

**Expected Result**: All actions succeed, data persists, UI updates correctly

#### Test Scenario 2: Multiple Users
1. **User A**: Rate event with 5 stars
2. **User B**: Rate same event with 3 stars
3. **Verify**: Average rating is 4.0
4. **User C**: Rate with 4 stars
5. **Verify**: Average rating is 4.0
6. **View reviews**: All three ratings visible

#### Test Scenario 3: Permissions
1. **Student**: Can rate/comment attended events ✅
2. **Staff**: Can rate/comment attended events ✅
3. **TA**: Can rate/comment attended events ✅
4. **Professor**: Can rate/comment attended events ✅
5. **Event Office**: Can view all reviews ✅
6. **Admin**: Can view all reviews ✅

### Phase 4: Edge Cases & Error Handling

#### ✅ Test 1: Network Errors
1. Stop backend server
2. Try to rate an event
3. **Verify**: Error message displayed
4. Restart server
5. Try again
6. **Verify**: Works correctly

#### ✅ Test 2: Invalid Data
1. Try to submit empty comment
2. **Verify**: Submit button disabled
3. Try to submit rating without selecting stars
4. **Verify**: Submit button disabled

#### ✅ Test 3: Concurrent Updates
1. Open event in two browser tabs
2. Rate in tab 1
3. Rate in tab 2
4. **Verify**: Both updates succeed, latest wins

#### ✅ Test 4: Long Comments
1. Write a very long comment (500+ characters)
2. Submit
3. **Verify**: Accepts and displays correctly

#### ✅ Test 5: Special Characters
1. Add comment with emojis, special characters
2. **Verify**: Displays correctly in reviews

### Phase 5: Performance Testing

#### ✅ Test 1: Many Ratings
1. Add 50+ ratings to an event
2. View all reviews
3. **Verify**: 
   - Loads within reasonable time
   - Scrolling is smooth
   - All ratings displayed correctly

#### ✅ Test 2: Large Comments
1. Add comments with 1000+ characters
2. View reviews
3. **Verify**: Displays without layout issues

### Phase 6: Browser Compatibility

Test on:
- ✅ Chrome
- ✅ Firefox
- ✅ Safari
- ✅ Edge

Verify:
- Star ratings display correctly
- Modals open/close properly
- Buttons work
- Hover effects function
- Gradients render correctly

### Phase 7: Mobile Responsiveness

Test on mobile viewport:
1. Event cards display properly
2. Modals are readable
3. Buttons are tappable
4. Star rating works on touch
5. Text inputs work correctly

## Test Results Template

```
Date: ___________
Tester: ___________

Backend API Tests:
[ ] Mark Attendance - PASS/FAIL
[ ] Rate Event - PASS/FAIL
[ ] Update Rating - PASS/FAIL
[ ] Add Comment - PASS/FAIL
[ ] Get User Rating - PASS/FAIL
[ ] Get All Reviews - PASS/FAIL
[ ] Error Handling - PASS/FAIL
[ ] All Event Types - PASS/FAIL

Frontend UI Tests:
[ ] View Ratings on Cards - PASS/FAIL
[ ] View All Reviews Modal - PASS/FAIL
[ ] Rate Event Modal - PASS/FAIL
[ ] Add Comment Modal - PASS/FAIL
[ ] Update Rating - PASS/FAIL
[ ] Mark Attendance - PASS/FAIL
[ ] Empty States - PASS/FAIL
[ ] Real-time Updates - PASS/FAIL

Integration Tests:
[ ] Complete User Journey - PASS/FAIL
[ ] Multiple Users - PASS/FAIL
[ ] Permissions - PASS/FAIL

Edge Cases:
[ ] Network Errors - PASS/FAIL
[ ] Invalid Data - PASS/FAIL
[ ] Concurrent Updates - PASS/FAIL
[ ] Long Comments - PASS/FAIL
[ ] Special Characters - PASS/FAIL

Performance:
[ ] Many Ratings - PASS/FAIL
[ ] Large Comments - PASS/FAIL

Browser Compatibility:
[ ] Chrome - PASS/FAIL
[ ] Firefox - PASS/FAIL
[ ] Safari - PASS/FAIL
[ ] Edge - PASS/FAIL

Mobile:
[ ] Responsive Design - PASS/FAIL
[ ] Touch Interactions - PASS/FAIL

Issues Found:
1. ___________
2. ___________
3. ___________

Overall Status: PASS/FAIL
```

## Quick Test Commands

### Get Events List
```bash
curl http://localhost:4000/api/secure/events/filter \
  -H "Authorization: Session YOUR_SESSION"
```

### Rate Event
```bash
curl -X POST http://localhost:4000/api/secure/events/workshop/EVENT_ID/rate \
  -H "Authorization: Session YOUR_SESSION" \
  -H "Content-Type: application/json" \
  -d '{"rating":5,"comment":"Great!"}'
```

### Get Reviews
```bash
curl http://localhost:4000/api/secure/events/workshop/EVENT_ID/reviews \
  -H "Authorization: Session YOUR_SESSION"
```

## Troubleshooting

### Issue: "Unauthorized" Error
**Solution**: Ensure valid session ID in Authorization header

### Issue: "Event not found"
**Solution**: Verify event ID exists in database

### Issue: "Cannot rate event"
**Solution**: Check user has attended the event

### Issue: Frontend not updating
**Solution**: Check browser console for errors, verify API responses

### Issue: Stars not clickable
**Solution**: Ensure event is past and user has attended

## Success Criteria

✅ All backend API endpoints return correct responses
✅ All frontend UI components render correctly
✅ Users can rate and comment on attended events
✅ Ratings and comments display properly
✅ Average rating calculates correctly
✅ Permissions enforced properly
✅ Error handling works as expected
✅ Real-time updates function correctly
✅ All event types supported
✅ Mobile responsive
✅ Cross-browser compatible

---

**Testing Status**: Ready for Testing
**Last Updated**: January 2024
