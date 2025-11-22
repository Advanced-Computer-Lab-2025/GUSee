const fetch = require('node-fetch');
const tough = require('tough-cookie');
const fetchCookie = require('fetch-cookie/node-fetch');

const cookieJar = new tough.CookieJar();
const fetchWithCookies = fetchCookie(fetch, cookieJar);

const API_BASE = 'http://localhost:4000/api';

async function login(username, password) {
  const response = await fetchWithCookies(API_BASE + '/auth/login', {
    method: 'POST',
    headers: {'Content-Type': 'application/json'},
    body: JSON.stringify({ username, password }),
  });
  const data = await response.json();
  console.log('Login response:', data);
  return data;
}

async function testPayments() {
  console.log('Testing payment history endpoint...');
  const res = await fetchWithCookies(API_BASE + '/payments/history', {
    method: 'GET',
    headers: {
      'Content-Type': 'application/json'
    }
  });
  const data = await res.json();
  console.log('Payment history data:', data);
}

async function testRatings() {
  console.log('Testing event rating endpoint with dummy data...');
  const res = await fetchWithCookies(API_BASE + '/secure/events/testEvent/testId/rate', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ rating: 5, comment: 'Test rating from automated test' }),
  });
  const data = await res.json();
  console.log('Rating event response:', data);
}

async function main() {
  try {
    await login('testuser', 'testpassword'); // Replace with actual credentials
    await testPayments();
    await testRatings();
  } catch (err) {
    console.error('Error during API tests:', err);
  }
}

main();
