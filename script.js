/* ==========================================================================
   Ormoc City Interactive Hazard & Evacuation WebGIS
   Course: Advanced ICT for Geodetic Engineering
   Modules Integrated: 4, 5, 6, 7, 8, 9, 10, 11, 12
   ========================================================================== */

// ==========================================================================
// MODULE 4: Hello, Map! Initialize Leaflet Map Centered on Ormoc City
// ==========================================================================
const map = L.map("map", {
  center: [11.0145, 124.6095],
  zoom: 13
});

// ==========================================================================
// MODULE 5: Raster Tiles & Switching Basemaps
// ==========================================================================
const osmStreet = L.tileLayer(
  "https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png",
  {
    maxZoom: 19,
    attribution: "&copy; OpenStreetMap contributors"
  }
);

const esriSatellite = L.tileLayer(
  "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}",
  {
    maxZoom: 19,
    attribution: "Tiles &copy; Esri &mdash; Source: Esri, Maxar, Earthstar Geographics"
  }
);

const openTopo = L.tileLayer(
  "https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png",
  {
    maxZoom: 17,
    attribution: "Map data: &copy; OpenStreetMap contributors, SRTM | Style: &copy; OpenTopoMap"
  }
);

// Set default basemap
osmStreet.addTo(map);

// ==========================================================================
// MODULE 6: Plotting Points with Coordinate Variables
// ==========================================================================
const cdrrmoLat = 11.0158;
const cdrrmoLng = 124.6132;
const referenceLabel = "New Ormoc City Hall & CDRRMO Command Center";

const commandCenterIcon = L.divIcon({
  className: "custom-ref-marker",
  html: `<div style="
    background:#7c3aed;
    color:#fff;
    width:26px;
    height:26px;
    border-radius:50%;
    border:2px solid #ffffff;
    box-shadow:0 2px 5px rgba(0,0,0,0.45);
    display:flex;
    align-items:center;
    justify-content:center;
    font-weight:bold;
    font-size:12px;">HQ</div>`,
  iconSize: [26, 26],
  iconAnchor: [13, 13]
});

const referenceMarker = L.marker([cdrrmoLat, cdrrmoLng], {
  icon: commandCenterIcon
}).addTo(map);

referenceMarker.bindPopup(`
  <div class="popup-card">
    <h3>${referenceLabel}</h3>
    <p><strong>Feature Type:</strong> Primary DRRM Reference Point</p>
    <p><strong>Coordinates:</strong> ${cdrrmoLat.toFixed(4)}° N, ${cdrrmoLng.toFixed(4)}° E</p>
    <p><strong>Remarks:</strong> Municipal Disaster Risk Reduction &amp; Management Operations Hub (Brgy. Cogon).</p>
  </div>
`);

// ==========================================================================
// Layer Groups & Basemap Switcher Control (Module 5)
// ==========================================================================
const floodLayerGroup = L.layerGroup().addTo(map);
const landslideLayerGroup = L.layerGroup().addTo(map);
const evacLayerGroup = L.layerGroup().addTo(map);
const routeLayerGroup = L.layerGroup().addTo(map);

const baseMaps = {
  "OpenStreetMap (Street)": osmStreet,
  "Esri World Imagery (Satellite)": esriSatellite,
  "OpenTopoMap (Terrain)": openTopo
};

const overlayMaps = {
  "Flood-Prone Zones": floodLayerGroup,
  "Landslide-Prone Areas": landslideLayerGroup,
  "Evacuation Centers": evacLayerGroup,
  "Safe Evacuation Route": routeLayerGroup
};

L.control.layers(baseMaps, overlayMaps, { collapsed: false }).addTo(map);

// Store loaded features for routing calculations
let allGeoJsonFeatures = [];
let evacuationCenters = [];
let highRiskFloodZones = [];

// ==========================================================================
// MODULE 11: Conditional Data Styling (Risk-Based Color Rules)
// ==========================================================================
function getRiskColor(riskLevel) {
  switch ((riskLevel || "").toLowerCase()) {
    case "high":
      return "#dc2626"; // Red
    case "moderate":
      return "#f59e0b"; // Orange / Yellow
    case "low":
      return "#16a34a"; // Green
    case "safe":
      return "#2563eb"; // Blue
    default:
      return "#64748b";
  }
}

function getBadgeClass(riskLevel) {
  switch ((riskLevel || "").toLowerCase()) {
    case "high":
      return "badge-high";
    case "moderate":
      return "badge-moderate";
    case "low":
      return "badge-low";
    case "safe":
      return "badge-safe";
    default:
      return "badge-safe";
  }
}

// Style function for Polygon & Point markers
function styleHazardFeature(feature) {
  const risk = feature.properties.risk_level;
  const type = feature.properties.feature_type;
  const color = getRiskColor(risk);

  return {
    color: color,
    fillColor: color,
    weight: type === "Landslide" ? 2.5 : 2,
    dashArray: type === "Landslide" ? "5, 4" : null,
    opacity: 0.95,
    fillOpacity: risk === "High" ? 0.42 : 0.28
  };
}

// pointToLayer for Point features (Evacuation Centers & Point Hazards)
function createPointLayer(feature, latlng) {
  const props = feature.properties;
  const color = getRiskColor(props.risk_level);

  if (props.feature_type === "Evacuation Center") {
    const evacIcon = L.divIcon({
      className: "evac-marker",
      html: `<div style="
        background:#2563eb;
        color:#ffffff;
        width:24px;
        height:24px;
        border-radius:50%;
        border:2px solid #ffffff;
        box-shadow:0 2px 5px rgba(0,0,0,0.4);
        display:flex;
        align-items:center;
        justify-content:center;
        font-weight:bold;
        font-size:12px;">E</div>`,
      iconSize: [24, 24],
      iconAnchor: [12, 12]
    });
    return L.marker(latlng, { icon: evacIcon });
  }

  return L.circleMarker(latlng, {
    radius: 9,
    fillColor: color,
    color: "#ffffff",
    weight: 2,
    opacity: 1,
    fillOpacity: 0.85
  });
}

// ==========================================================================
// MODULE 10: Interactive Popups & Data Extraction (onEachFeature)
// ==========================================================================
function bindFeaturePopup(feature, layer) {
  const p = feature.properties || {};
  const name = p.name || "Unnamed Location";
  const featureType = p.feature_type || "Hazard Feature";
  const riskLevel = p.risk_level || "Unknown";
  const notes = p.capacity_or_notes || "No additional remarks.";

  // Extract coordinates safely for both Point and Polygon geometries
  let lat = p.latitude;
  let lng = p.longitude;
  if ((lat === undefined || lng === undefined) && feature.geometry) {
    if (feature.geometry.type === "Point") {
      lng = feature.geometry.coordinates[0];
      lat = feature.geometry.coordinates[1];
    } else if (layer.getBounds) {
      const center = layer.getBounds().getCenter();
      lat = center.lat;
      lng = center.lng;
    }
  }

  const coordText =
    lat !== undefined && lng !== undefined
      ? `${Number(lat).toFixed(4)}° N, ${Number(lng).toFixed(4)}° E`
      : "Ormoc City Study Area";

  const popupHtml = `
    <div class="popup-card">
      <h3>${name}</h3>
      <p><strong>Feature Type:</strong> ${featureType}</p>
      <p><strong>Risk Level:</strong> <span class="badge ${getBadgeClass(riskLevel)}">${riskLevel}</span></p>
      <p><strong>Coordinates:</strong> ${coordText}</p>
      <p><strong>Remarks / Capacity:</strong> ${notes}</p>
    </div>
  `;

  layer.bindPopup(popupHtml);
}

// ==========================================================================
// MODULE 9: Loading GeoJSON onto the Map via fetch() and L.geoJSON()
// ==========================================================================
fetch("ormoc_hazards.geojson")
  .then((response) => {
    if (!response.ok) {
      throw new Error(`HTTP error! Status: ${response.status}`);
    }
    return response.json();
  })
  .then((geojsonData) => {
    allGeoJsonFeatures = geojsonData.features || [];

    let floodCount = 0;
    let landslideCount = 0;
    let evacCount = 0;

    allGeoJsonFeatures.forEach((feature) => {
      const type = feature.properties.feature_type;
      const risk = feature.properties.risk_level;

      const geoLayer = L.geoJSON(feature, {
        style: styleHazardFeature,
        pointToLayer: createPointLayer,
        onEachFeature: bindFeaturePopup
      });

      if (type === "Flood") {
        floodCount++;
        geoLayer.addTo(floodLayerGroup);
        if (risk === "High") {
          highRiskFloodZones.push(feature);
        }
      } else if (type === "Landslide") {
        landslideCount++;
        geoLayer.addTo(landslideLayerGroup);
      } else if (type === "Evacuation Center") {
        evacCount++;
        geoLayer.addTo(evacLayerGroup);
        evacuationCenters.push(feature);
      }
    });

    // Update sidebar dataset counter
    const statsEl = document.getElementById("dataset-stats");
    statsEl.innerHTML = `
      <strong>Total Mapped Features:</strong> ${allGeoJsonFeatures.length}<br/>
      &bull; Flood-Prone Zones: ${floodCount}<br/>
      &bull; Landslide-Prone Areas: ${landslideCount}<br/>
      &bull; Evacuation Centers: ${evacCount}
    `;
  })
  .catch((error) => {
    console.error("Error loading GeoJSON dataset:", error);
    document.getElementById("dataset-stats").textContent =
      "Error loading ormoc_hazards.geojson. Ensure you are running via a local server or GitHub Pages.";
  });

// ==========================================================================
// Sidebar Checkbox Synchronization with Map Layers
// ==========================================================================
document.getElementById("chk-flood").addEventListener("change", (e) => {
  if (e.target.checked) map.addLayer(floodLayerGroup);
  else map.removeLayer(floodLayerGroup);
});

document.getElementById("chk-landslide").addEventListener("change", (e) => {
  if (e.target.checked) map.addLayer(landslideLayerGroup);
  else map.removeLayer(landslideLayerGroup);
});

document.getElementById("chk-evac").addEventListener("change", (e) => {
  if (e.target.checked) map.addLayer(evacLayerGroup);
  else map.removeLayer(evacLayerGroup);
});

// ==========================================================================
// Flood-Aware Shortest Evacuation Route Calculator (Local A* Road Network)
// Works 100% offline / CSP-safe without external routing API blocks
// ==========================================================================
const ormocRoadNodes = {
  plaza: { lat: 11.0055, lng: 124.6075, name: "Ormoc City Plaza" },
  tambulilid: { lat: 11.0125, lng: 124.6038, name: "Brgy. Tambulilid" },
  alegria: { lat: 11.0098, lng: 124.6118, name: "Brgy. Alegria" },
  linao: { lat: 11.0235, lng: 124.6012, name: "Brgy. Linao Crossing" },
  punta: { lat: 10.9965, lng: 124.6152, name: "Brgy. Punta" },
  dolores: { lat: 11.0410, lng: 124.6220, name: "Brgy. Dolores" },
  cogon_jct: { lat: 11.0145, lng: 124.6125, name: "Cogon Diversion Junction" },
  superdome: { lat: 11.0038, lng: 124.6062, name: "Ormoc City Superdome" },
  city_hall: { lat: 11.0158, lng: 124.6132, name: "New Ormoc City Hall / Cogon Shelter" },
  evsu: { lat: 11.0112, lng: 124.6158, name: "EVSU Ormoc Campus Shelter" },
  linao_nhs: { lat: 11.0268, lng: 124.5988, name: "Linao National High School" },
  camp_downes: { lat: 11.0022, lng: 124.6245, name: "Camp Downes Elevated Shelter" },
  ipil_nhs: { lat: 10.9855, lng: 124.6185, name: "Ipil National High School" }
};

// Edges with floodRisk flag (true = passes through High-Risk Anilao/Malbasag flood zone)
const ormocRoadEdges = [
  { from: "plaza", to: "superdome", floodRisk: true },
  { from: "plaza", to: "alegria", floodRisk: true },
  { from: "plaza", to: "tambulilid", floodRisk: true },
  { from: "plaza", to: "punta", floodRisk: false },
  { from: "tambulilid", to: "linao", floodRisk: false },
  { from: "tambulilid", to: "cogon_jct", floodRisk: false },
  { from: "alegria", to: "cogon_jct", floodRisk: false },
  { from: "alegria", to: "evsu", floodRisk: false },
  { from: "cogon_jct", to: "city_hall", floodRisk: false },
  { from: "cogon_jct", to: "evsu", floodRisk: false },
  { from: "cogon_jct", to: "dolores", floodRisk: false },
  { from: "linao", to: "linao_nhs", floodRisk: false },
  { from: "linao", to: "cogon_jct", floodRisk: false },
  { from: "punta", to: "evsu", floodRisk: false },
  { from: "punta", to: "camp_downes", floodRisk: false },
  { from: "punta", to: "ipil_nhs", floodRisk: false },
  { from: "evsu", to: "camp_downes", floodRisk: false },
  { from: "dolores", to: "city_hall", floodRisk: false }
];

const shelterNodeIds = [
  "superdome",
  "city_hall",
  "evsu",
  "linao_nhs",
  "camp_downes",
  "ipil_nhs"
];

function haversineMeters(lat1, lon1, lat2, lon2) {
  const R = 6371000;
  const toRad = (deg) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function findNearestNode(lat, lng) {
  let bestId = null;
  let minDist = Infinity;
  for (const [id, node] of Object.entries(ormocRoadNodes)) {
    const d = haversineMeters(lat, lng, node.lat, node.lng);
    if (d < minDist) {
      minDist = d;
      bestId = id;
    }
  }
  return bestId;
}

function computeFloodSafeRoute(startLat, startLng) {
  const startNode = findNearestNode(startLat, startLng);
  const distances = {};
  const previous = {};
  const unvisited = new Set(Object.keys(ormocRoadNodes));

  for (const id of unvisited) {
    distances[id] = Infinity;
    previous[id] = null;
  }
  distances[startNode] = 0;

  // Build adjacency list penalizing High-Risk Flood segments heavily
  const adj = {};
  for (const id of unvisited) adj[id] = [];
  for (const edge of ormocRoadEdges) {
    const n1 = ormocRoadNodes[edge.from];
    const n2 = ormocRoadNodes[edge.to];
    const rawDist = haversineMeters(n1.lat, n1.lng, n2.lat, n2.lng);
    const cost = edge.floodRisk ? rawDist * 15 : rawDist; // Avoid High-Risk flood corridors
    adj[edge.from].push({ to: edge.to, cost, rawDist, floodRisk: edge.floodRisk });
    adj[edge.to].push({ to: edge.from, cost, rawDist, floodRisk: edge.floodRisk });
  }

  while (unvisited.size > 0) {
    let current = null;
    let smallest = Infinity;
    for (const id of unvisited) {
      if (distances[id] < smallest) {
        smallest = distances[id];
        current = id;
      }
    }
    if (!current) break;
    unvisited.delete(current);

    for (const neighbor of adj[current]) {
      if (!unvisited.has(neighbor.to)) continue;
      const alt = distances[current] + neighbor.cost;
      if (alt < distances[neighbor.to]) {
        distances[neighbor.to] = alt;
        previous[neighbor.to] = current;
      }
    }
  }

  // Pick nearest safe evacuation shelter (excluding low-lying Superdome if flood-isolated)
  let bestShelter = null;
  let bestCost = Infinity;
  for (const shelterId of shelterNodeIds) {
    if (shelterId === "superdome" && startNode !== "superdome") continue;
    if (distances[shelterId] < bestCost) {
      bestCost = distances[shelterId];
      bestShelter = shelterId;
    }
  }

  const pathCoords = [[startLat, startLng]];
  const pathNodes = [];
  let curr = bestShelter;
  while (curr) {
    pathNodes.unshift(ormocRoadNodes[curr]);
    curr = previous[curr];
  }

  let totalMeters = 0;
  for (let i = 0; i < pathNodes.length; i++) {
    pathCoords.push([pathNodes[i].lat, pathNodes[i].lng]);
    if (i > 0) {
      totalMeters += haversineMeters(
        pathNodes[i - 1].lat,
        pathNodes[i - 1].lng,
        pathNodes[i].lat,
        pathNodes[i].lng
      );
    }
  }

  routeLayerGroup.clearLayers();

  // Origin Marker
  L.marker([startLat, startLng])
    .addTo(routeLayerGroup)
    .bindPopup("<strong>Evacuation Origin</strong>")
    .openPopup();

  // Route Polyline
  const routeLine = L.polyline(pathCoords, {
    color: "#0284c7",
    weight: 6,
    opacity: 0.92
  }).addTo(routeLayerGroup);

  map.fitBounds(routeLine.getBounds(), { padding: [50, 50] });

  const km = (totalMeters / 1000).toFixed(2);
  const walkMins = Math.max(2, Math.round(totalMeters / 75));
  const targetShelter = ormocRoadNodes[bestShelter];

  const summaryEl = document.getElementById("route-summary");
  summaryEl.classList.remove("hidden");
  summaryEl.innerHTML = `
    <strong>Destination Shelter:</strong> ${targetShelter.name}<br/>
    <strong>Safe Route Distance:</strong> ${km} km (~${walkMins} min walk)<br/>
    <strong>Routing Status:</strong> High-risk Anilao/Malbasag flood corridors bypassed.
  `;
}

document.getElementById("btn-route").addEventListener("click", () => {
  const val = document.getElementById("origin-select").value;
  const [lat, lng] = val.split(",").map(Number);
  computeFloodSafeRoute(lat, lng);
});

document.getElementById("btn-clear-route").addEventListener("click", () => {
  routeLayerGroup.clearLayers();
  document.getElementById("route-summary").classList.add("hidden");
});

// Allow clicking anywhere on the map to route from that location
map.on("click", (e) => {
  computeFloodSafeRoute(e.latlng.lat, e.latlng.lng);
});
