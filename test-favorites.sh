#!/bin/bash

# Test script for Favorites functionality
# This script tests the favorites API endpoints

API_URL="http://localhost:4000"
SESSION_ID="your-session-id-here"  # Replace with actual session ID after login

echo "=========================================="
echo "Testing Favorites Functionality"
echo "=========================================="
echo ""

# Colors for output
GREEN='\033[0;32m'
RED='\033[0;31m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

# Test 1: Add event to favorites
echo -e "${YELLOW}Test 1: Add Workshop to Favorites${NC}"
curl -X POST "${API_URL}/api/secure/events/workshop/WORKSHOP_ID_HERE/favorite" \
  -H "Content-Type: application/json" \
  -H "Authorization: Session ${SESSION_ID}" \
  -H "x-session-id: ${SESSION_ID}" \
  -w "\nStatus: %{http_code}\n" \
  -s | jq '.'
echo ""

# Test 2: Check if event is favorited
echo -e "${YELLOW}Test 2: Check if Workshop is Favorited${NC}"
curl -X GET "${API_URL}/api/secure/events/workshop/WORKSHOP_ID_HERE/favorite/check" \
  -H "Content-Type: application/json" \
  -H "Authorization: Session ${SESSION_ID}" \
  -H "x-session-id: ${SESSION_ID}" \
  -w "\nStatus: %{http_code}\n" \
  -s | jq '.'
echo ""

# Test 3: Get all favorites
echo -e "${YELLOW}Test 3: Get All Favorites${NC}"
curl -X GET "${API_URL}/api/secure/events/favorites" \
  -H "Content-Type: application/json" \
  -H "Authorization: Session ${SESSION_ID}" \
  -H "x-session-id: ${SESSION_ID}" \
  -w "\nStatus: %{http_code}\n" \
  -s | jq '.'
echo ""

# Test 4: Add another event type to favorites
echo -e "${YELLOW}Test 4: Add Bazaar to Favorites${NC}"
curl -X POST "${API_URL}/api/secure/events/bazaar/BAZAAR_ID_HERE/favorite" \
  -H "Content-Type: application/json" \
  -H "Authorization: Session ${SESSION_ID}" \
  -H "x-session-id: ${SESSION_ID}" \
  -w "\nStatus: %{http_code}\n" \
  -s | jq '.'
echo ""

# Test 5: Get all favorites again
echo -e "${YELLOW}Test 5: Get All Favorites (Should have 2 now)${NC}"
curl -X GET "${API_URL}/api/secure/events/favorites" \
  -H "Content-Type: application/json" \
  -H "Authorization: Session ${SESSION_ID}" \
  -H "x-session-id: ${SESSION_ID}" \
  -w "\nStatus: %{http_code}\n" \
  -s | jq '.'
echo ""

# Test 6: Remove from favorites
echo -e "${YELLOW}Test 6: Remove Workshop from Favorites${NC}"
curl -X DELETE "${API_URL}/api/secure/events/workshop/WORKSHOP_ID_HERE/favorite" \
  -H "Content-Type: application/json" \
  -H "Authorization: Session ${SESSION_ID}" \
  -H "x-session-id: ${SESSION_ID}" \
  -w "\nStatus: %{http_code}\n" \
  -s | jq '.'
echo ""

# Test 7: Verify removal
echo -e "${YELLOW}Test 7: Get All Favorites (Should have 1 now)${NC}"
curl -X GET "${API_URL}/api/secure/events/favorites" \
  -H "Content-Type: application/json" \
  -H "Authorization: Session ${SESSION_ID}" \
  -H "x-session-id: ${SESSION_ID}" \
  -w "\nStatus: %{http_code}\n" \
  -s | jq '.'
echo ""

# Test 8: Try to add duplicate
echo -e "${YELLOW}Test 8: Try to Add Duplicate Favorite${NC}"
curl -X POST "${API_URL}/api/secure/events/bazaar/BAZAAR_ID_HERE/favorite" \
  -H "Content-Type: application/json" \
  -H "Authorization: Session ${SESSION_ID}" \
  -H "x-session-id: ${SESSION_ID}" \
  -w "\nStatus: %{http_code}\n" \
  -s | jq '.'
echo ""

echo -e "${GREEN}=========================================="
echo "Favorites Testing Complete!"
echo "==========================================${NC}"
