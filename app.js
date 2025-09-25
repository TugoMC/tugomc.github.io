// Application State
let state = {
    zones: [], // Changed from points to zones
    segments: [],
    routes: [], // Add routes as combinations of segments
    map: null,
    markers: {},
    polylines: {},
    selectedZone: null,
    selectedSegment: null,
    selectedRoute: null,
    isAddingZone: false, // Changed from isAddingPoint to isAddingZone
    isDrawingSegment: false,
    draggedMarker: null,
    drawingSegment: null,
    drawnPolyline: null,
    drawnPoints: []
};

// DOM Elements
const elements = {
    map: document.getElementById('map'),
    zonesList: document.getElementById('pointsList'), // Keep the same ID but refer to zones
    segmentsList: document.getElementById('segmentsList'),
    zoneSearch: document.getElementById('pointSearch'), // Keep the same ID but refer to zones
    segmentSearch: document.getElementById('segmentSearch'),
    jsonData: document.getElementById('jsonData'),
    jsonOutput: document.getElementById('jsonOutput'),
    zoneModal: document.getElementById('pointModal'), // Keep the same ID but refer to zones
    segmentModal: document.getElementById('segmentModal'),
    importModal: document.getElementById('importModal'),
    zoneForm: document.getElementById('pointForm'), // Keep the same ID but refer to zones
    segmentForm: document.getElementById('segmentForm'),
    importForm: document.getElementById('importForm'),
    exportBtn: document.getElementById('exportBtn'),
    importBtn: document.getElementById('importBtn'),
    addZoneModeBtn: document.getElementById('addPointModeBtn'), // Keep the same ID but refer to zones
    addSegmentBtn: document.getElementById('addSegmentBtn'),
    closeJsonBtn: document.getElementById('closeJsonBtn'),
    cancelZoneBtn: document.getElementById('cancelPointBtn'), // Keep the same ID but refer to zones
    cancelSegmentBtn: document.getElementById('cancelSegmentBtn')
};

// Initialize the application
function init() {
    initMap();
    bindEvents();
    renderLists();
    visualizeZoneSegmentRelationships(); // Add visualization of relationships
}

// Initialize the Leaflet map
function initMap() {
    // Create map centered on Abidjan
    state.map = L.map('map').setView([5.359952, -4.009423], 13);
    
    // Add OpenStreetMap tiles
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
    }).addTo(state.map);
    
    // Add click event to map for adding points
    state.map.on('click', onMapClick);
    
    // Add grid layer for easier positioning
    L.gridLayer({ tileSize: 100 }).addTo(state.map);
}

// Bind event listeners
function bindEvents() {
    // Buttons
    elements.exportBtn.addEventListener('click', exportData);
    elements.importBtn.addEventListener('click', () => showModal(elements.importModal));
    elements.addZoneModeBtn.addEventListener('click', toggleAddZoneMode);
    elements.addSegmentBtn.addEventListener('click', function() {
        if (state.isDrawingSegment) {
            cancelDrawingSegment();
        } else {
            showAddSegmentModal();
        }
    });
    
    // Add route button event listener
    const addRouteBtn = document.getElementById('addRouteBtn');
    if (addRouteBtn) {
        addRouteBtn.addEventListener('click', showAddRouteModal);
    }
    
    elements.closeJsonBtn.addEventListener('click', () => elements.jsonOutput.classList.add('hidden'));
    
    // Form submissions
    elements.zoneForm.addEventListener('submit', saveZone);
    elements.segmentForm.addEventListener('submit', saveSegment);
    // Add route form submission
    const routeForm = document.getElementById('routeForm');
    if (routeForm) {
        routeForm.addEventListener('submit', saveRoute);
    }
    
    // Cancel buttons
    elements.cancelZoneBtn.addEventListener('click', () => hideModal(elements.zoneModal));
    elements.cancelSegmentBtn.addEventListener('click', () => hideModal(elements.segmentModal));
    
    // Add route cancel button
    const cancelRouteBtn = document.getElementById('cancelRouteBtn');
    if (cancelRouteBtn) {
        cancelRouteBtn.addEventListener('click', () => hideModal(document.getElementById('routeModal')));
    }
    
    // Close modals when clicking on the X or outside the modal
    document.querySelectorAll('.modal .close').forEach(closeBtn => {
        closeBtn.addEventListener('click', function() {
            hideModal(this.closest('.modal'));
        });
    });
    
    document.querySelectorAll('.modal').forEach(modal => {
        modal.addEventListener('click', function(e) {
            if (e.target === this) {
                hideModal(this);
            }
        });
    });
    
    // Search inputs
    elements.zoneSearch.addEventListener('input', renderZonesList);
    elements.segmentSearch.addEventListener('input', renderSegmentsList);
    
    // Add route search
    const routeSearch = document.getElementById('routeSearch');
    if (routeSearch) {
        routeSearch.addEventListener('input', renderRoutesList);
    }
}

// Toggle add zone mode
function toggleAddZoneMode() {
    state.isAddingZone = !state.isAddingZone;
    elements.addZoneModeBtn.innerHTML = state.isAddingZone ? 
        '<i class="fas fa-times-circle"></i>' : '<i class="fas fa-plus-circle"></i>';
    elements.addZoneModeBtn.title = state.isAddingZone ? 'Annuler l\'ajout' : 'Ajouter une zone d\'arrêt';
}

// Handle map click
function onMapClick(e) {
    if (state.isAddingZone) {
        showAddZoneModal(e.latlng.lat, e.latlng.lng);
    }
}

// Show add zone modal
function showAddZoneModal(lat, lng) {
    document.getElementById('pointModalTitle').textContent = 'Ajouter une Zone d\'Arrêt';
    document.getElementById('pointId').value = '';
    document.getElementById('pointName').value = '';
    document.getElementById('pointLat').value = lat.toFixed(6);
    document.getElementById('pointLng').value = lng.toFixed(6);
    showModal(elements.zoneModal);
    
    // Show instructions for adding zones
    showZoneInstructions();
}

// Show edit zone modal
function showEditZoneModal(zoneId) {
    const zone = state.zones.find(p => p.id === zoneId);
    if (!zone) return;
    
    document.getElementById('pointModalTitle').textContent = 'Modifier une Zone d\'Arrêt';
    document.getElementById('pointId').value = zone.id;
    document.getElementById('pointName').value = zone.name;
    document.getElementById('pointLat').value = zone.lat.toFixed(6);
    document.getElementById('pointLng').value = zone.lng.toFixed(6);
    showModal(elements.zoneModal);
    
    // Show instructions for editing zones
    showZoneInstructions();
}

// Save zone
function saveZone(e) {
    e.preventDefault();
    
    const id = document.getElementById('pointId').value || generateId();
    const name = document.getElementById('pointName').value;
    const lat = parseFloat(document.getElementById('pointLat').value);
    const lng = parseFloat(document.getElementById('pointLng').value);
    
    if (!name || isNaN(lat) || isNaN(lng)) {
        alert('Veuillez remplir tous les champs correctement.');
        return;
    }
    
    const zone = { id, name, lat, lng };
    
    if (document.getElementById('pointId').value) {
        // Update existing zone
        const index = state.zones.findIndex(p => p.id === id);
        if (index !== -1) {
            state.zones[index] = zone;
            
            // Update marker position
            if (state.markers[id]) {
                state.markers[id].setLatLng([lat, lng]);
            }
        }
    } else {
        // Add new zone
        state.zones.push(zone);
        
        // Add marker to map
        addMarkerToMap(zone);
    }
    
    hideModal(elements.zoneModal);
    renderLists();
    saveToLocalStorage();
}

// Add marker to map for a zone
function addMarkerToMap(zone) {
    // Create a custom icon for zones
    const zoneIcon = L.divIcon({
        className: 'zone-marker-icon',
        html: 'Z',
        iconSize: [24, 24],
        iconAnchor: [12, 12]
    });
    
    const marker = L.marker([zone.lat, zone.lng], {
        draggable: true,
        icon: zoneIcon
    }).addTo(state.map);
    
    marker.bindPopup(`<b>${zone.name}</b><br>Lat: ${zone.lat.toFixed(6)}<br>Lng: ${zone.lng.toFixed(6)}<br><small>Zone d'arrêt</small>`);
    
    marker.on('dragend', function() {
        const position = marker.getLatLng();
        zone.lat = position.lat;
        zone.lng = position.lng;
        
        // Update zone in state
        const index = state.zones.findIndex(p => p.id === zone.id);
        if (index !== -1) {
            state.zones[index] = zone;
        }
        
        // Update popup
        marker.setPopupContent(`<b>${zone.name}</b><br>Lat: ${zone.lat.toFixed(6)}<br>Lng: ${zone.lng.toFixed(6)}<br><small>Zone d'arrêt</small>`);
        
        renderLists();
        saveToLocalStorage();
    });
    
    marker.on('click', function() {
        selectZone(zone.id);
        // Show a helpful message when a zone is selected
        showZoneInstructions();
    });
    
    state.markers[zone.id] = marker;
}

// Delete zone
function deleteZone(zoneId) {
    if (!confirm('Êtes-vous sûr de vouloir supprimer cette zone d\'arrêt ?')) return;
    
    // Remove from state
    state.zones = state.zones.filter(p => p.id !== zoneId);
    
    // Remove marker from map
    if (state.markers[zoneId]) {
        state.map.removeLayer(state.markers[zoneId]);
        delete state.markers[zoneId];
    }
    
    // Remove zone from any segments that use it
    state.segments.forEach(segment => {
        segment.points = segment.points.filter(p => p.id !== zoneId);
    });
    
    // Remove segments that no longer have at least 2 zones
    state.segments = state.segments.filter(segment => segment.points.length >= 2);
    
    renderLists();
    saveToLocalStorage();
}

// Select zone
function selectZone(zoneId) {
    // Clear previous selection
    document.querySelectorAll('#pointsList li').forEach(li => {
        li.classList.remove('selected');
    });
    
    // Select new zone
    const listItem = document.querySelector(`#pointsList li[data-id="${zoneId}"]`);
    if (listItem) {
        listItem.classList.add('selected');
    }
    
    state.selectedZone = zoneId;
    
    // Show zone on map
    if (state.markers[zoneId]) {
        state.markers[zoneId].openPopup();
    }
}

// Show add segment modal
function showAddSegmentModal() {
    // Switch to drawing mode instead of modal
    startDrawingSegment();
}

// Cancel drawing segment
function cancelDrawingSegment() {
    if (state.isDrawingSegment) {
        cleanupDrawingMode();
        alert('Dessin annulé.');
    }
    // If not in drawing mode, the event listener will handle showing the normal modal
}

// Start drawing a custom segment
function startDrawingSegment() {
    state.isDrawingSegment = true;
    state.drawnPoints = [];
    
    // Update UI to show we're in drawing mode
    elements.addSegmentBtn.innerHTML = '<i class="fas fa-times-circle"></i> Annuler';
    elements.addSegmentBtn.title = 'Annuler le dessin du segment';
    
    // Add event listener for drawing
    state.map.on('click', onMapDrawClick);
    
    // Add double click listener to finish drawing
    state.map.on('dblclick', finishDrawingSegment);
    
    // Show instructions
    const instructions = L.control({ position: 'topright' });
    instructions.onAdd = function() {
        const div = L.DomUtil.create('div', 'drawing-instructions');
        div.innerHTML = `
            <div style="background: white; padding: 10px; border-radius: 5px; box-shadow: 0 0 10px rgba(0,0,0,0.3);">
                <b>Mode Dessin Actif</b><br>
                Cliquez sur la carte pour ajouter des points<br>
                Double-cliquez pour terminer<br>
                Cliquez sur "Annuler" pour abandonner
            </div>
        `;
        return div;
    };
    instructions.addTo(state.map);
    state.drawingInstructions = instructions;
    
    alert('Mode dessin activé. Cliquez sur la carte pour ajouter des points au segment. Double-cliquez pour terminer.');
}

// Handle map click during drawing
function onMapDrawClick(e) {
    // Add point to drawn points
    state.drawnPoints.push([e.latlng.lat, e.latlng.lng]);
    
    // Create or update temporary polyline
    if (state.drawnPolyline) {
        state.map.removeLayer(state.drawnPolyline);
    }
    
    if (state.drawnPoints.length > 1) {
        state.drawnPolyline = L.polyline(state.drawnPoints, {
            color: '#3388ff',
            weight: 5,
            dashArray: '10, 10'
        }).addTo(state.map);
    }
    
    // Add temporary marker
    const marker = L.marker(e.latlng, {
        draggable: true
    }).addTo(state.map);
    
    // Store the index of this point in the drawnPoints array
    const pointIndex = state.drawnPoints.length - 1;
    marker.pointIndex = pointIndex;
    
    // Add drag event to update the path when dragging points
    marker.on('drag', function(e) {
        const marker = e.target;
        const latlng = marker.getLatLng();
        
        // Update the corresponding point in drawnPoints
        state.drawnPoints[marker.pointIndex] = [latlng.lat, latlng.lng];
        
        // Update the polyline
        if (state.drawnPolyline) {
            state.drawnPolyline.setLatLngs(state.drawnPoints);
        }
    });
    
    if (!state.drawingSegment) {
        state.drawingSegment = { markers: [], polyline: null };
    }
    state.drawingSegment.markers.push(marker);
    
    // Add double click event to finish drawing
    marker.on('dblclick', finishDrawingSegment);
    
    // Also finish drawing when double clicking on the map
    state.map.on('dblclick', finishDrawingSegment);
}

// Finish drawing segment
function finishDrawingSegment() {
    if (state.drawnPoints.length < 2) {
        alert('Veuillez ajouter au moins 2 points pour créer un segment.');
        return;
    }
    
    // Clean up drawing mode
    cleanupDrawingMode();
    
    // Show segment creation form
    showSegmentCreationForm();
}

// Clean up drawing mode
function cleanupDrawingMode() {
    state.isDrawingSegment = false;
    
    // Remove map event listeners
    state.map.off('click', onMapDrawClick);
    state.map.off('dblclick', finishDrawingSegment);
    
    // Remove drawing instructions
    if (state.drawingInstructions) {
        state.drawingInstructions.remove();
        delete state.drawingInstructions;
    }
    
    // Remove temporary polyline
    if (state.drawnPolyline) {
        state.map.removeLayer(state.drawnPolyline);
        state.drawnPolyline = null;
    }
    
    // Remove temporary markers
    if (state.drawingSegment && state.drawingSegment.markers) {
        state.drawingSegment.markers.forEach(marker => {
            state.map.removeLayer(marker);
        });
    }
    state.drawingSegment = null;
    
    // Restore add segment button
    elements.addSegmentBtn.innerHTML = '<i class="fas fa-plus-circle"></i>';
    elements.addSegmentBtn.title = 'Ajouter un segment';
}

// Show segment creation form after drawing
function showSegmentCreationForm() {
    // Populate points select with nearby zones
    const pointsSelect = document.getElementById('segmentPoints');
    pointsSelect.innerHTML = '';
    
    // Find zones near the start and end of the drawn path
    const startPoint = state.drawnPoints[0];
    const endPoint = state.drawnPoints[state.drawnPoints.length - 1];
    
    // Find nearby zones (within 500m)
    const nearbyZones = state.zones.filter(zone => {
        const startDist = calculateDistance(startPoint[0], startPoint[1], zone.lat, zone.lng);
        const endDist = calculateDistance(endPoint[0], endPoint[1], zone.lat, zone.lng);
        return startDist < 0.5 || endDist < 0.5; // 500 meters
    });
    
    // Add all zones to select
    state.zones.forEach(zone => {
        const option = document.createElement('option');
        option.value = zone.id;
        option.textContent = zone.name;
        // Pre-select nearby zones
        if (nearbyZones.some(p => p.id === zone.id)) {
            option.selected = true;
        }
        pointsSelect.appendChild(option);
    });
    
    // Show instructions about associating zones
    const instructions = document.createElement('div');
    instructions.className = 'form-group';
    instructions.innerHTML = `
        <small>
            <b>Instructions:</b> Sélectionnez les zones d'arrêt que cette ligne relie. 
            Les zones proches du début et de la fin ont été pré-sélectionnées.
        </small>
    `;
    
    // Insert instructions before the points select
    const pointsFormGroup = pointsSelect.closest('.form-group');
    pointsFormGroup.parentNode.insertBefore(instructions, pointsFormGroup);
    
    document.getElementById('segmentModalTitle').textContent = 'Créer un Segment avec Route Personnalisée';
    document.getElementById('segmentId').value = '';
    document.getElementById('segmentName').value = '';
    document.getElementById('transportType').value = 'marche';
    document.getElementById('segmentCost').value = '';
    showModal(elements.segmentModal);
    
    // Show segment instructions
    showSegmentInstructions();
}

// Save segment with custom path
function saveSegment(e) {
    e.preventDefault();
    
    const id = document.getElementById('segmentId').value || generateId();
    const name = document.getElementById('segmentName').value;
    const transportType = document.getElementById('transportType').value;
    const cost = document.getElementById('segmentCost').value ? 
        parseFloat(document.getElementById('segmentCost').value) : null;
    
    // Get selected zones
    const selectedOptions = Array.from(document.getElementById('segmentPoints').selectedOptions);
    const zoneIds = selectedOptions.map(option => option.value);
    
    if (!name || zoneIds.length < 2) {
        alert('Veuillez remplir tous les champs et sélectionner au moins 2 zones d\'arrêt.');
        return;
    }
    
    // Get zone details
    const points = zoneIds.map(zoneId => {
        return state.zones.find(p => p.id === zoneId);
    }).filter(Boolean);
    
    // Create segment with custom path
    const segment = { 
        id, 
        name, 
        transportType, 
        points, 
        cost: cost || null,
        customRoute: state.drawnPoints // Store the custom drawn path
    };
    
    if (document.getElementById('segmentId').value) {
        // Update existing segment
        const index = state.segments.findIndex(s => s.id === id);
        if (index !== -1) {
            state.segments[index] = segment;
        }
    } else {
        // Add new segment
        state.segments.push(segment);
    }
    
    // Update polyline on map
    updateSegmentOnMap(segment);
    
    // Reset drawing state
    state.drawnPoints = [];
    
    hideModal(elements.segmentModal);
    renderLists();
    saveToLocalStorage();
    
    // Show success message
    alert(`Segment "${name}" créé avec succès !`);
}

// Update segment on map (with custom path support)
function updateSegmentOnMap(segment) {
    // Remove existing polyline if it exists
    if (state.polylines[segment.id]) {
        state.map.removeLayer(state.polylines[segment.id]);
    }
    
    // Use custom path if available, otherwise straight lines between points
    const latlngs = segment.customRoute || segment.points.map(point => [point.lat, point.lng]);
    
    // Define color based on transport type
    let color;
    switch(segment.transportType) {
        case 'marche':
            color = '#95a5a6';
            break;
        case 'taxi':
            color = '#3498db';
            break;
        case 'gbaka':
            color = '#27ae60';
            break;
        case 'bus':
            color = '#e74c3c';
            break;
        default:
            color = '#333';
    }
    
    const polyline = L.polyline(latlngs, {
        color: color,
        weight: 6, // Slightly thicker
        opacity: 0.8
    }).addTo(state.map);
    
    // Add popup with segment details
    const costText = segment.cost ? `Coût: ${segment.cost} FCFA` : 'Coût: Non spécifié';
    const zoneNames = segment.points.map(point => point.name).join(' → ');
    
    polyline.bindPopup(`
        <b>${segment.name}</b><br>
        <b>Itinéraire:</b> ${zoneNames}<br>
        <b>Type:</b> ${getTransportTypeName(segment.transportType)}<br>
        ${costText}<br>
        <b>Nombre d'arrêts:</b> ${segment.points.length}
    `);
    
    // Store reference to polyline
    state.polylines[segment.id] = polyline;
    
    // Add click event to select segment
    polyline.on('click', function() {
        selectSegment(segment.id);
        // Show segment instructions when selected
        showSegmentInstructions();
    });
}

// Delete segment
function deleteSegment(segmentId) {
    if (!confirm('Êtes-vous sûr de vouloir supprimer ce segment ?')) return;
    
    // Remove from state
    state.segments = state.segments.filter(s => s.id !== segmentId);
    
    // Remove polyline from map
    if (state.polylines[segmentId]) {
        state.map.removeLayer(state.polylines[segmentId]);
        delete state.polylines[segmentId];
    }
    
    renderLists();
    saveToLocalStorage();
}

// Select segment
function selectSegment(segmentId) {
    // Clear previous selection
    document.querySelectorAll('#segmentsList li').forEach(li => {
        li.classList.remove('selected');
    });
    
    // Select new segment
    const listItem = document.querySelector(`#segmentsList li[data-id="${segmentId}"]`);
    if (listItem) {
        listItem.classList.add('selected');
    }
    
    state.selectedSegment = segmentId;
    
    // Show segment on map
    if (state.polylines[segmentId]) {
        state.polylines[segmentId].openPopup();
    }
}

// Show add route modal
function showAddRouteModal() {
    // Populate segments select
    const segmentsSelect = document.getElementById('routeSegments');
    if (segmentsSelect) {
        segmentsSelect.innerHTML = '';
        
        // Add all segments to select
        state.segments.forEach(segment => {
            const option = document.createElement('option');
            option.value = segment.id;
            option.textContent = segment.name;
            segmentsSelect.appendChild(option);
        });
    }
    
    document.getElementById('routeModalTitle').textContent = 'Créer un Itinéraire';
    document.getElementById('routeId').value = '';
    document.getElementById('routeName').value = '';
    document.getElementById('routeDescription').value = '';
    showModal(document.getElementById('routeModal'));
}

// Save route
function saveRoute(e) {
    e.preventDefault();
    
    const id = document.getElementById('routeId').value || generateId();
    const name = document.getElementById('routeName').value;
    const description = document.getElementById('routeDescription').value;
    
    // Get selected segments
    const segmentsSelect = document.getElementById('routeSegments');
    const selectedOptions = Array.from(segmentsSelect.selectedOptions);
    const segmentIds = selectedOptions.map(option => option.value);
    
    if (!name || segmentIds.length < 1) {
        alert('Veuillez remplir tous les champs et sélectionner au moins 1 segment.');
        return;
    }
    
    // Get segment details
    const segments = segmentIds.map(segmentId => {
        return state.segments.find(s => s.id === segmentId);
    }).filter(Boolean);
    
    const route = { 
        id, 
        name, 
        segments, 
        description
    };
    
    if (document.getElementById('routeId').value) {
        // Update existing route
        const index = state.routes.findIndex(r => r.id === id);
        if (index !== -1) {
            state.routes[index] = route;
        }
    } else {
        // Add new route
        state.routes.push(route);
    }
    
    hideModal(document.getElementById('routeModal'));
    renderLists();
    saveToLocalStorage();
    
    alert(`Itinéraire "${name}" créé avec succès !`);
}

// Delete route
function deleteRoute(routeId) {
    if (!confirm('Êtes-vous sûr de vouloir supprimer cet itinéraire ?')) return;
    
    // Remove from state
    state.routes = state.routes.filter(r => r.id !== routeId);
    
    renderLists();
    saveToLocalStorage();
}

// Select route
function selectRoute(routeId) {
    // Clear previous selection
    document.querySelectorAll('#routesList li').forEach(li => {
        li.classList.remove('selected');
    });
    
    // Select new route
    const listItem = document.querySelector(`#routesList li[data-id="${routeId}"]`);
    if (listItem) {
        listItem.classList.add('selected');
    }
    
    state.selectedRoute = routeId;
}

// Render zones list
function renderZonesList() {
    const zonesList = document.getElementById('pointsList');
    if (!zonesList) return;
    
    const zoneSearch = document.getElementById('pointSearch');
    const searchTerm = zoneSearch ? zoneSearch.value.toLowerCase() : '';
    const filteredZones = state.zones.filter(zone => 
        zone.name.toLowerCase().includes(searchTerm)
    );
    
    zonesList.innerHTML = '';
    
    if (filteredZones.length === 0) {
        zonesList.innerHTML = '<li class="no-results">Aucune zone trouvée</li>';
        return;
    }
    
    filteredZones.forEach(zone => {
        const li = document.createElement('li');
        li.className = 'zone-item';
        li.dataset.id = zone.id;
        li.innerHTML = `
            <div class="item-header">
                <span class="item-title">${zone.name} <span class="transport-type-badge zone-badge">Zone</span></span>
                <div class="item-actions">
                    <button class="edit-btn" title="Modifier"><i class="fas fa-edit"></i></button>
                    <button class="delete-btn" title="Supprimer"><i class="fas fa-trash"></i></button>
                </div>
            </div>
            <div class="item-details">
                <span><b>Latitude:</b> ${zone.lat.toFixed(6)}</span>
                <span><b>Longitude:</b> ${zone.lng.toFixed(6)}</span>
            </div>
        `;
        
        li.addEventListener('click', (e) => {
            if (!e.target.closest('.edit-btn') && !e.target.closest('.delete-btn')) {
                selectZone(zone.id);
            }
        });
        
        li.querySelector('.edit-btn').addEventListener('click', () => {
            showEditZoneModal(zone.id);
        });
        
        li.querySelector('.delete-btn').addEventListener('click', () => {
            deleteZone(zone.id);
        });
        
        zonesList.appendChild(li);
    });
}

// Render segments list
function renderSegmentsList() {
    const segmentsList = document.getElementById('segmentsList');
    if (!segmentsList) return;
    
    const segmentSearch = document.getElementById('segmentSearch');
    const searchTerm = segmentSearch ? segmentSearch.value.toLowerCase() : '';
    const filteredSegments = state.segments.filter(segment => 
        segment.name.toLowerCase().includes(searchTerm)
    );
    
    segmentsList.innerHTML = '';
    
    if (filteredSegments.length === 0) {
        segmentsList.innerHTML = '<li class="no-results">Aucun segment trouvé</li>';
        return;
    }
    
    filteredSegments.forEach(segment => {
        // Calculate total stops
        const totalStops = segment.points.length;
        
        const li = document.createElement('li');
        li.className = `segment-item transport-${segment.transportType}`;
        li.dataset.id = segment.id;
        li.innerHTML = `
            <div class="item-header">
                <span class="item-title">${segment.name} <span class="transport-type-badge transport-type-${segment.transportType}">${getTransportTypeName(segment.transportType)}</span></span>
                <div class="item-actions">
                    <button class="edit-btn" title="Modifier"><i class="fas fa-edit"></i></button>
                    <button class="delete-btn" title="Supprimer"><i class="fas fa-trash"></i></button>
                </div>
            </div>
            <div class="item-details">
                <span><b>Arrêts:</b> ${totalStops}</span>
                ${segment.cost ? `<span><b>Coût:</b> ${segment.cost} FCFA</span>` : ''}
            </div>
        `;
        
        li.addEventListener('click', (e) => {
            if (!e.target.closest('.edit-btn') && !e.target.closest('.delete-btn')) {
                selectSegment(segment.id);
            }
        });
        
        li.querySelector('.edit-btn').addEventListener('click', () => {
            // Show edit segment modal
            alert('Fonction de modification de segment non implémentée');
        });
        
        li.querySelector('.delete-btn').addEventListener('click', () => {
            deleteSegment(segment.id);
        });
        
        segmentsList.appendChild(li);
    });
}

// Render routes list
function renderRoutesList() {
    const routesList = document.getElementById('routesList');
    if (!routesList) return;
    
    const routeSearch = document.getElementById('routeSearch');
    const searchTerm = routeSearch ? routeSearch.value.toLowerCase() : '';
    const filteredRoutes = state.routes.filter(route => 
        route.name.toLowerCase().includes(searchTerm)
    );
    
    routesList.innerHTML = '';
    
    if (filteredRoutes.length === 0) {
        routesList.innerHTML = '<li class="no-results">Aucun itinéraire trouvé</li>';
        return;
    }
    
    filteredRoutes.forEach(route => {
        // Calculate total stops and segments
        const totalStops = route.segments.reduce((total, segment) => total + segment.points.length, 0);
        const totalSegments = route.segments.length;
        
        const li = document.createElement('li');
        li.dataset.id = route.id;
        li.innerHTML = `
            <div class="item-header">
                <span class="item-title">${route.name}</span>
                <div class="item-actions">
                    <button class="edit-btn" title="Modifier"><i class="fas fa-edit"></i></button>
                    <button class="delete-btn" title="Supprimer"><i class="fas fa-trash"></i></button>
                </div>
            </div>
            <div class="item-details">
                <span><b>Segments:</b> ${totalSegments}</span>
                <span><b>Arrêts totaux:</b> ${totalStops}</span>
                ${route.description ? `<span><b>Description:</b> ${route.description}</span>` : ''}
            </div>
        `;
        
        li.addEventListener('click', (e) => {
            if (!e.target.closest('.edit-btn') && !e.target.closest('.delete-btn')) {
                selectRoute(route.id);
            }
        });
        
        li.querySelector('.edit-btn').addEventListener('click', () => {
            showEditRouteModal(route.id);
        });
        
        li.querySelector('.delete-btn').addEventListener('click', () => {
            deleteRoute(route.id);
        });
        
        routesList.appendChild(li);
    });
}

// Show edit route modal
function showEditRouteModal(routeId) {
    const route = state.routes.find(r => r.id === routeId);
    if (!route) return;
    
    // Populate segments select
    const segmentsSelect = document.getElementById('routeSegments');
    if (segmentsSelect) {
        segmentsSelect.innerHTML = '';
        
        // Add all segments to select
        state.segments.forEach(segment => {
            const option = document.createElement('option');
            option.value = segment.id;
            option.textContent = segment.name;
            // Pre-select segments in this route
            if (route.segments.some(s => s.id === segment.id)) {
                option.selected = true;
            }
            segmentsSelect.appendChild(option);
        });
    }
    
    document.getElementById('routeModalTitle').textContent = 'Modifier un Itinéraire';
    document.getElementById('routeId').value = route.id;
    document.getElementById('routeName').value = route.name;
    document.getElementById('routeDescription').value = route.description || '';
    showModal(document.getElementById('routeModal'));
}

// Function to visualize zone-segment relationships
function visualizeZoneSegmentRelationships() {
    // This function will highlight connections between zones and segments
    console.log('Visualizing zone-segment relationships');
    
    // For each zone, we can show how many segments connect to it
    state.zones.forEach(zone => {
        const connectedSegments = state.segments.filter(segment => 
            segment.points.some(point => point.id === zone.id)
        );
        
        console.log(`Zone ${zone.name} is connected to ${connectedSegments.length} segments`);
        
        // Update marker popup to show connection info
        if (state.markers[zone.id]) {
            const marker = state.markers[zone.id];
            const existingContent = marker.getPopup().getContent();
            const connectionInfo = `<br><b>Segments connectés:</b> ${connectedSegments.length}`;
            marker.setPopupContent(existingContent + connectionInfo);
        }
    });
}

// Enhanced render lists to include routes
function renderLists() {
    renderZonesList();
    renderSegmentsList();
    renderRoutesList(); // Add routes list rendering
}

// Enhanced export data to include routes
function exportData() {
    const data = {
        zones: state.zones,
        segments: state.segments,
        routes: state.routes
    };
    
    const jsonString = JSON.stringify(data, null, 2);
    elements.jsonData.textContent = jsonString;
    elements.jsonOutput.classList.remove('hidden');
    
    // Also provide download option
    const blob = new Blob([jsonString], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'zones-itineraire-transport.json';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
}

// Enhanced import data to include routes
function importData(e) {
    e.preventDefault();
    
    const fileInput = document.getElementById('jsonFile');
    const file = fileInput.files[0];
    
    if (!file) {
        alert('Veuillez sélectionner un fichier JSON.');
        return;
    }
    
    const reader = new FileReader();
    reader.onload = function(e) {
        try {
            const data = JSON.parse(e.target.result);
            
            // Validate data structure
            if (!data.zones || !data.segments) {
                throw new Error('Structure de données invalide');
            }
            
            // Clear existing data
            clearMap();
            
            // Load new data
            state.zones = data.zones || [];
            state.segments = data.segments || [];
            state.routes = data.routes || []; // Load routes if they exist
            
            // Reinitialize map elements
            initializeMapElements();
            
            renderLists();
            saveToLocalStorage();
            
            hideModal(elements.importModal);
            alert('Données importées avec succès !');
        } catch (error) {
            console.error('Error importing data:', error);
            alert('Erreur lors de l\'importation du fichier. Veuillez vérifier le format du JSON.');
        }
    };
    
    reader.readAsText(file);
}

// Clear map elements
function clearMap() {
    // Remove all markers
    Object.values(state.markers).forEach(marker => {
        state.map.removeLayer(marker);
    });
    state.markers = {};
    
    // Remove all polylines
    Object.values(state.polylines).forEach(polyline => {
        state.map.removeLayer(polyline);
    });
    state.polylines = {};
}

// Initialize map elements from state
function initializeMapElements() {
    // Add markers for all zones
    state.zones.forEach(zone => {
        addMarkerToMap(zone);
    });
    
    // Add polylines for all segments
    state.segments.forEach(segment => {
        updateSegmentOnMap(segment);
    });
}

// Calculate distance between two points (simplified)
function calculateDistance(lat1, lon1, lat2, lon2) {
    const R = 6371; // Radius of the earth in km
    const dLat = deg2rad(lat2 - lat1);
    const dLon = deg2rad(lon2 - lon1);
    const a = 
        Math.sin(dLat/2) * Math.sin(dLat/2) +
        Math.cos(deg2rad(lat1)) * Math.cos(deg2rad(lat2)) * 
        Math.sin(dLon/2) * Math.sin(dLon/2); 
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a)); 
    const d = R * c; // Distance in km
    return d;
}

// Get transport type name in French
function getTransportTypeName(type) {
    switch(type) {
        case 'marche':
            return 'Marche';
        case 'taxi':
            return 'Taxi';
        case 'gbaka':
            return 'Gbaka';
        case 'bus':
            return 'Bus';
        default:
            return type;
    }
}

// Convert degrees to radians
function deg2rad(deg) {
    return deg * (Math.PI/180);
}

// Generate unique ID
function generateId() {
    return Date.now().toString(36) + Math.random().toString(36).substr(2, 5);
}

// Show zone instructions
function showZoneInstructions() {
    // Remove any existing instructions
    const existingInstructions = document.querySelector('.zone-instructions-container');
    if (existingInstructions) {
        existingInstructions.remove();
    }
    
    // Create instructions element
    const instructionsContainer = document.createElement('div');
    instructionsContainer.className = 'zone-instructions-container';
    instructionsContainer.style.cssText = `
        position: fixed;
        top: 70px;
        right: 20px;
        z-index: 1000;
        max-width: 300px;
    `;
    
    instructionsContainer.innerHTML = `
        <div class="zone-instructions">
            <b>Conseils pour les Zones d'Arrêt:</b>
            <ul style="margin: 5px 0; padding-left: 20px; font-size: 0.9rem;">
                <li>Les zones représentent des arrêts de transport</li>
                <li>Vous pouvez les déplacer en les faisant glisser</li>
                <li>Connectez les zones pour créer des itinéraires</li>
            </ul>
        </div>
    `;
    
    document.body.appendChild(instructionsContainer);
    
    // Auto-hide after 10 seconds
    setTimeout(() => {
        if (instructionsContainer.parentNode) {
            instructionsContainer.remove();
        }
    }, 10000);
}

// Show segment instructions
function showSegmentInstructions() {
    // Remove any existing instructions
    const existingInstructions = document.querySelector('.segment-instructions-container');
    if (existingInstructions) {
        existingInstructions.remove();
    }
    
    // Create instructions element
    const instructionsContainer = document.createElement('div');
    instructionsContainer.className = 'segment-instructions-container';
    instructionsContainer.style.cssText = `
        position: fixed;
        top: 150px;
        right: 20px;
        z-index: 1000;
        max-width: 300px;
    `;
    
    instructionsContainer.innerHTML = `
        <div class="zone-instructions">
            <b>Conseils pour les Segments:</b>
            <ul style="margin: 5px 0; padding-left: 20px; font-size: 0.9rem;">
                <li>Sélectionnez au moins 2 zones d'arrêt</li>
                <li>Choisissez le type de transport approprié</li>
                <li>Ajoutez un coût approximatif si disponible</li>
            </ul>
        </div>
    `;
    
    document.body.appendChild(instructionsContainer);
    
    // Auto-hide after 10 seconds
    setTimeout(() => {
        if (instructionsContainer.parentNode) {
            instructionsContainer.remove();
        }
    }, 10000);
}

// Show modal
function showModal(modal) {
    modal.classList.remove('hidden');
}

// Hide modal
function hideModal(modal) {
    modal.classList.add('hidden');
}

// Save to localStorage
function saveToLocalStorage() {
    const data = {
        zones: state.zones,
        segments: state.segments,
        routes: state.routes
    };
    localStorage.setItem('transportRoutesData', JSON.stringify(data));
}

// Load from localStorage
function loadFromLocalStorage() {
    const data = localStorage.getItem('transportRoutesData');
    if (data) {
        try {
            const parsed = JSON.parse(data);
            state.zones = parsed.zones || [];
            state.segments = parsed.segments || [];
            state.routes = parsed.routes || []; // Load routes if they exist
            initializeMapElements();
            renderLists();
        } catch (e) {
            console.error('Error loading data from localStorage:', e);
        }
    }
}

// Initialize the app when the DOM is loaded
document.addEventListener('DOMContentLoaded', function() {
    init();
    loadFromLocalStorage();
});