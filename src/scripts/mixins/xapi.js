import Util from '@services/util.js';
import { DEFAULT_DESCRIPTION } from '@scripts/h5p-find-the-location.js';

/**
 * Mixin containing methods for xAPI statements.
 */
export default class XAPI {
  /**
   * Build xAPI answer event.
   * @returns {H5P.XAPIEvent} XAPI answer event.
   */
  getXAPIAnswerEvent() {
    const xAPIEvent = this.createXAPIEvent('answered');

    xAPIEvent.setScoredResult(
      this.getScore(),
      this.getMaxScore(),
      this,
      true,
      this.isPassed(),
    );

    xAPIEvent.data.statement.result.response = this.userCoords ?
      Util.formatCoordinates(this.userCoords.lat, this.userCoords.lng) :
      '';

    return xAPIEvent;
  }

  /**
   * Create an xAPI event with activity definition.
   * @param {string} verb Short id of the verb to trigger.
   * @returns {H5P.XAPIEvent} Event template.
   */
  createXAPIEvent(verb) {
    const xAPIEvent = this.createXAPIEventTemplate(verb);
    Util.extend(
      xAPIEvent.getVerifiedStatementValue(['object', 'definition']),
      this.getXAPIDefinition(),
    );

    return xAPIEvent;
  }

  /**
   * Get the xAPI definition for the xAPI object.
   * @returns {object} XAPI definition.
   */
  getXAPIDefinition() {
    const correctCoords = this.getCorrectCoords();
    const title = this.getTitle();
    const description = this.getXAPIDescription();

    const definition = {
      name: {
        [this.languageTag]: title,
        'en-US': title,
      },
      description: {
        [this.languageTag]: description,
        'en-US': description,
      },
      type: 'http://adlnet.gov/expapi/activities/cmi.interaction',
      interactionType: 'other',
      correctResponsesPattern: [
        Util.formatCoordinates(correctCoords.lat, correctCoords.lng),
      ],
    };

    return definition;
  }

  /**
   * Get plain-text task description for xAPI.
   * @returns {string} Description.
   */
  getXAPIDescription() {
    const stripped = Util.stripHTML(Util.htmlDecode(this.params.question || '')).trim();
    return stripped || DEFAULT_DESCRIPTION;
  }
}
