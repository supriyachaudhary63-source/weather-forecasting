// State
let weatherData = null;
let chartInstance = null;

const ctx = document.getElementById('weatherChart');
const timeSlider = document.getElementById('timeSlider');
const selectedTemp = document.getElementById('selectedTemp');
const selectedHour = document.getElementById('selectedHour');
const selectedHumidity = document.getElementById('selectedHumidity');
const selectedWind = document.getElementById('selectedWind');
const selectedRain = document.getElementById('selectedRain');

const locationTitle = document.getElementById('locationTitle');
const lastUpdated = document.getElementById('lastUpdated');
const currentTemp = document.getElementById('currentTemp');
const currentCondition = document.getElementById('currentCondition');
const currentIcon = document.getElementById('currentIcon');
const currentHumidity = document.getElementById('currentHumidity');
const currentWind = document.getElementById('currentWind');
const currentRain = document.getElementById('currentRain');

const peakTempEl = document.getElementById('peakTemp');
const tempRangeEl = document.getElementById('tempRange');
const uncertaintyEl = document.getElementById('uncertainty');

const cityInput = document.getElementById('cityInput');
const searchBtn = document.getElementById('searchBtn');
const locateBtn = document.getElementById('locateBtn');
const refreshBtn = document.getElementById('refreshBtn');
const searchSuggestions = document.getElementById('searchSuggestions');

const WEATHER_CODE_MAP = {
  0: { text: 'Clear Sky', icon: '☀️' },
  1: { text: 'Mainly Clear', icon: '🌤️' },
  2: { text: 'Partly Cloudy', icon: '⛅' },
  3: { text: 'Overcast', icon: '☁️' },
  45: { text: 'Foggy', icon: '🌫️' },
  48: { text: 'Depositing Rime Fog', icon: '🌫️' },
  51: { text: 'Light Drizzle', icon: '🌦️' },
  53: { text: 'Moderate Drizzle', icon: '🌧️' },
  55: { text: 'Dense Drizzle', icon: '🌧️' },
  61: { text: 'Slight Rain', icon: '🌧️' },
  63: { text: 'Moderate Rain', icon: '🌧️' },
  65: { text: 'Heavy Rain', icon: '🌧️' },
  71: { text: 'Slight Snow Fall', icon: '🌨️' },
  73: { text: 'Moderate Snow Fall', icon: '🌨️' },
  75: { text: 'Heavy Snow Fall', icon: '❄️' },
  80: { text: 'Rain Showers', icon: '🌦️' },
  81: { text: 'Heavy Rain Showers', icon: '🌧️' },
  82: { text: 'Violent Showers', icon: '⛈️' },
  95: { text: 'Thunderstorm', icon: '⛈️' },
  96: { text: 'Thunderstorm with Hail', icon: '⛈️' },
  99: { text: 'Heavy Thunderstorm with Hail', icon: '⛈️' }
};

function getWeatherCondition(code) {
  return WEATHER_CODE_MAP[code] || { text: 'Partly Cloudy', icon: '🌤️' };
}

// Direct client fetch to Open-Meteo (works on GitHub Pages / Vercel / Netlify without Node server)
async function fetchDirectNowcast(lat, lon, cityName = '') {
  const apiUrl = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current=temperature_2m,relative_humidity_2m,precipitation,weather_code,wind_speed_10m&hourly=temperature_2m,relative_humidity_2m,precipitation_probability,weather_code,wind_speed_10m&forecast_days=2&timezone=auto`;
  const res = await fetch(apiUrl);
  if (!res.ok) throw new Error(`Weather API ${res.status}`);
  const data = await res.json();

  const hourly = data.hourly;
  const nowTs = Date.now();
  let startIndex = 0;
  let minDiff = Infinity;
  for (let i = 0; i < hourly.time.length; i++) {
    const diff = Math.abs(new Date(hourly.time[i]).getTime() - nowTs);
    if (diff < minDiff) {
      minDiff = diff;
      startIndex = i;
    }
  }

  const cond = getWeatherCondition(data.current ? data.current.weather_code : 2);
  const labels = ['Now', '+1h', '+2h', '+3h', '+4h', '+5h', '+6h'];
  const fullLabels = ['Now', '+1 Hour', '+2 Hours', '+3 Hours', '+4 Hours', '+5 Hours', '+6 Hours'];
  const tempArray = [];
  const lowerArray = [];
  const upperArray = [];
  const humidityArray = [];
  const rainProbArray = [];
  const windSpeedArray = [];

  for (let step = 0; step <= 6; step++) {
    const idx = startIndex + step;
    const t = idx < hourly.temperature_2m.length ? hourly.temperature_2m[idx] : 28;
    const h = idx < hourly.relative_humidity_2m.length ? hourly.relative_humidity_2m[idx] : 60;
    const r = (hourly.precipitation_probability && idx < hourly.precipitation_probability.length)
      ? (hourly.precipitation_probability[idx] || 0)
      : 10;
    const w = idx < hourly.wind_speed_10m.length ? hourly.wind_speed_10m[idx] : 12;

    const uncertainty = Math.round((0.8 + (step * 0.45)) * 10) / 10;
    tempArray.push(Math.round(t * 10) / 10);
    lowerArray.push(Math.round((t - uncertainty) * 10) / 10);
    upperArray.push(Math.round((t + uncertainty) * 10) / 10);
    humidityArray.push(Math.round(h));
    rainProbArray.push(Math.round(r));
    windSpeedArray.push(Math.round(w));
  }

  const peak = Math.max(...tempArray);
  const minTemp = Math.min(...tempArray);
  const maxUncertainty = Math.round(Math.max(...upperArray.map((u, i) => u - lowerArray[i])) * 10) / 10;

  return {
    location: {
      name: cityName || `${lat.toFixed(2)}°, ${lon.toFixed(2)}°`,
      latitude: lat,
      longitude: lon
    },
    current: {
      temperature: Math.round((data.current ? data.current.temperature_2m : tempArray[0]) * 10) / 10,
      condition: cond.text,
      icon: cond.icon,
      humidity: data.current ? data.current.relative_humidity_2m : humidityArray[0],
      windSpeed: data.current ? Math.round(data.current.wind_speed_10m) : windSpeedArray[0],
      rainProbability: rainProbArray[0],
      recordedAt: data.current ? data.current.time : new Date().toISOString()
    },
    forecast: {
      labels,
      fullLabels,
      temperature: tempArray,
      lower: lowerArray,
      upper: upperArray,
      humidity: humidityArray,
      windSpeed: windSpeedArray,
      rainProbability: rainProbArray,
      insights: {
        peakTemp: `${peak}°C`,
        tempRange: `${minTemp}-${peak}°C`,
        uncertainty: `±${(maxUncertainty / 2).toFixed(1)}°C (${maxUncertainty}°C span)`
      }
    }
  };
}

// Direct geocoding search for static hosting
async function directGeocode(query) {
  const geoUrl = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(query)}&count=5&language=en&format=json`;
  const res = await fetch(geoUrl);
  if (!res.ok) return [];
  const data = await res.json();
  if (data && data.results) {
    return data.results.map(r => ({
      name: r.name,
      country: r.country || '',
      admin1: r.admin1 || '',
      latitude: r.latitude,
      longitude: r.longitude
    }));
  }
  return [];
}

// IP-based Geolocation Fallback (Works when browser GPS is blocked on HTTP or denied)
async function getIpLocation() {
  try {
    const res = await fetch('https://ipapi.co/json/');
    if (res.ok) {
      const data = await res.json();
      if (data.latitude && data.longitude) {
        return {
          latitude: data.latitude,
          longitude: data.longitude,
          name: `${data.city || 'My Location'}, ${data.country_name || ''}`
        };
      }
    }
  } catch (e) {
    console.warn('IP geolocation failed:', e);
  }
  return null;
}

// Initialize Chart.js
function initChart(labels, temperatures, lower, upper) {
    if (chartInstance) {
        chartInstance.destroy();
    }

    const minScale = Math.min(...lower) - 2;
    const maxScale = Math.max(...upper) + 2;

    chartInstance = new Chart(ctx, {
        type: 'line',
        data: {
            labels: labels,
            datasets: [
                {
                    label: 'Lower Limit',
                    data: lower,
                    borderWidth: 0,
                    pointRadius: 0
                },
                {
                    label: 'Confidence Band',
                    data: upper,
                    borderWidth: 0,
                    pointRadius: 0,
                    fill: '-1',
                    backgroundColor: 'rgba(56,189,248,0.18)'
                },
                {
                    label: 'Predicted Temperature',
                    data: temperatures,
                    borderColor: '#38bdf8',
                    backgroundColor: '#38bdf8',
                    borderWidth: 3,
                    pointRadius: temperatures.map((_, i) => (i === 0 ? 8 : 5)),
                    pointBackgroundColor: temperatures.map((_, i) => (i === 0 ? '#ffffff' : '#38bdf8')),
                    tension: 0.38
                }
            ]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            interaction: {
                mode: 'index',
                intersect: false
            },
            scales: {
                y: {
                    min: Math.floor(minScale),
                    max: Math.ceil(maxScale),
                    ticks: {
                        color: '#94a3b8',
                        callback: val => val + '°C'
                    },
                    grid: { color: '#29374c' }
                },
                x: {
                    ticks: { color: '#94a3b8' },
                    grid: { display: false }
                }
            },
            plugins: {
                legend: { display: false },
                tooltip: {
                    backgroundColor: '#111c2e',
                    titleColor: '#38bdf8',
                    bodyColor: '#f8fafc',
                    borderColor: '#26364d',
                    borderWidth: 1,
                    padding: 10
                }
            }
        }
    });
}

function updateScrubberSlider(index) {
    if (!weatherData) return;
    const f = weatherData.forecast;

    timeSlider.value = index;
    selectedTemp.textContent = `${f.temperature[index]}°C`;
    selectedHour.textContent = f.fullLabels ? f.fullLabels[index] : f.labels[index];
    
    if (selectedHumidity) selectedHumidity.textContent = `${f.humidity[index]}%`;
    if (selectedWind) selectedWind.textContent = `${f.windSpeed[index]} km/h`;
    if (selectedRain) selectedRain.textContent = `${f.rainProbability[index]}%`;

    const progress = (index / 6) * 100;
    timeSlider.style.background = `linear-gradient(to right, #38bdf8 ${progress}%, #334155 ${progress}%)`;

    if (chartInstance && chartInstance.data.datasets[2]) {
        chartInstance.data.datasets[2].pointRadius = f.temperature.map((_, i) => (i === index ? 8 : 5));
        chartInstance.data.datasets[2].pointBackgroundColor = f.temperature.map((_, i) => (i === index ? '#ffffff' : '#38bdf8'));
        chartInstance.update();
    }
}

function renderWeather(data) {
    weatherData = data;
    locationTitle.textContent = data.location.name || 'Current Station';
    const recDate = new Date(data.current.recordedAt || Date.now());
    lastUpdated.textContent = `Live update at ${recDate.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`;

    currentTemp.textContent = `${data.current.temperature}°C`;
    currentCondition.textContent = data.current.condition;
    currentIcon.textContent = data.current.icon || '🌤️';

    currentHumidity.textContent = `${data.current.humidity}%`;
    currentWind.textContent = `${data.current.windSpeed} km/h`;
    currentRain.textContent = `${data.current.rainProbability}%`;

    peakTempEl.textContent = data.forecast.insights.peakTemp;
    tempRangeEl.textContent = data.forecast.insights.tempRange;
    uncertaintyEl.textContent = data.forecast.insights.uncertainty;

    initChart(
        data.forecast.labels,
        data.forecast.temperature,
        data.forecast.lower,
        data.forecast.upper
    );

    updateScrubberSlider(0);
}

// Dual Mode: Try local Node backend, fallback automatically to direct API for static hosting
async function loadNowcast(params = {}) {
    let lat = params.lat;
    let lon = params.lon;
    let name = params.name;

    // If city name provided, resolve it
    if (params.city && (!lat || !lon)) {
        try {
            const places = await directGeocode(params.city);
            if (places.length > 0) {
                lat = places[0].latitude;
                lon = places[0].longitude;
                name = `${places[0].name}, ${places[0].country}`;
            }
        } catch (e) {
            console.warn(e);
        }
    }

    // Default to New Delhi if still unspecified
    if (!lat || !lon) {
        lat = 28.6139;
        lon = 77.2090;
        if (!name) name = 'New Delhi, India';
    }

    try {
        // Try local backend first
        const query = `lat=${lat}&lon=${lon}${name ? `&city=${encodeURIComponent(name)}` : ''}`;
        const res = await fetch(`/api/nowcast?${query}`);
        if (res.ok) {
            const data = await res.json();
            renderWeather(data);
            return;
        }
    } catch (e) {
        // Fall through to direct fetch
    }

    try {
        const data = await fetchDirectNowcast(lat, lon, name);
        renderWeather(data);
    } catch (err) {
        console.error('All weather providers failed:', err);
        currentCondition.textContent = 'Unable to load weather. Check internet connection.';
    }
}

timeSlider.addEventListener('input', function() {
    updateScrubberSlider(Number(this.value));
});

async function handleSearch() {
    const q = cityInput.value.trim();
    if (!q) return;
    searchSuggestions.style.display = 'none';
    await loadNowcast({ city: q });
}

searchBtn.addEventListener('click', handleSearch);
cityInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') handleSearch();
});

let debounceTimer = null;
cityInput.addEventListener('input', () => {
    const q = cityInput.value.trim();
    clearTimeout(debounceTimer);
    if (q.length < 2) {
        searchSuggestions.style.display = 'none';
        return;
    }

    debounceTimer = setTimeout(async () => {
        try {
            let results = [];
            try {
                const res = await fetch(`/api/search?q=${encodeURIComponent(q)}`);
                if (res.ok) {
                    const data = await res.json();
                    results = data.results || [];
                }
            } catch (e) {}

            if (results.length === 0) {
                results = await directGeocode(q);
            }

            if (results && results.length > 0) {
                searchSuggestions.innerHTML = results.map(item => `
                    <div class="suggestion-item" data-lat="${item.latitude}" data-lon="${item.longitude}" data-name="${item.name}, ${item.country}">
                        <strong>${item.name}</strong> <span style="color:#94a3b8; font-size:12px;">${item.admin1 ? item.admin1 + ', ' : ''}${item.country}</span>
                    </div>
                `).join('');
                searchSuggestions.style.display = 'block';
            } else {
                searchSuggestions.style.display = 'none';
            }
        } catch (e) {
            searchSuggestions.style.display = 'none';
        }
    }, 250);
});

searchSuggestions.addEventListener('click', (e) => {
    const item = e.target.closest('.suggestion-item');
    if (item) {
        const lat = parseFloat(item.dataset.lat);
        const lon = parseFloat(item.dataset.lon);
        const name = item.dataset.name;
        cityInput.value = name;
        searchSuggestions.style.display = 'none';
        loadNowcast({ lat, lon, name });
    }
});

document.addEventListener('click', (e) => {
    if (!e.target.closest('.search-container')) {
        searchSuggestions.style.display = 'none';
    }
});

refreshBtn.addEventListener('click', () => {
    if (weatherData && weatherData.location) {
        loadNowcast({
            lat: weatherData.location.latitude,
            lon: weatherData.location.longitude,
            name: weatherData.location.name
        });
    } else {
        loadNowcast();
    }
});

// Smart GPS locator: tries browser GPS, falls back to IP Geolocation if blocked or permission denied
locateBtn.addEventListener('click', async () => {
    locateBtn.textContent = '⏳ Locating...';

    // Step 1: Check if browser Geolocation works
    if (navigator.geolocation && (window.isSecureContext || window.location.hostname === 'localhost')) {
        navigator.geolocation.getCurrentPosition(
            (pos) => {
                locateBtn.textContent = '📍 GPS';
                loadNowcast({
                    lat: pos.coords.latitude,
                    lon: pos.coords.longitude,
                    name: 'My GPS Location'
                });
            },
            async () => {
                // If browser GPS denied or fails, use IP Geolocation
                await fallbackToIpLocation();
            },
            { timeout: 6000, enableHighAccuracy: true }
        );
    } else {
        // Over HTTP on mobile network, browser blocks navigator.geolocation, so IP-based location is used
        await fallbackToIpLocation();
    }
});

async function fallbackToIpLocation() {
    locateBtn.textContent = '⏳ Detecting IP...';
    const loc = await getIpLocation();
    locateBtn.textContent = '📍 GPS';
    if (loc) {
        loadNowcast({ lat: loc.latitude, lon: loc.longitude, name: loc.name });
    } else {
        alert('Could not detect location. Please search for your city above.');
        loadNowcast();
    }
}

// Initial auto-detect: try IP location first for instant local weather
(async function initApp() {
    try {
        const loc = await getIpLocation();
        if (loc) {
            loadNowcast({ lat: loc.latitude, lon: loc.longitude, name: loc.name });
            return;
        }
    } catch (e) {}
    loadNowcast();
})();
