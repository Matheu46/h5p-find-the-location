var H5PPresave = H5PPresave || {};

/**
 * Resolve the presave logic for the content type Find The Location.
 *
 * @param {object} content
 * @param {function} finished
 * @constructor
 */
H5PPresave['H5P.FindTheLocation'] = function (content, finished) {
  var presave = H5PEditor.Presave;

  if (isContentInvalid()) {
    throw new presave.exceptions.InvalidContentSemanticsException('Invalid Find The Location Error');
  }

  var score = presave.checkNestedRequirements(content, 'content.maxScore') ?
    Number(content.maxScore) :
    10;

  if (isNaN(score) || score < 1) {
    score = 1;
  }

  presave.validateScore(score);

  finished({ maxScore: score });

  /**
   * Check if required parameters are present.
   * @return {boolean}
   */
  function isContentInvalid() {
    return !presave.checkNestedRequirements(content, 'content.correctLocation') ||
      typeof content.correctLocation.latitude !== 'number' ||
      typeof content.correctLocation.longitude !== 'number';
  }
};
