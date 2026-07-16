/* global L */

export default class MapComponent {
  /**
   * @class
   * @param {HTMLElement} container The DOM element to mount the map in.
   * @param {object} callbacks Callback functions.
   * @param {function} callbacks.onClick Callback when map is clicked.
   */
  constructor(container, callbacks = {}) {
    this.container = container;
    this.callbacks = callbacks;

    this.map = null;
    this.userMarker = null;
    this.correctMarker = null;
    this.resultLine = null;

    this.initialize();
  }

  /**
   * Initialize Leaflet map.
   */
  initialize() {
    this.map = L.map(this.container, {
      worldCopyJump: true
    }).setView([20, 0], 2);

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 18
    }).addTo(this.map);

    this.map.on('click', (event) => {
      if (this.callbacks.onClick) {
        this.callbacks.onClick(event.latlng);
      }
    });

    setTimeout(() => {
      this.invalidateSize();
    }, 0);
  }

  /**
   * Invalidate map size to force redraw.
   */
  invalidateSize() {
    if (this.map) {
      this.map.invalidateSize();
    }
  }

  /**
   * Set user marker on the map.
   * @param {L.LatLng} latlng
   */
  setUserMarker(latlng) {
    if (!this.userMarker) {
      this.userMarker = L.marker(latlng).addTo(this.map);
    } else {
      this.userMarker.setLatLng(latlng);
    }
  }

  /**
   * Set or update the correct location marker and draw result line.
   * @param {L.LatLng} correctLatLng
   */
  showResult(correctLatLng) {
    if (!this.userMarker) {
      return;
    }

    const userLatLng = this.userMarker.getLatLng();

    if (!this.correctMarker) {
      this.correctMarker = L.marker(correctLatLng).addTo(this.map);
    } else {
      this.correctMarker.setLatLng(correctLatLng);
    }

    if (!this.resultLine) {
      this.resultLine = L.polyline([userLatLng, correctLatLng], {
        color: '#dc2626',
        weight: 3,
        opacity: 0.85
      }).addTo(this.map);
    } else {
      this.resultLine.setLatLngs([userLatLng, correctLatLng]);
    }

    // Fit map bounds to show both user marker, correct marker and result line
    this.map.fitBounds(L.featureGroup([
      this.userMarker,
      this.correctMarker,
      this.resultLine
    ]).getBounds(), {
      padding: [40, 40]
    });
  }

  /**
   * Calculate distance between two coordinate sets in kilometers.
   * @param {L.LatLng} latlng1
   * @param {L.LatLng} latlng2
   * @returns {number} Distance in kilometers
   */
  calculateDistanceKm(latlng1, latlng2) {
    return this.map.distance(latlng1, latlng2) / 1000;
  }

  /**
   * Reset the map state: remove markers and result lines, reset view.
   */
  reset() {
    if (this.userMarker) {
      this.map.removeLayer(this.userMarker);
      this.userMarker = null;
    }
    if (this.correctMarker) {
      this.map.removeLayer(this.correctMarker);
      this.correctMarker = null;
    }
    if (this.resultLine) {
      this.map.removeLayer(this.resultLine);
      this.resultLine = null;
    }

    this.map.setView([20, 0], 2);
  }
}
