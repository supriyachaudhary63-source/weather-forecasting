const fs = require('fs');
const path = require('path');

// CRC32 helper
function makeCrcTable() {
  let c;
  const table = [];
  for (let n = 0; n < 256; n++) {
    c = n;
    for (let k = 0; k < 8; k++) {
      c = ((c & 1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1));
    }
    table[n] = c;
  }
  return table;
}

const crcTable = makeCrcTable();
function crc32(buf) {
  let crc = 0 ^ (-1);
  for (let i = 0; i < buf.length; i++) {
    crc = (crc >>> 8) ^ crcTable[(crc ^ buf[i]) & 0xFF];
  }
  return (crc ^ (-1)) >>> 0;
}

// Build valid uncompressed ZIP
function createZip(files) {
  const localHeaders = [];
  const centralHeaders = [];
  let offset = 0;

  for (const file of files) {
    const dataBuf = Buffer.isBuffer(file.data) ? file.data : Buffer.from(file.data, 'utf8');
    const nameBuf = Buffer.from(file.name, 'utf8');
    const crc = crc32(dataBuf);
    const size = dataBuf.length;

    const localHeader = Buffer.alloc(30 + nameBuf.length);
    localHeader.writeUInt32LE(0x04034b50, 0);
    localHeader.writeUInt16LE(20, 4);
    localHeader.writeUInt16LE(0, 6);
    localHeader.writeUInt16LE(0, 8);
    localHeader.writeUInt16LE(0, 10);
    localHeader.writeUInt16LE(0, 12);
    localHeader.writeUInt32LE(crc, 14);
    localHeader.writeUInt32LE(size, 18);
    localHeader.writeUInt32LE(size, 22);
    localHeader.writeUInt16LE(nameBuf.length, 26);
    localHeader.writeUInt16LE(0, 28);
    nameBuf.copy(localHeader, 30);

    localHeaders.push(localHeader, dataBuf);

    const centralHeader = Buffer.alloc(46 + nameBuf.length);
    centralHeader.writeUInt32LE(0x02014b50, 0);
    centralHeader.writeUInt16LE(20, 4);
    centralHeader.writeUInt16LE(20, 6);
    centralHeader.writeUInt16LE(0, 8);
    centralHeader.writeUInt16LE(0, 10);
    centralHeader.writeUInt16LE(0, 12);
    centralHeader.writeUInt32LE(crc, 16);
    centralHeader.writeUInt32LE(size, 20);
    centralHeader.writeUInt32LE(size, 24);
    centralHeader.writeUInt16LE(nameBuf.length, 28);
    centralHeader.writeUInt16LE(0, 30);
    centralHeader.writeUInt16LE(0, 32);
    centralHeader.writeUInt16LE(0, 34);
    centralHeader.writeUInt16LE(0, 36);
    centralHeader.writeUInt32LE(0, 38);
    centralHeader.writeUInt32LE(offset, 42);
    nameBuf.copy(centralHeader, 46);

    centralHeaders.push(centralHeader);

    offset += localHeader.length + dataBuf.length;
  }

  const centralOffset = offset;
  let centralSize = 0;
  for (const ch of centralHeaders) {
    centralSize += ch.length;
  }

  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0);
  eocd.writeUInt16LE(0, 4);
  eocd.writeUInt16LE(0, 6);
  eocd.writeUInt16LE(files.length, 8);
  eocd.writeUInt16LE(files.length, 10);
  eocd.writeUInt32LE(centralSize, 12);
  eocd.writeUInt32LE(centralOffset, 16);
  eocd.writeUInt16LE(0, 20);

  return Buffer.concat([...localHeaders, ...centralHeaders, eocd]);
}

const contentTypesXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>
</Types>`;

const rootRelsXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>
</Relationships>`;

const documentXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
  <w:body>
    <!-- Document Title -->
    <w:p>
      <w:pPr>
        <w:jc w:val="center"/>
        <w:spacing w:before="300" w:after="150"/>
      </w:pPr>
      <w:r>
        <w:rPr>
          <w:b/>
          <w:color w:val="164E75"/>
          <w:sz w:val="56"/>
        </w:rPr>
        <w:t>Short-Term Weather Forecaster (WeatherNow)</w:t>
      </w:r>
    </w:p>

    <!-- Subtitle -->
    <w:p>
      <w:pPr>
        <w:jc w:val="center"/>
        <w:spacing w:after="400"/>
      </w:pPr>
      <w:r>
        <w:rPr>
          <w:i/>
          <w:color w:val="475569"/>
          <w:sz w:val="26"/>
        </w:rPr>
        <w:t>Full-Stack Technical Documentation, Mobile Architecture &amp; Deployment Guide</w:t>
      </w:r>
    </w:p>

    <!-- Section 1 -->
    <w:p>
      <w:pPr><w:spacing w:before="250" w:after="100"/></w:pPr>
      <w:r>
        <w:rPr><w:b/><w:color w:val="0B1220"/><w:sz w:val="34"/></w:rPr>
        <w:t>1. Executive Summary</w:t>
      </w:r>
    </w:p>
    <w:p>
      <w:r>
        <w:rPr><w:sz w:val="22"/></w:rPr>
        <w:t>The Short-Term Weather Forecaster (WeatherNow) is a real-time atmospheric nowcasting web application engineered for lookahead horizons of 0 to 6 hours. The application bridges dynamic meteorological models with a responsive, dark cyber-aesthetic user interface. Key updates include full mobile phone responsiveness, a dual-mode client architecture supporting both local Node.js and static web hosting (e.g. GitHub Pages), and smart IP-based geolocation fallback for devices where browser GPS is restricted.</w:t>
      </w:r>
    </w:p>

    <!-- Section 2 -->
    <w:p>
      <w:pPr><w:spacing w:before="250" w:after="100"/></w:pPr>
      <w:r>
        <w:rPr><w:b/><w:color w:val="0B1220"/><w:sz w:val="34"/></w:rPr>
        <w:t>2. Architectural Design &amp; Dual-Mode Engine</w:t>
      </w:r>
    </w:p>
    <w:p>
      <w:r>
        <w:rPr><w:b/><w:sz w:val="24"/></w:rPr>
        <w:t>A. Backend Service (server.js)</w:t>
      </w:r>
    </w:p>
    <w:p><w:r><w:rPr><w:sz w:val="22"/></w:rPr><w:t>• Zero-Dependency Node.js: Implemented purely using core Node modules (http, https, url, path, fs) for lightweight execution without npm bloat.</w:t></w:r></w:p>
    <w:p><w:r><w:rPr><w:sz w:val="22"/></w:rPr><w:t>• 0.0.0.0 Binding: Configured to listen on all network interfaces, enabling seamless local LAN testing from smartphones and tablets over Wi-Fi.</w:t></w:r></w:p>
    <w:p><w:r><w:rPr><w:sz w:val="22"/></w:rPr><w:t>• Endpoints: /api/nowcast (computes 7-hour trajectory with uncertainty bounds) and /api/search (city geocoding autocomplete).</w:t></w:r></w:p>
    <w:p><w:r><w:rPr><w:sz w:val="22"/></w:rPr><w:t>• Diurnal Fallback Simulator: Built-in generateSyntheticNowcast() guarantees uninterrupted operation using solar radiation formulas even if external APIs or network connectivity fail.</w:t></w:r></w:p>
    <w:p><w:r><w:rPr><w:sz w:val="22"/></w:rPr><w:t>• Security: Path normalization protects against directory traversal vulnerabilities.</w:t></w:r></w:p>

    <w:p>
      <w:r>
        <w:rPr><w:b/><w:sz w:val="24"/></w:rPr>
        <w:t>B. Dual-Mode Client-Side Architecture (script.js)</w:t>
      </w:r>
    </w:p>
    <w:p><w:r><w:rPr><w:sz w:val="22"/></w:rPr><w:t>• Autonomous Client Mode: script.js can connect directly to the Open-Meteo REST APIs and geocoding services. This allows the application to be deployed as a completely static, serverless website (GitHub Pages, Netlify, Vercel) without needing a running server.</w:t></w:r></w:p>
    <w:p><w:r><w:rPr><w:sz w:val="22"/></w:rPr><w:t>• Smart GPS &amp; IP Geolocation: Browsers block hardware GPS over HTTP connections. The application implements an automated fallback: it queries ipapi.co to obtain high-accuracy city and coordinate data when GPS permissions or HTTPS constraints prevent hardware location access.</w:t></w:r></w:p>
    <w:p><w:r><w:rPr><w:sz w:val="22"/></w:rPr><w:t>• Synchronized Scrubber Timeline: An interactive range slider (0 to 6h) highlights graph data points in Chart.js and updates projected temperature, humidity, wind, and rain indicators in real time.</w:t></w:r></w:p>

    <!-- Section 3 -->
    <w:p>
      <w:pPr><w:spacing w:before="250" w:after="100"/></w:pPr>
      <w:r>
        <w:rPr><w:b/><w:color w:val="0B1220"/><w:sz w:val="34"/></w:rPr>
        <w:t>3. Mobile Phone &amp; Tablet Responsiveness (style.css)</w:t>
      </w:r>
    </w:p>
    <w:p><w:r><w:rPr><w:sz w:val="22"/></w:rPr><w:t>The user interface has been comprehensively optimized for mobile devices across standard breakpoints (900px, 650px, and 380px):</w:t></w:r></w:p>
    <w:p><w:r><w:rPr><w:sz w:val="22"/></w:rPr><w:t>• Flexible Header: The search box expands across the full viewport on smartphones, placing the Search and GPS buttons into touch-friendly flex controls.</w:t></w:r></w:p>
    <w:p><w:r><w:rPr><w:sz w:val="22"/></w:rPr><w:t>• Dynamic Typography: Large temperature displays adapt from 56px on desktop down to 42px/38px on narrow screens to eliminate horizontal scrolling.</w:t></w:r></w:p>
    <w:p><w:r><w:rPr><w:sz w:val="22"/></w:rPr><w:t>• Adaptive Chart Canvas: Chart height scales from 300px to 220px (and 190px on compact screens), maintaining clean aspect ratios and legible confidence bands.</w:t></w:r></w:p>
    <w:p><w:r><w:rPr><w:sz w:val="22"/></w:rPr><w:t>• Stacked Metrics &amp; Insights: 3-column metric cards gracefully reorder into single-column or dual-column cards with touch padding.</w:t></w:r></w:p>

    <!-- Section 4 -->
    <w:p>
      <w:pPr><w:spacing w:before="250" w:after="100"/></w:pPr>
      <w:r>
        <w:rPr><w:b/><w:color w:val="0B1220"/><w:sz w:val="34"/></w:rPr>
        <w:t>4. Mathematical Nowcasting Formulation</w:t>
      </w:r>
    </w:p>
    <w:p><w:r><w:rPr><w:sz w:val="22"/></w:rPr><w:t>1. Statistical Confidence Bounds: Prediction variance grows monotonically with time horizon h (0 to 6 hours):</w:t></w:r></w:p>
    <w:p>
      <w:pPr><w:ind w:left="400"/></w:pPr>
      <w:r><w:rPr><w:b/><w:sz w:val="22"/></w:rPr><w:t>Margin(h) = 0.8°C + (h × 0.45°C)</w:t></w:r>
    </w:p>
    <w:p><w:r><w:rPr><w:sz w:val="22"/></w:rPr><w:t>Lower Limit = Temp(h) - Margin(h), Upper Limit = Temp(h) + Margin(h).</w:t></w:r></w:p>
    <w:p><w:r><w:rPr><w:sz w:val="22"/></w:rPr><w:t>2. Diurnal Cycle Simulation: Offline estimates use solar insolation harmonics: T(t) = T_base + A × sin((t/24) × 2π - π/2).</w:t></w:r></w:p>

    <!-- Section 5 -->
    <w:p>
      <w:pPr><w:spacing w:before="250" w:after="100"/></w:pPr>
      <w:r>
        <w:rPr><w:b/><w:color w:val="0B1220"/><w:sz w:val="34"/></w:rPr>
        <w:t>5. Automated Quality Assurance Suite (test.js)</w:t>
      </w:r>
    </w:p>
    <w:p><w:r><w:rPr><w:sz w:val="22"/></w:rPr><w:t>The automated test suite verifies 10 core integration requirements:</w:t></w:r></w:p>
    <w:p><w:r><w:rPr><w:sz w:val="22"/></w:rPr><w:t>1. HTML Dashboard root availability (HTTP 200)</w:t></w:r></w:p>
    <w:p><w:r><w:rPr><w:sz w:val="22"/></w:rPr><w:t>2. CSS Stylesheet delivery</w:t></w:r></w:p>
    <w:p><w:r><w:rPr><w:sz w:val="22"/></w:rPr><w:t>3. JavaScript client script delivery</w:t></w:r></w:p>
    <w:p><w:r><w:rPr><w:sz w:val="22"/></w:rPr><w:t>4. /api/nowcast schema and 7-element hourly array length</w:t></w:r></w:p>
    <w:p><w:r><w:rPr><w:sz w:val="22"/></w:rPr><w:t>5. Verification that Lower &lt;= Predicted &lt;= Upper for all steps</w:t></w:r></w:p>
    <w:p><w:r><w:rPr><w:sz w:val="22"/></w:rPr><w:t>6. Coordinate-specific nowcast calculations</w:t></w:r></w:p>
    <w:p><w:r><w:rPr><w:sz w:val="22"/></w:rPr><w:t>7. Geocoding city search API (/api/search)</w:t></w:r></w:p>
    <w:p><w:r><w:rPr><w:sz w:val="22"/></w:rPr><w:t>8. Input validation error handling (HTTP 400 for empty search)</w:t></w:r></w:p>
    <w:p><w:r><w:rPr><w:sz w:val="22"/></w:rPr><w:t>9. Directory traversal attack defense</w:t></w:r></w:p>
    <w:p><w:r><w:rPr><w:sz w:val="22"/></w:rPr><w:t>10. 404 response handling for nonexistent routes</w:t></w:r></w:p>

    <!-- Section 6 -->
    <w:p>
      <w:pPr><w:spacing w:before="250" w:after="100"/></w:pPr>
      <w:r>
        <w:rPr><w:b/><w:color w:val="0B1220"/><w:sz w:val="34"/></w:rPr>
        <w:t>6. Deployment &amp; Public Hosting Instructions</w:t>
      </w:r>
    </w:p>
    <w:p><w:r><w:rPr><w:b/><w:sz w:val="22"/></w:rPr><w:t>A. Local &amp; LAN Deployment (Phone on Wi-Fi):</w:t></w:r></w:p>
    <w:p><w:r><w:rPr><w:sz w:val="22"/></w:rPr><w:t>Execute 'node server.js'. Open http://localhost:3000 on your PC or http://&lt;your-local-ip&gt;:3000 on your phone connected to the same Wi-Fi network.</w:t></w:r></w:p>
    <w:p><w:r><w:rPr><w:b/><w:sz w:val="22"/></w:rPr><w:t>B. Free Live Public Website (GitHub Pages):</w:t></w:r></w:p>
    <w:p><w:r><w:rPr><w:sz w:val="22"/></w:rPr><w:t>In the GitHub repository settings, navigate to Pages &gt; Source &gt; Deploy from Branch (main / root). Because the client supports direct API fetching, the site will immediately be live publicly with full HTTPS security and native hardware GPS support.</w:t></w:r></w:p>
  </w:body>
</w:document>`;

const files = [
  { name: '[Content_Types].xml', data: contentTypesXml },
  { name: '_rels/.rels', data: rootRelsXml },
  { name: 'word/document.xml', data: documentXml }
];

const zipBuffer = createZip(files);
const outputPath = path.join(__dirname, 'Weather_Nowcaster_Project_Documentation.docx');
fs.writeFileSync(outputPath, zipBuffer);
console.log(`Updated Word Document generated at: ${outputPath}`);
