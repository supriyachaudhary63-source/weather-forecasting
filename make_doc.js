const fs = require('fs');
const path = require('path');

// Simple CRC32 implementation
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

// Build a valid uncompressed (Store) ZIP archive buffer containing files
function createZip(files) {
  const localHeaders = [];
  const centralHeaders = [];
  let offset = 0;

  for (const file of files) {
    const dataBuf = Buffer.isBuffer(file.data) ? file.data : Buffer.from(file.data, 'utf8');
    const nameBuf = Buffer.from(file.name, 'utf8');
    const crc = crc32(dataBuf);
    const size = dataBuf.length;

    // Local file header (30 bytes + name)
    const localHeader = Buffer.alloc(30 + nameBuf.length);
    localHeader.writeUInt32LE(0x04034b50, 0); // signature
    localHeader.writeUInt16LE(20, 4);         // version needed
    localHeader.writeUInt16LE(0, 6);          // flags
    localHeader.writeUInt16LE(0, 8);          // compression (0 = stored)
    localHeader.writeUInt16LE(0, 10);         // mod time
    localHeader.writeUInt16LE(0, 12);         // mod date
    localHeader.writeUInt32LE(crc, 14);       // crc32
    localHeader.writeUInt32LE(size, 18);      // compressed size
    localHeader.writeUInt32LE(size, 22);      // uncompressed size
    localHeader.writeUInt16LE(nameBuf.length, 26); // name length
    localHeader.writeUInt16LE(0, 28);         // extra field length
    nameBuf.copy(localHeader, 30);

    localHeaders.push(localHeader, dataBuf);

    // Central directory header (46 bytes + name)
    const centralHeader = Buffer.alloc(46 + nameBuf.length);
    centralHeader.writeUInt32LE(0x02014b50, 0); // signature
    centralHeader.writeUInt16LE(20, 4);          // version made by
    centralHeader.writeUInt16LE(20, 6);          // version needed
    centralHeader.writeUInt16LE(0, 8);           // flags
    centralHeader.writeUInt16LE(0, 10);          // compression
    centralHeader.writeUInt16LE(0, 12);          // mod time
    centralHeader.writeUInt16LE(0, 14);          // mod date
    centralHeader.writeUInt32LE(crc, 16);        // crc32
    centralHeader.writeUInt32LE(size, 20);       // compressed size
    centralHeader.writeUInt32LE(size, 24);       // uncompressed size
    centralHeader.writeUInt16LE(nameBuf.length, 28);
    centralHeader.writeUInt16LE(0, 30);          // extra len
    centralHeader.writeUInt16LE(0, 32);          // comment len
    centralHeader.writeUInt16LE(0, 34);          // disk num start
    centralHeader.writeUInt16LE(0, 36);          // internal attr
    centralHeader.writeUInt32LE(0, 38);          // external attr
    centralHeader.writeUInt32LE(offset, 42);     // relative offset of local header
    nameBuf.copy(centralHeader, 46);

    centralHeaders.push(centralHeader);

    offset += localHeader.length + dataBuf.length;
  }

  const centralOffset = offset;
  let centralSize = 0;
  for (const ch of centralHeaders) {
    centralSize += ch.length;
  }

  // End of central directory record (22 bytes)
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0);                 // signature
  eocd.writeUInt16LE(0, 4);                          // disk number
  eocd.writeUInt16LE(0, 6);                          // disk with start of central dir
  eocd.writeUInt16LE(files.length, 8);               // num entries on this disk
  eocd.writeUInt16LE(files.length, 10);              // total entries
  eocd.writeUInt32LE(centralSize, 12);               // central dir size
  eocd.writeUInt32LE(centralOffset, 16);             // offset of central dir
  eocd.writeUInt16LE(0, 20);                         // comment length

  return Buffer.concat([...localHeaders, ...centralHeaders, eocd]);
}

// OpenXML Document Content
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
    <!-- Title -->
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
        <w:t>Short-Term Weather Forecaster (Nowcasting)</w:t>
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
        <w:t>Full-Stack Technical Documentation &amp; Implementation Report</w:t>
      </w:r>
    </w:p>

    <!-- Section: 1. Executive Summary -->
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
        <w:t>This project delivers a responsive Short-Term Weather Forecaster (WeatherNow), specialized in atmospheric nowcasting for a 0 to 6-hour lookahead horizon. The system couples a modern dark cyber-aesthetic frontend dashboard with a Node.js numerical nowcasting backend that combines live high-resolution meteorological models, dynamic statistical uncertainty estimation, global city geocoding, and geolocation (GPS) detection.</w:t>
      </w:r>
    </w:p>

    <!-- Section: 2. Architectural Overview -->
    <w:p>
      <w:pPr><w:spacing w:before="250" w:after="100"/></w:pPr>
      <w:r>
        <w:rPr><w:b/><w:color w:val="0B1220"/><w:sz w:val="34"/></w:rPr>
        <w:t>2. System Architecture &amp; Components</w:t>
      </w:r>
    </w:p>
    <w:p>
      <w:r>
        <w:rPr><w:b/><w:sz w:val="24"/></w:rPr>
        <w:t>A. Backend Service (server.js)</w:t>
      </w:r>
    </w:p>
    <w:p>
      <w:r>
        <w:rPr><w:sz w:val="22"/></w:rPr>
        <w:t>• Built with pure Node.js standard libraries (http, https, url, path, fs), eliminating external runtime dependency overhead and ensuring instant deployment.</w:t>
      </w:r>
    </w:p>
    <w:p>
      <w:r>
        <w:rPr><w:sz w:val="22"/></w:rPr>
        <w:t>• Provides /api/nowcast endpoint: accepts latitude, longitude, and city name parameters, queries numerical meteorological models, and computes a 7-step hourly lookahead with lower and upper confidence limits.</w:t>
      </w:r>
    </w:p>
    <w:p>
      <w:r>
        <w:rPr><w:sz w:val="22"/></w:rPr>
        <w:t>• Provides /api/search endpoint: powers real-time city autocomplete by resolving queries against the Open-Meteo Geocoding API.</w:t>
      </w:r>
    </w:p>
    <w:p>
      <w:r>
        <w:rPr><w:sz w:val="22"/></w:rPr>
        <w:t>• Robust Fallback Mechanism: Features generateSyntheticNowcast(), an algorithmic diurnal model based on solar insolation harmonics that guarantees reliable predictions even during offline or upstream connectivity failures.</w:t>
      </w:r>
    </w:p>
    <w:p>
      <w:r>
        <w:rPr><w:sz w:val="22"/></w:rPr>
        <w:t>• Security: Built-in path normalization to safeguard against path traversal vulnerabilities.</w:t>
      </w:r>
    </w:p>

    <w:p>
      <w:r>
        <w:rPr><w:b/><w:sz w:val="24"/></w:rPr>
        <w:t>B. Frontend Dashboard (index.html, style.css, script.js)</w:t>
      </w:r>
    </w:p>
    <w:p>
      <w:r>
        <w:rPr><w:sz w:val="22"/></w:rPr>
        <w:t>• Live Current Weather Station: Displays real-time temperature, WMO weather interpretation icon, conditions text, relative humidity, wind speed, and rain probability.</w:t>
      </w:r>
    </w:p>
    <w:p>
      <w:r>
        <w:rPr><w:sz w:val="22"/></w:rPr>
        <w:t>• Chart.js Uncertainty Visualizer: Visualizes the predicted temperature trajectory along with a semi-transparent confidence interval band representing atmospheric variance.</w:t>
      </w:r>
    </w:p>
    <w:p>
      <w:r>
        <w:rPr><w:sz w:val="22"/></w:rPr>
        <w:t>• Synchronized Scrubber Timeline: An interactive range slider (0 to 6 hours) that highlights graph coordinates dynamically and reveals projected temperature, humidity, wind, and rain at that exact future hour.</w:t>
      </w:r>
    </w:p>
    <w:p>
      <w:r>
        <w:rPr><w:sz w:val="22"/></w:rPr>
        <w:t>• Real-Time Search &amp; GPS Locate: Includes an autocomplete search bar with dropdown results and a one-click GPS button for automatic device location detection.</w:t>
      </w:r>
    </w:p>

    <!-- Section: 3. Mathematical & Nowcasting Model -->
    <w:p>
      <w:pPr><w:spacing w:before="250" w:after="100"/></w:pPr>
      <w:r>
        <w:rPr><w:b/><w:color w:val="0B1220"/><w:sz w:val="34"/></w:rPr>
        <w:t>3. Meteorological Nowcasting Logic</w:t>
      </w:r>
    </w:p>
    <w:p>
      <w:r>
        <w:rPr><w:sz w:val="22"/></w:rPr>
        <w:t>Atmospheric nowcasting operates on a shorter timescale (0-6 hours) than synoptic forecasting. In our system:</w:t>
      </w:r>
    </w:p>
    <w:p>
      <w:r>
        <w:rPr><w:sz w:val="22"/></w:rPr>
        <w:t>1. Uncertainty Expansion Formula: As lookahead horizon h increases from 0 to 6 hours, prediction variance increases due to atmospheric entropy:</w:t>
      </w:r>
    </w:p>
    <w:p>
      <w:pPr><w:ind w:left="400"/></w:pPr>
      <w:r>
        <w:rPr><w:b/><w:sz w:val="22"/></w:rPr>
        <w:t>Margin(h) = 0.8°C + (h × 0.45°C)</w:t>
      </w:r>
    </w:p>
    <w:p>
      <w:r>
        <w:rPr><w:sz w:val="22"/></w:rPr>
        <w:t>Lower Bound = Temperature(h) - Margin(h), Upper Bound = Temperature(h) + Margin(h).</w:t>
      </w:r>
    </w:p>
    <w:p>
      <w:r>
        <w:rPr><w:sz w:val="22"/></w:rPr>
        <w:t>2. Diurnal Cycle Modeling: When running synthetic nowcast simulations, solar irradiance is modeled sinusoidally across 24 hours, modulating surface sensible heat flux and inverse relative humidity.</w:t>
      </w:r>
    </w:p>

    <!-- Section: 4. Verification and Test Suite -->
    <w:p>
      <w:pPr><w:spacing w:before="250" w:after="100"/></w:pPr>
      <w:r>
        <w:rPr><w:b/><w:color w:val="0B1220"/><w:sz w:val="34"/></w:rPr>
        <w:t>4. Quality Assurance &amp; Test Suite (test.js)</w:t>
      </w:r>
    </w:p>
    <w:p>
      <w:r>
        <w:rPr><w:sz w:val="22"/></w:rPr>
        <w:t>An automated integration test suite was created with 10 test scenarios:</w:t>
      </w:r>
    </w:p>
    <w:p><w:r><w:rPr><w:sz w:val="22"/></w:rPr><w:t>• Test 1: HTML Dashboard root endpoint returns HTTP 200 with required UI elements.</w:t></w:r></w:p>
    <w:p><w:r><w:rPr><w:sz w:val="22"/></w:rPr><w:t>• Test 2: CSS Stylesheet delivery verification.</w:t></w:r></w:p>
    <w:p><w:r><w:rPr><w:sz w:val="22"/></w:rPr><w:t>• Test 3: JavaScript client-side bundle verification.</w:t></w:r></w:p>
    <w:p><w:r><w:rPr><w:sz w:val="22"/></w:rPr><w:t>• Test 4: Default /api/nowcast JSON schema &amp; 7-step array length validation.</w:t></w:r></w:p>
    <w:p><w:r><w:rPr><w:sz w:val="22"/></w:rPr><w:t>• Test 5: Mathematical consistency check (Lower &lt;= Predicted &lt;= Upper).</w:t></w:r></w:p>
    <w:p><w:r><w:rPr><w:sz w:val="22"/></w:rPr><w:t>• Test 6: Coordinate-specific nowcast calculation (latitude &amp; longitude parameters).</w:t></w:r></w:p>
    <w:p><w:r><w:rPr><w:sz w:val="22"/></w:rPr><w:t>• Test 7: City geocoding search (/api/search?q=Tokyo) returning valid geographic coordinates.</w:t></w:r></w:p>
    <w:p><w:r><w:rPr><w:sz w:val="22"/></w:rPr><w:t>• Test 8: Search API query validation (returns HTTP 400 when missing q parameter).</w:t></w:r></w:p>
    <w:p><w:r><w:rPr><w:sz w:val="22"/></w:rPr><w:t>• Test 9: Directory traversal attack rejection.</w:t></w:r></w:p>
    <w:p><w:r><w:rPr><w:sz w:val="22"/></w:rPr><w:t>• Test 10: 404 response handling for nonexistent assets.</w:t></w:r></w:p>

    <!-- Section: 5. How to Run -->
    <w:p>
      <w:pPr><w:spacing w:before="250" w:after="100"/></w:pPr>
      <w:r>
        <w:rPr><w:b/><w:color w:val="0B1220"/><w:sz w:val="34"/></w:rPr>
        <w:t>5. Execution &amp; Deployment Instructions</w:t>
      </w:r>
    </w:p>
    <w:p>
      <w:r>
        <w:rPr><w:sz w:val="22"/></w:rPr>
        <w:t>1. Start the application:</w:t>
      </w:r>
    </w:p>
    <w:p>
      <w:pPr><w:ind w:left="400"/></w:pPr>
      <w:r>
        <w:rPr><w:b/><w:sz w:val="22"/></w:rPr>
        <w:t>node server.js</w:t>
      </w:r>
    </w:p>
    <w:p>
      <w:r>
        <w:rPr><w:sz w:val="22"/></w:rPr>
        <w:t>2. Open your web browser and navigate to: http://localhost:3000</w:t>
      </w:r>
    </w:p>
    <w:p>
      <w:r>
        <w:rPr><w:sz w:val="22"/></w:rPr>
        <w:t>3. Use the search bar to look up any worldwide city or click '📍 GPS' to nowcast your local coordinates.</w:t>
      </w:r>
    </w:p>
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
console.log(`Successfully generated Word Document at: ${outputPath}`);
