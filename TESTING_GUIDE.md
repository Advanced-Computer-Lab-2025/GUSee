# Testing Guide for GUSee Project

## Overview
This guide helps set up and run automated tests for the GUSee backend and frontend.

---

## Backend Testing Setup

We recommend using **Jest** and **Supertest** for backend API testing.

### Steps:
1. Install dependencies:
   ```
   npm install --save-dev jest supertest
   ```
2. Add testing scripts to `package.json`:
   ```json
   "scripts": {
     "test": "jest --coverage"
   }
   ```
3. Create tests under `backend/tests/` directory with filenames ending in `.test.js`.

### Example backend test file (e.g., `eventController.test.js`):
```js
const request = require('supertest');
const app = require('../../server'); // Adjust path as needed

describe('Event API Tests', () => {
  test('GET /api/events with name filter', async () => {
    const res = await request(app).get('/api/events?search=example');
    expect(res.statusCode).toBe(200);
    expect(res.body.results).toBeDefined();
  });
});
```

---

## Frontend Testing Setup

We recommend **React Testing Library** and **Jest**.

### Steps:
1. Install necessary dependencies:
   ```
   npm install --save-dev @testing-library/react @testing-library/jest-dom jest
   ```
2. Configure Jest if not configured already.

3. Create tests under `frontend/src/__tests__/` or alongside components.

### Example frontend test file (`EventSearch.test.jsx`):
```jsx
import { render, screen, fireEvent } from '@testing-library/react';
import EventSearch from '../components/EventSearch';

test('renders event search and filters by name', () => {
  render(<EventSearch />);
  const nameInput = screen.getByPlaceholderText(/search by name/i);
  expect(nameInput).toBeInTheDocument();
  fireEvent.change(nameInput, { target: { value: 'sample' } });
  // Additional assertions based on mock data behavior
});
```

---

## Running Tests

- Backend: run `npm run test` from the backend folder.
- Frontend: run `npm run test` from the frontend folder.

---

## Next Steps

- Implement tests for changed backend endpoints:
  - Event filtering by name.
  - Vendor tax card & logo upload.
- Implement tests for frontend components:
  - EventSearch filtering and sorting.

For more details or assistance, contact the development team.
