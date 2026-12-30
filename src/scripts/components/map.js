/* global L */
import Util from '@services/util.js';

/** @constant {number} DEFAULT_CENTER_LAT Initial map latitude. */
const DEFAULT_CENTER_LAT = 20;

/** @constant {number[]} DEFAULT_CENTER Initial map center [lat, lng]. */
const DEFAULT_CENTER = [DEFAULT_CENTER_LAT, 0];

/** @constant {number} DEFAULT_ZOOM Initial map zoom level. */
const DEFAULT_ZOOM = 2;

/** @constant {number} MAX_TILE_ZOOM Maximum OpenStreetMap tile zoom. */
const MAX_TILE_ZOOM = 18;

/** @constant {number} MAX_RESULT_ZOOM Maximum zoom when fitting results. */
const MAX_RESULT_ZOOM = 15;

/** @constant {number} SOLUTION_ONLY_ZOOM Zoom level when showing only the solution pin. */
const SOLUTION_ONLY_ZOOM = 10;

/** @constant {number} FIT_PADDING_PX Padding in pixels when fitting bounds. */
const FIT_PADDING_PX = 56;

/** @constant {number} USER_MARKER_ZINDEX Z-index offset for learner marker. */
const USER_MARKER_ZINDEX = 200;

/** @constant {number} CORRECT_MARKER_ZINDEX Z-index offset for correct marker. */
const CORRECT_MARKER_ZINDEX = 300;

/** @constant {number} METERS_PER_KM Meters in one kilometer. */
const METERS_PER_KM = 1000;

/** @constant {number} PIN_WIDTH_PX Pin icon width in pixels. */
const PIN_WIDTH_PX = 32;

/** @constant {number} PIN_HEIGHT_PX Pin icon height in pixels. */
const PIN_HEIGHT_PX = 42;

/** @constant {number} PIN_ANCHOR_X_PX Pin icon X anchor in pixels. */
const PIN_ANCHOR_X_PX = 16;

/** @constant {number} PIN_ANCHOR_Y_PX Pin icon Y anchor in pixels. */
const PIN_ANCHOR_Y_PX = 41;

/** @constant {number} PIN_TOOLTIP_ANCHOR_Y_PX Pin tooltip Y anchor in pixels. */
const PIN_TOOLTIP_ANCHOR_Y_PX = -38;

/** @constant {number} TOOLTIP_OFFSET_Y_PX Tooltip vertical offset in pixels. */
const TOOLTIP_OFFSET_Y_PX = -2;

/**
 * Create a custom SVG pin DivIcon for Leaflet markers.
 * @param {'user'|'correct'} variant Marker visual variant.
 * @returns {L.DivIcon} Leaflet DivIcon instance.
 */
function createPinIcon(variant) {
  const isCorrect = variant === 'correct';
  const innerSvg = isCorrect ?
    '<path d="M12.5 14.5l2.5 2.5 5-5.5" fill="none" stroke="currentColor" ' +
      'stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>' :
    '<circle cx="16" cy="14" r="4.5" fill="currentColor"/>';

  const pinPath = 'M16 1C8.268 1 2 7.268 2 15c0 9.75 14 25.5 14 25.5' +
    'S30 24.75 30 15C30 7.268 23.732 1 16 1z';

  const html = `
    <div class="h5p-find-the-location-pin h5p-find-the-location-pin--${variant}">
      <svg viewBox="0 0 32 42" width="32" height="42" aria-hidden="true">
        <path class="h5p-find-the-location-pin-body" d="${pinPath}" stroke-width="2"/>
        ${innerSvg}
      </svg>
    </div>
  `;

  return L.divIcon({
    className: 'h5p-find-the-location-marker-icon',
    html,
    iconSize: [PIN_WIDTH_PX, PIN_HEIGHT_PX],
    iconAnchor: [PIN_ANCHOR_X_PX, PIN_ANCHOR_Y_PX],
    tooltipAnchor: [0, PIN_TOOLTIP_ANCHOR_Y_PX],
  });
}

export default class MapComponent {
  /**
   * @class
   * @param {HTMLElement} container The DOM element to mount the map in.
   * @param {object} [params] Configuration parameters.
   * @param {object} [params.labels] Localized marker tooltip labels.
   * @param {string} [params.labels.userGuess] Tooltip for learner's pin.
   * @param {string} [params.labels.correctLocation] Tooltip for correct pin.
   * @param {object} [callbacks] Callback functions.
   * @param {function} [callbacks.onClick] Callback when map is clicked ({ lat, lng }).
   */
  constructor(container, params = {}, callbacks = {}) {
    this.container = container;
    this.labels = {
      userGuess: params.labels?.userGuess || 'Your guess',
      correctLocation: params.labels?.correctLocation || 'Correct location',
    };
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
      worldCopyJump: true,
    }).setView(DEFAULT_CENTER, DEFAULT_ZOOM);

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: MAX_TILE_ZOOM,
    }).addTo(this.map);

    this.map.on('click', (event) => {
      if (this.callbacks.onClick) {
        this.callbacks.onClick({
          lat: event.latlng.lat,
          lng: event.latlng.lng,
        });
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
   * @param {object} coords Coordinate pair ({ lat, lng }).
   */
  setUserMarker(coords) {
    const latlng = L.latLng(coords.lat, coords.lng);

    if (!this.userMarker) {
      this.userMarker = L.marker(latlng, {
        icon: createPinIcon('user'),
        zIndexOffset: USER_MARKER_ZINDEX,
      }).addTo(this.map);

      this.userMarker.bindTooltip(this.labels.userGuess, {
        direction: 'top',
        offset: [0, TOOLTIP_OFFSET_Y_PX],
        className: 'h5p-find-the-location-tooltip h5p-find-the-location-tooltip--user',
      });
    }
    else {
      this.userMarker.setLatLng(latlng);
    }
  }

  /**
   * Show the correct location marker and, if user placed a pin, the connecting line.
   * @param {object} correctCoords Correct coordinate pair ({ lat, lng }).
   * @param {string} [distanceLabel] Optional formatted distance label for the line tooltip.
   * @param {boolean} [isCorrect] Whether the learner's attempt passed.
   */
  showResult(correctCoords, distanceLabel = '', isCorrect = false) {
    const correctLatLng = L.latLng(correctCoords.lat, correctCoords.lng);

    if (!this.correctMarker) {
      this.correctMarker = L.marker(correctLatLng, {
        icon: createPinIcon('correct'),
        zIndexOffset: CORRECT_MARKER_ZINDEX,
      }).addTo(this.map);

      this.correctMarker.bindTooltip(this.labels.correctLocation, {
        permanent: true,
        direction: 'top',
        offset: [0, TOOLTIP_OFFSET_Y_PX],
        className: 'h5p-find-the-location-tooltip h5p-find-the-location-tooltip--solution',
      }).openTooltip();
    }
    else {
      this.correctMarker.setLatLng(correctLatLng);
    }

    if (this.userMarker) {
      const userLatLng = this.userMarker.getLatLng();
      const userStateClass = isCorrect ?
        'h5p-find-the-location-tooltip--correct' :
        'h5p-find-the-location-tooltip--incorrect';

      this.userMarker.unbindTooltip();
      this.userMarker.bindTooltip(this.labels.userGuess, {
        permanent: true,
        direction: 'top',
        offset: [0, TOOLTIP_OFFSET_Y_PX],
        className: `h5p-find-the-location-tooltip ${userStateClass}`,
      }).openTooltip();

      if (!this.resultLine) {
        this.resultLine = L.polyline([userLatLng, correctLatLng], {
          className: 'h5p-find-the-location-result-line',
          weight: 3,
          opacity: 0.9,
          dashArray: '8, 8',
        }).addTo(this.map);
      }
      else {
        this.resultLine.setLatLngs([userLatLng, correctLatLng]);
      }

      if (distanceLabel) {
        this.resultLine.unbindTooltip();
        this.resultLine.bindTooltip(distanceLabel, {
          permanent: true,
          direction: 'center',
          className: 'h5p-find-the-location-tooltip h5p-find-the-location-tooltip--distance',
        }).openTooltip();
      }
    }

    this.fitResultBounds();
  }

  /**
   * Fit map bounds to show result markers and line (or center on correct marker).
   */
  fitResultBounds() {
    if (!this.map || !this.correctMarker) {
      return;
    }

    this.invalidateSize();

    if (this.userMarker && this.resultLine) {
      const bounds = L.featureGroup([
        this.userMarker,
        this.correctMarker,
        this.resultLine,
      ]).getBounds();

      this.map.fitBounds(bounds, {
        padding: [FIT_PADDING_PX, FIT_PADDING_PX],
        maxZoom: MAX_RESULT_ZOOM,
      });
    }
    else {
      this.map.setView(this.correctMarker.getLatLng(), SOLUTION_ONLY_ZOOM);
    }
  }

  /**
   * Calculate distance between two coordinate pairs in kilometers.
   * @param {object} coords1 First coordinate pair ({ lat, lng }).
   * @param {object} coords2 Second coordinate pair ({ lat, lng }).
   * @returns {number} Distance in kilometers.
   */
  calculateDistanceKm(coords1, coords2) {
    if (this.map) {
      return this.map.distance(
        L.latLng(coords1.lat, coords1.lng),
        L.latLng(coords2.lat, coords2.lng),
      ) / METERS_PER_KM;
    }

    return Util.calculateHaversineDistanceKm(coords1, coords2);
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

    this.map.setView(DEFAULT_CENTER, DEFAULT_ZOOM);
  }

  /**
   * Clean up observers and Leaflet map instance.
   */
  destroy() {
    if (this.resizeObserver) {
      this.resizeObserver.disconnect();
      this.resizeObserver = null;
    }

    if (this.map) {
      this.map.remove();
      this.map = null;
    }
  }
}
