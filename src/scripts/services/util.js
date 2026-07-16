/**
 * Calculate the score based on the distance, tolerance, max penalty, and max score.
 * @param {number} distanceKm Distance between user selection and correct location.
 * @param {number} maxScore Maximum score possible.
 * @param {number} toleranceRadius Tolerance radius where score is maxScore.
 * @param {number} maxPenaltyDistance Distance at or beyond which score is 0.
 * @returns {number} The calculated score.
 */
export function calculateScore(distanceKm, maxScore, toleranceRadius, maxPenaltyDistance) {
  const tolerance = Math.max(0, Number(toleranceRadius) || 0);
  const maxPenalty = Math.max(0, Number(maxPenaltyDistance) || 0);
  let normalizedDistance;

  if (distanceKm <= tolerance) {
    return maxScore;
  }

  if (distanceKm >= maxPenalty) {
    return 0;
  }

  if (maxPenalty <= tolerance) {
    return 0;
  }

  normalizedDistance = 1 - ((distanceKm - tolerance) / (maxPenalty - tolerance));
  normalizedDistance = Math.max(0, Math.min(1, normalizedDistance));

  return Math.round((maxScore * normalizedDistance) * 100) / 100;
}

/**
 * Format the distance to a user-friendly string.
 * @param {number} distanceKm Distance in kilometers.
 * @returns {string} Formatted distance string.
 */
export function formatDistance(distanceKm) {
  return (Math.round(distanceKm * 100) / 100).toFixed(2) + ' km';
}
