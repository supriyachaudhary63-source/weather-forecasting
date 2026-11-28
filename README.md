# Weather Nowcasting & Short-Term Forecaster

A short-term weather nowcasting web application built with a Node.js backend and an interactive responsive dashboard.

## Features
- **Real-Time Nowcasting API**: Connects to atmospheric meteorological models (`/api/nowcast`) to provide short-term 6-hour predictions.
- **Dynamic Uncertainty Range**: Generates physical confidence intervals (± uncertainty band) representing atmospheric variance as the lookahead horizon extends.
- **City Search & Autocomplete**: Search any global city (`/api/search`) with real-time suggestion dropdown.
- **GPS Location Detection**: One-click geolocation detection to view nowcast for current coordinates.
- **Interactive Scrubber**: Hourly slider allowing inspection of predicted temperature, humidity, wind speed, and rain probability at any future hour with synchronized Chart.js highlighting.
- **Live Forecast Insights**: Peak temperature, projected span range, and maximum uncertainty metric cards.
- **Pure Node.js Backend**: Zero third-party backend dependencies needed—runs out of the box with Node.js built-ins.

## Quick Start

1. Start the server:
```bash
node server.js
```

2. Open your browser and navigate to:
```
http://localhost:3000
```

## API Endpoints
- `GET /api/nowcast?lat=<latitude>&lon=<longitude>&city=<name>`
- `GET /api/search?q=<city_name>`
- `GET /`: Serves the dashboard (`index.html`)
