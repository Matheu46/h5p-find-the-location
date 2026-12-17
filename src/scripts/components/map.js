/* global L */

/**
 * Create a custom SVG pin DivIcon for Leaflet markers.
 * @param {'user'|'correct'} variant Marker visual variant.
 * @returns {L.DivIcon}
 */
function createPinIcon(variant) {
  const isCorrect = variant === 'correct';
  const fill = isCorrect ? '#16a34a' : '#2563eb';
  const innerSvg = isCorrect
    ? '<path d="M12.5 14.5l2.5 2.5 5-5.5" fill="none" stroke="#ffffff" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>'
    : '<circle cx="16" cy="14" r="4.5" fill="#ffffff"/>';

  const html = `
    <div class="h5p-ftl-pin h5p-ftl-pin--${variant}">
      <svg viewBox="0 0 32 42" width="32" height="42" aria-hidden="true">
        <path d="M16 1C8.268 1 2 7.268 2 15c0 9.75 14 25.5 14 25.5S30 24.75 30 15C30 7.268 23.732 1 16 1z" fill="${fill}" stroke="#ffffff" stroke-width="2"/>
        ${innerSvg}
      </svg>
    </div>
  `;

  return L.divIcon({
    className: 'h5p-ftl-marker-icon',
    html,
    iconSize: [32, 42],
    iconAnchor: [16, 41],
    tooltipAnchor: [0, -38]
  });
}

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
    this.resizeObserver = null;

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

    if (typeof ResizeObserver !== 'undefined') {
      this.resizeObserver = new ResizeObserver(() => {
        this.invalidateSize();
      });
      this.resizeObserver.observe(this.container);
    }

    setTimeout(() => {
      this.invalidateSize();
    }, 0);
  }

  /**
   * Invalidate map size to force redraw.
   */
  invalidateSize() {
    if (this.map) {
      this.map.invalidateSize({ pan: false });
    }
  }

  /**
   * Set user marker on the map.
   * @param {L.LatLng} latlng
   */
  setUserMarker(latlng) {
    if (!this.userMarker) {
      this.userMarker = L.marker(latlng, {
        icon: createPinIcon('user'),
        zIndexOffset: 200
      }).addTo(this.map);

      this.userMarker.bindTooltip('Seu palpite', {
        direction: 'top',
        offset: [0, -2],
        className: 'h5p-ftl-tooltip h5p-ftl-tooltip--user'
      });
    } else {
      this.userMarker.setLatLng(latlng);
    }
  }

  /**
   * Set or update the correct location marker and draw result line.
   * @param {L.LatLng} correctLatLng
   * @param {string} [distanceLabel] Optional formatted distance label for the line tooltip.
   */
  showResult(correctLatLng, distanceLabel = '') {
    if (!this.userMarker) {
      return;
    }

    const userLatLng = this.userMarker.getLatLng();

    // Promote user tooltip to permanent so both pins are clearly labeled in result view
    this.userMarker.unbindTooltip();
    this.userMarker.bindTooltip('Seu palpite', {
      permanent: true,
      direction: 'top',
      offset: [0, -2],
      className: 'h5p-ftl-tooltip h5p-ftl-tooltip--user'
    }).openTooltip();

    if (!this.correctMarker) {
      this.correctMarker = L.marker(correctLatLng, {
        icon: createPinIcon('correct'),
        zIndexOffset: 300
      }).addTo(this.map);

      this.correctMarker.bindTooltip('Local correto', {
        permanent: true,
        direction: 'top',
        offset: [0, -2],
        className: 'h5p-ftl-tooltip h5p-ftl-tooltip--correct'
      }).openTooltip();
    } else {
      this.correctMarker.setLatLng(correctLatLng);
    }

    if (!this.resultLine) {
      this.resultLine = L.polyline([userLatLng, correctLatLng], {
        color: '#ef4444',
        weight: 3,
        opacity: 0.9,
        dashArray: '8, 8'
      }).addTo(this.map);
    } else {
      this.resultLine.setLatLngs([userLatLng, correctLatLng]);
    }

    if (distanceLabel) {
      this.resultLine.unbindTooltip();
      this.resultLine.bindTooltip(distanceLabel, {
        permanent: true,
        direction: 'center',
        className: 'h5p-ftl-tooltip h5p-ftl-tooltip--distance'
      }).openTooltip();
    }

    this.fitResultBounds();
  }

  /**
   * Fit map bounds to show both user marker, correct marker and result line.
   */
  fitResultBounds() {
    if (!this.map || !this.userMarker || !this.correctMarker || !this.resultLine) {
      return;
    }

    this.invalidateSize();
    const bounds = L.featureGroup([
      this.userMarker,
      this.correctMarker,
      this.resultLine
    ]).getBounds();

    this.map.fitBounds(bounds, {
      padding: [56, 56],
      maxZoom: 15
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
