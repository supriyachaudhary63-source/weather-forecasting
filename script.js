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
                legend: {
                    display: false
                },
                tooltip: {
                    backgroundColor: '#111c2e',
                    titleColor: '#38bdf8',
                    bodyColor: '#f8fafc',
                    borderColor: '#26364d',
                    borderWidth: 1,
                    padding: 10,
                    callbacks: {
                        label: function(context) {
                            if (context.datasetIndex === 2) {
                                return `Predicted: ${context.parsed.y}°C`;
                            } else if (context.datasetIndex === 1) {
                                return `Upper Bound: ${context.parsed.y}°C`;
                            } else if (context.datasetIndex === 0) {
                                return `Lower Bound: ${context.parsed.y}°C`;
                            }
                            return '';
                        }
                    }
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

    // Highlight active chart point
    if (chartInstance && chartInstance.data.datasets[2]) {
        chartInstance.data.datasets[2].pointRadius = f.temperature.map((_, i) => (i === index ? 8 : 5));
        chartInstance.data.datasets[2].pointBackgroundColor = f.temperature.map((_, i) => (i === index ? '#ffffff' : '#38bdf8'));
        chartInstance.update();
    }
}

function renderWeather(data) {
    weatherData = data;

    // Location & Current status
    locationTitle.textContent = data.location.name || 'Current Station';
    const recDate = new Date(data.current.recordedAt || Date.now());
    lastUpdated.textContent = `Live update at ${recDate.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`;

    currentTemp.textContent = `${data.current.temperature}°C`;
    currentCondition.textContent = data.current.condition;
    currentIcon.textContent = data.current.icon || '🌤️';

    currentHumidity.textContent = `${data.current.humidity}%`;
    currentWind.textContent = `${data.current.windSpeed} km/h`;
    currentRain.textContent = `${data.current.rainProbability}%`;

    // Insights
    peakTempEl.textContent = data.forecast.insights.peakTemp;
    tempRangeEl.textContent = data.forecast.insights.tempRange;
    uncertaintyEl.textContent = data.forecast.insights.uncertainty;

    // Chart
    initChart(
        data.forecast.labels,
        data.forecast.temperature,
        data.forecast.lower,
        data.forecast.upper
    );

    // Reset scrubber to 0 (Now)
    updateScrubberSlider(0);
}

// Fetch nowcast data from backend API
async function loadNowcast(params = {}) {
    try {
        let query = '';
        if (params.city) {
            query = `city=${encodeURIComponent(params.city)}`;
        } else if (params.lat && params.lon) {
            query = `lat=${params.lat}&lon=${params.lon}${params.name ? `&city=${encodeURIComponent(params.name)}` : ''}`;
        }

        const url = `/api/nowcast${query ? '?' + query : ''}`;
        const res = await fetch(url);
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data = await res.json();
        renderWeather(data);
    } catch (err) {
        console.error('Failed to load nowcast data:', err);
    }
}

// Scrubber input event listener
timeSlider.addEventListener('input', function() {
    updateScrubberSlider(Number(this.value));
});

// Search functionality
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

// Live suggestion autocomplete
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
            const res = await fetch(`/api/search?q=${encodeURIComponent(q)}`);
            const data = await res.json();
            if (data.results && data.results.length > 0) {
                searchSuggestions.innerHTML = data.results.map(item => `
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
        const lat = item.dataset.lat;
        const lon = item.dataset.lon;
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

// Refresh button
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

// GPS Locate button
locateBtn.addEventListener('click', () => {
    if (navigator.geolocation) {
        locateBtn.textContent = '⏳ Locating...';
        navigator.geolocation.getCurrentPosition(
            (pos) => {
                locateBtn.textContent = '📍 GPS';
                loadNowcast({
                    lat: pos.coords.latitude,
                    lon: pos.coords.longitude,
                    name: 'My Current Location'
                });
            },
            (err) => {
                locateBtn.textContent = '📍 GPS';
                alert('Could not access GPS location. Falling back to default location.');
                loadNowcast();
            },
            { timeout: 7000 }
        );
    } else {
        alert('Geolocation is not supported by your browser.');
    }
});

// Auto load default location on start
loadNowcast();
