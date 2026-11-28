const assert = require('assert');
const http = require('http');
const app = require('./server.js');

const TEST_PORT = 3456;
const BASE_URL = `http://127.0.0.1:${TEST_PORT}`;

function makeRequest(path) {
  return new Promise((resolve, reject) => {
    http.get(`${BASE_URL}${path}`, (res) => {
      let body = '';
      res.on('data', chunk => body += chunk);
      res.on('end', () => {
        resolve({
          statusCode: res.statusCode,
          headers: res.headers,
          body: body
        });
      });
    }).on('error', reject);
  });
}

const serverInstance = app.listen(TEST_PORT, async () => {
  console.log(`\n==================================================`);
  console.log(`🧪 Short-Term Weather Forecaster Automated Tests`);
  console.log(`==================================================\n`);
  
  let passed = 0;
  let failed = 0;

  async function test(name, fn) {
    try {
      await fn();
      console.log(`  ✅ PASS: ${name}`);
      passed++;
    } catch (err) {
      console.error(`  ❌ FAIL: ${name}`);
      console.error(`     Reason: ${err.message}`);
      failed++;
    }
  }

  try {
    // Test 1: Root HTML Serving
    await test('GET / serves HTML dashboard (HTTP 200)', async () => {
      const res = await makeRequest('/');
      assert.strictEqual(res.statusCode, 200);
      assert.match(res.headers['content-type'], /text\/html/);
      assert.ok(res.body.includes('WeatherNow'));
      assert.ok(res.body.includes('weatherChart'));
      assert.ok(res.body.includes('timeSlider'));
    });

    // Test 2: CSS Stylesheet Serving
    await test('GET /style.css serves valid CSS (HTTP 200)', async () => {
      const res = await makeRequest('/style.css');
      assert.strictEqual(res.statusCode, 200);
      assert.match(res.headers['content-type'], /text\/css/);
      assert.ok(res.body.includes('background'));
    });

    // Test 3: Frontend Script Serving
    await test('GET /script.js serves client code (HTTP 200)', async () => {
      const res = await makeRequest('/script.js');
      assert.strictEqual(res.statusCode, 200);
      assert.match(res.headers['content-type'], /application\/javascript/);
      assert.ok(res.body.includes('loadNowcast'));
    });

    // Test 4: Default Nowcast API endpoint structure
    await test('GET /api/nowcast returns valid JSON nowcast payload', async () => {
      const res = await makeRequest('/api/nowcast');
      assert.strictEqual(res.statusCode, 200);
      assert.match(res.headers['content-type'], /application\/json/);
      
      const data = JSON.parse(res.body);
      assert.ok(data.location, 'Missing location');
      assert.ok(data.current, 'Missing current weather');
      assert.ok(data.forecast, 'Missing forecast');

      // Metric types
      assert.strictEqual(typeof data.current.temperature, 'number');
      assert.strictEqual(typeof data.current.humidity, 'number');
      assert.strictEqual(typeof data.current.windSpeed, 'number');
      assert.strictEqual(typeof data.current.rainProbability, 'number');

      // 7-step hourly lookahead (Now + 6 hours)
      assert.strictEqual(data.forecast.labels.length, 7);
      assert.strictEqual(data.forecast.temperature.length, 7);
      assert.strictEqual(data.forecast.lower.length, 7);
      assert.strictEqual(data.forecast.upper.length, 7);
      assert.strictEqual(data.forecast.humidity.length, 7);
      assert.strictEqual(data.forecast.windSpeed.length, 7);
      assert.strictEqual(data.forecast.rainProbability.length, 7);
    });

    // Test 5: Physics & Statistical Bounds
    await test('Confidence band validates lower <= predicted <= upper for all steps', async () => {
      const res = await makeRequest('/api/nowcast');
      const data = JSON.parse(res.body);
      const { temperature, lower, upper } = data.forecast;

      for (let i = 0; i < temperature.length; i++) {
        assert.ok(lower[i] <= temperature[i], `lower[${i}]=${lower[i]} > temp[${i}]=${temperature[i]}`);
        assert.ok(upper[i] >= temperature[i], `upper[${i}]=${upper[i]} < temp[${i}]=${temperature[i]}`);
      }
    });

    // Test 6: Custom coordinates query
    await test('GET /api/nowcast?lat=40.71&lon=-74.00 calculates nowcast for coordinate inputs', async () => {
      const res = await makeRequest('/api/nowcast?lat=40.71&lon=-74.00');
      assert.strictEqual(res.statusCode, 200);
      const data = JSON.parse(res.body);
      assert.strictEqual(data.forecast.temperature.length, 7);
    });

    // Test 7: City Search & Geocoding
    await test('GET /api/search?q=Tokyo returns geocoded results array', async () => {
      const res = await makeRequest('/api/search?q=Tokyo');
      assert.strictEqual(res.statusCode, 200);
      const data = JSON.parse(res.body);
      assert.ok(Array.isArray(data.results));
      assert.ok(data.results.length > 0);
      assert.strictEqual(data.results[0].name, 'Tokyo');
    });

    // Test 8: Search API Missing Query validation
    await test('GET /api/search without q param returns HTTP 400', async () => {
      const res = await makeRequest('/api/search');
      assert.strictEqual(res.statusCode, 400);
      const data = JSON.parse(res.body);
      assert.ok(data.error);
    });

    // Test 9: Path traversal security test
    await test('Directory traversal attempts (/..%2F or /secret) are rejected', async () => {
      const res = await makeRequest('/%2e%2e/package.json');
      assert.ok(res.statusCode === 403 || res.statusCode === 404);
    });

    // Test 10: Non-existent file 404
    await test('Non-existent file paths return HTTP 404', async () => {
      const res = await makeRequest('/missing-test-file.html');
      assert.strictEqual(res.statusCode, 404);
    });

  } finally {
    console.log(`\n--------------------------------------------------`);
    console.log(`Results: ${passed} Passed, ${failed} Failed`);
    console.log(`--------------------------------------------------\n`);

    serverInstance.close(() => {
      process.exit(failed > 0 ? 1 : 0);
    });
  }
});
