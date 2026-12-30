/** @constant {number} EARTH_RADIUS_KM Mean radius of Earth in kilometers. */
const EARTH_RADIUS_KM = 6371;

/** @constant {number} DEGREES_IN_HALF_CIRCLE Degrees in a half circle. */
const DEGREES_IN_HALF_CIRCLE = 180;

/** @constant {number} SCORE_PRECISION_FACTOR Factor for rounding scores to 2 decimals. */
const SCORE_PRECISION_FACTOR = 100;

/** @constant {number} DISTANCE_DECIMALS Decimal places for formatted distances. */
const DISTANCE_DECIMALS = 2;

/** @constant {number} HALF_DIVISOR Divisor for half-angle Haversine math. */
const HALF_DIVISOR = 2;

/** @constant {number} COORDINATE_DECIMALS Decimal places for formatted coordinates. */
const COORDINATE_DECIMALS = 6;

/** Class for utility functions. */
export default class Util {
  /**
   * Deeply extend target object with source objects.
   * @returns {object} Merged object.
   */
  static extend() {
    for (let i = 1; i < arguments.length; i++) {
      for (const key in arguments[i]) {
        if (Object.prototype.hasOwnProperty.call(arguments[i], key)) {
          const targetVal = arguments[0][key];
          const sourceVal = arguments[i][key];

          if (
            targetVal !== null &&
            sourceVal !== null &&
            typeof targetVal === 'object' &&
            typeof sourceVal === 'object' &&
            !Array.isArray(targetVal) &&
            !Array.isArray(sourceVal)
          ) {
            Util.extend(targetVal, sourceVal);
          }
          else {
            arguments[0][key] = sourceVal;
          }
        }
      }
    }

    return arguments[0];
  }

  /**
   * Add mixins to a class.
   * @param {object} [master] Master class to add mixins to.
   * @param {object[]|object} [mixins] Mixins to be added to master.
   */
  static addMixins(master = {}, mixins = []) {
    if (!master.prototype) {
      return;
    }

    const mixinList = Array.isArray(mixins) ? mixins : [mixins];
    const masterPrototype = master.prototype;

    mixinList.forEach((mixin) => {
      const mixinPrototype = mixin.prototype;
      Object.getOwnPropertyNames(mixinPrototype).forEach((property) => {
        if (property === 'constructor') {
          return;
        }

        if (Object.getOwnPropertyNames(masterPrototype).includes(property)) {
          return;
        }

        masterPrototype[property] = mixinPrototype[property];
      });
    });
  }

  /**
   * Retrieve true string from HTML encoded string.
   * @param {string} input Input string.
   * @returns {string} Output string.
   */
  static htmlDecode(input) {
    if (typeof input !== 'string') {
      return '';
    }

    const dparser = new DOMParser().parseFromString(input, 'text/html');
    return dparser.documentElement.textContent || '';
  }

  /**
   * Retrieve string without HTML tags.
   * @param {string} html Input string.
   * @returns {string} Output string.
   */
  static stripHTML(html) {
    if (typeof html !== 'string') {
      return '';
    }

    const div = document.createElement('div');
    div.innerHTML = html;
    return div.textContent || div.innerText || '';
  }

  /**
   * Format language tag (RFC 5646).
   * @param {string} languageCode Language tag.
   * @returns {string} Formatted language tag.
   */
  static formatLanguageCode(languageCode) {
    if (typeof languageCode !== 'string' || !languageCode.trim()) {
      return 'en';
    }

    const segments = languageCode.split('-');
    segments[0] = segments[0].toLowerCase();
    if (segments.length > 1) {
      segments[1] = segments[1].toUpperCase();
    }

    return segments.join('-');
  }

  /**
   * Calculate Haversine distance between two coordinates in kilometers.
   * @param {object} coords1 First coordinate pair ({ lat, lng }).
   * @param {object} coords2 Second coordinate pair ({ lat, lng }).
   * @returns {number} Distance in kilometers.
   */
  static calculateHaversineDistanceKm(coords1, coords2) {
    const toRad = (deg) => (deg * Math.PI) / DEGREES_IN_HALF_CIRCLE;
    const dLat = toRad(coords2.lat - coords1.lat);
    const dLng = toRad(coords2.lng - coords1.lng);

    const a =
      Math.sin(dLat / HALF_DIVISOR) * Math.sin(dLat / HALF_DIVISOR) +
      Math.cos(toRad(coords1.lat)) *
      Math.cos(toRad(coords2.lat)) *
      Math.sin(dLng / HALF_DIVISOR) *
      Math.sin(dLng / HALF_DIVISOR);

    const c = HALF_DIVISOR * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    return EARTH_RADIUS_KM * c;
  }

  /**
   * Calculate score based on distance, tolerance, max penalty, and max score.
   * @param {number} distanceKm Distance between user selection and correct location.
   * @param {number} maxScore Maximum score possible.
   * @param {number} toleranceRadius Tolerance radius where score is maxScore.
   * @param {number} maxPenaltyDistance Distance at or beyond which score is 0.
   * @returns {number} The calculated score.
   */
  static calculateScore(distanceKm, maxScore, toleranceRadius, maxPenaltyDistance) {
    const tolerance = Math.max(0, Number(toleranceRadius) || 0);
    const maxPenalty = Math.max(0, Number(maxPenaltyDistance) || 0);

    if (distanceKm <= tolerance) {
      return maxScore;
    }

    if (distanceKm >= maxPenalty || maxPenalty <= tolerance) {
      return 0;
    }

    let normalizedDistance = 1 - ((distanceKm - tolerance) / (maxPenalty - tolerance));
    normalizedDistance = Math.max(0, Math.min(1, normalizedDistance));

    return Math.round((maxScore * normalizedDistance) * SCORE_PRECISION_FACTOR) / SCORE_PRECISION_FACTOR;
  }

  /**
   * Format distance to a user-friendly string.
   * @param {number} distanceKm Distance in kilometers.
   * @param {string} [unit] Unit label.
   * @returns {string} Formatted distance string.
   */
  static formatDistance(distanceKm, unit = 'km') {
    const rounded = (Math.round(distanceKm * SCORE_PRECISION_FACTOR) / SCORE_PRECISION_FACTOR)
      .toFixed(DISTANCE_DECIMALS);
    return `${rounded} ${unit}`.trim();
  }

  /**
   * Format latitude and longitude for xAPI strings.
   * @param {number} lat Latitude.
   * @param {number} lng Longitude.
   * @returns {string} Formatted "lat,lng" string.
   */
  static formatCoordinates(lat, lng) {
    return `${Number(lat).toFixed(COORDINATE_DECIMALS)},${Number(lng).toFixed(COORDINATE_DECIMALS)}`;
  }
}
