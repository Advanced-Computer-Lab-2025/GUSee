#!/bin/bash

# Colors for output
GREEN='\033[0;32m'
RED='\033[0;31m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

echo "=========================================="
echo "Testing Ratings and Comments API"
echo "=========================================="
echo ""

# Base URL
BASE_URL="http://localhost:4000"

# Test session ID (you'll need to replace this with a valid session ID)
SESSION_ID="your-session-id-here"

# Test event IDs (you'll need to replace these with actual event IDs from your database)
WORKSHOP_ID="test-workshop-id"
TRIP_ID="test-trip-id"
BAZAAR_ID="test-bazaar-id"

echo "📝 Note: Please update the SESSION_ID and event IDs in this script with actual values from your database"
echo ""

# Test 1: Get all events to find a valid event ID
echo "${YELLOW}Test 1: Getting events list${NC}"
curl -X GET "${BASE_URL}/api/secure/events/filter" \
  -H "Authorization: Session ${SESSION_ID}" \
  -H "x-session-id: ${SESSION_ID}" \
  -H "session-id: ${SESSION_ID}" \
  -H "Content-Type: application/json" \
  -s | jq '.' || echo "${RED}Failed to get events${NC}"
echo ""
echo "=========================================="
echo ""

# Test 2: Mark attendance for an event
echo "${YELLOW}Test 2: Marking attendance for workshop${NC}"
curl -X POST "${BASE_URL}/api/secure/events/workshop/${WORKSHOP_ID}/attend" \
  -H "Authorization: Session ${SESSION_ID}" \
  -H "x-session-id: ${SESSION_ID}" \
  -H "session-id: ${SESSION_ID}" \
  -H "Content-Type: application/json" \
  -s | jq '.' || echo "${RED}Failed to mark attendance${NC}"
echo ""
echo "=========================================="
echo ""

# Test 3: Rate an event
echo "${YELLOW}Test 3: Rating a workshop (5 stars with comment)${NC}"
curl -X POST "${BASE_URL}/api/secure/events/workshop/${WORKSHOP_ID}/rate" \
  -H "Authorization: Session ${SESSION_ID}" \
  -H "x-session-id: ${SESSION_ID}" \
  -H "session-id: ${SESSION_ID}" \
  -H "Content-Type: application/json" \
  -d '{
    "rating": 5,
    "comment": "Excellent workshop! Learned a lot about the topic."
  }' \
  -s | jq '.' || echo "${RED}Failed to rate event${NC}"
echo ""
echo "=========================================="
echo ""

# Test 4: Add a standalone comment
echo "${YELLOW}Test 4: Adding a comment to workshop${NC}"
curl -X POST "${BASE_URL}/api/secure/events/workshop/${WORKSHOP_ID}/comment" \
  -H "Authorization: Session ${SESSION_ID}" \
  -H "x-session-id: ${SESSION_ID}" \
  -H "session-id: ${SESSION_ID}" \
  -H "Content-Type: application/json" \
  -d '{
    "comment": "This was a great experience! The instructor was very knowledgeable."
  }' \
  -s | jq '.' || echo "${RED}Failed to add comment${NC}"
echo ""
echo "=========================================="
echo ""

# Test 5: Get user's rating
echo "${YELLOW}Test 5: Getting user's rating for workshop${NC}"
curl -X GET "${BASE_URL}/api/secure/events/workshop/${WORKSHOP_ID}/my-rating" \
  -H "Authorization: Session ${SESSION_ID}" \
  -H "x-session-id: ${SESSION_ID}" \
  -H "session-id: ${SESSION_ID}" \
  -H "Content-Type: application/json" \
  -s | jq '.' || echo "${RED}Failed to get user rating${NC}"
echo ""
echo "=========================================="
echo ""

# Test 6: Get all reviews for an event
echo "${YELLOW}Test 6: Getting all reviews for workshop${NC}"
curl -X GET "${BASE_URL}/api/secure/events/workshop/${WORKSHOP_ID}/reviews" \
  -H "Authorization: Session ${SESSION_ID}" \
  -H "x-session-id: ${SESSION_ID}" \
  -H "session-id: ${SESSION_ID}" \
  -H "Content-Type: application/json" \
  -s | jq '.' || echo "${RED}Failed to get reviews${NC}"
echo ""
echo "=========================================="
echo ""

# Test 7: Update rating
echo "${YELLOW}Test 7: Updating rating to 4 stars${NC}"
curl -X POST "${BASE_URL}/api/secure/events/workshop/${WORKSHOP_ID}/rate" \
  -H "Authorization: Session ${SESSION_ID}" \
  -H "x-session-id: ${SESSION_ID}" \
  -H "session-id: ${SESSION_ID}" \
  -H "Content-Type: application/json" \
  -d '{
    "rating": 4,
    "comment": "Updated review: Still great, but could be improved in some areas."
  }' \
  -s | jq '.' || echo "${RED}Failed to update rating${NC}"
echo ""
echo "=========================================="
echo ""

# Test 8: Test with Trip event type
echo "${YELLOW}Test 8: Rating a trip${NC}"
curl -X POST "${BASE_URL}/api/secure/events/trip/${TRIP_ID}/attend" \
  -H "Authorization: Session ${SESSION_ID}" \
  -H "x-session-id: ${SESSION_ID}" \
  -H "session-id: ${SESSION_ID}" \
  -H "Content-Type: application/json" \
  -s | jq '.'
echo ""

curl -X POST "${BASE_URL}/api/secure/events/trip/${TRIP_ID}/rate" \
  -H "Authorization: Session ${SESSION_ID}" \
  -H "x-session-id: ${SESSION_ID}" \
  -H "session-id: ${SESSION_ID}" \
  -H "Content-Type: application/json" \
  -d '{
    "rating": 5,
    "comment": "Amazing trip! Beautiful locations and great organization."
  }' \
  -s | jq '.' || echo "${RED}Failed to rate trip${NC}"
echo ""
echo "=========================================="
echo ""

# Test 9: Test error case - rating without attendance
echo "${YELLOW}Test 9: Testing error case - rating without attendance${NC}"
curl -X POST "${BASE_URL}/api/secure/events/bazaar/${BAZAAR_ID}/rate" \
  -H "Authorization: Session ${SESSION_ID}" \
  -H "x-session-id: ${SESSION_ID}" \
  -H "session-id: ${SESSION_ID}" \
  -H "Content-Type: application/json" \
  -d '{
    "rating": 5,
    "comment": "This should fail because user did not attend"
  }' \
  -s | jq '.' || echo "${RED}Expected error - user did not attend${NC}"
echo ""
echo "=========================================="
echo ""

# Test 10: Test error case - invalid rating
echo "${YELLOW}Test 10: Testing error case - invalid rating (6 stars)${NC}"
curl -X POST "${BASE_URL}/api/secure/events/workshop/${WORKSHOP_ID}/rate" \
  -H "Authorization: Session ${SESSION_ID}" \
  -H "x-session-id: ${SESSION_ID}" \
  -H "session-id: ${SESSION_ID}" \
  -H "Content-Type: application/json" \
  -d '{
    "rating": 6,
    "comment": "This should fail - rating must be 1-5"
  }' \
  -s | jq '.' || echo "${RED}Expected error - invalid rating${NC}"
echo ""
echo "=========================================="
echo ""

echo "${GREEN}✅ Testing complete!${NC}"
echo ""
echo "📋 Summary:"
echo "- Tested marking attendance"
echo "- Tested rating events with comments"
echo "- Tested adding standalone comments"
echo "- Tested getting user's rating"
echo "- Tested getting all reviews"
echo "- Tested updating ratings"
echo "- Tested multiple event types"
echo "- Tested error cases"
echo ""
echo "🔍 Next steps:"
echo "1. Update SESSION_ID and event IDs in this script"
echo "2. Run the script: bash test-ratings-comments.sh"
echo "3. Test the frontend UI at http://localhost:5174"
echo "4. Verify all features work as expected"
