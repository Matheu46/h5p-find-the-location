import Util from '@services/util.js';
import { DEFAULT_DESCRIPTION } from '@scripts/h5p-find-the-location.js';

/**
 * Mixin containing methods for H5P Question Type Contract.
 */
export default class QuestionTypeContract {
  /**
   * Check if result has been submitted or input has been given.
   * @returns {boolean} True if answer was given.
   * @see contract at {@link https://h5p.org/documentation/developers/contracts#guides-header-1}
   */
  getAnswerGiven() {
    return Boolean(this.answerGiven);
  }

  /**
   * Get latest score.
   * @returns {number} Latest score.
   * @see contract at {@link https://h5p.org/documentation/developers/contracts#guides-header-2}
   */
  getScore() {
    return this.score;
  }

  /**
   * Get maximum possible score.
   * @returns {number} Maximum possible score.
   * @see contract at {@link https://h5p.org/documentation/developers/contracts#guides-header-3}
   */
  getMaxScore() {
    return Math.max(0, Number(this.params.maxScore) || 0);
  }

  /**
   * Show solutions.
   * @see contract at {@link https://h5p.org/documentation/developers/contracts#guides-header-4}
   */
  showSolutions() {
    this.answered = true;
    this.solutionShown = true;

    if (this.confirmButton) {
      this.confirmButton.disabled = true;
      this.confirmButton.textContent = this.params.l10n.guessConfirmed;
    }

    this.hideButton('check-answer');
    this.hideButton('show-solution');

    if (this.params.behaviour.enableRetry) {
      this.showButton('try-again');
    }

    if (this.hasMedia) {
      this.setMapCollapsed(false);
      this.setMapExpanded(true);
    }

    if (this.mapComponent) {
      const correctCoords = this.getCorrectCoords();
      const formattedDistance = this.distanceKm !== null ?
        Util.formatDistance(this.distanceKm, this.params.l10n.distanceUnit) :
        '';
      this.mapComponent.showResult(correctCoords, formattedDistance);
    }

    this.trigger('resize');
  }

  /**
   * Reset task to its initial state.
   * @see contract at {@link https://h5p.org/documentation/developers/contracts#guides-header-5}
   */
  resetTask() {
    this.answered = false;
    this.answerGiven = false;
    this.solutionShown = false;
    this.contentWasReset = true;
    this.score = 0;
    this.userCoords = null;
    this.distanceKm = null;

    if (this.confirmButton) {
      this.confirmButton.disabled = true;
      this.confirmButton.textContent = this.params.l10n.clickToMark;
    }

    this.hideButton('check-answer');
    this.hideButton('show-solution');
    this.hideButton('try-again');

    if (this.hasMedia) {
      this.setMapExpanded(false);
      this.setMapCollapsed(false);
    }

    if (this.mapComponent) {
      this.mapComponent.reset();
    }

    this.removeFeedback();
    this.trigger('resize');
  }

  /**
   * Get xAPI data.
   * @returns {object} XAPI statement wrapper.
   * @see contract at {@link https://h5p.org/documentation/developers/contracts#guides-header-6}
   */
  getXAPIData() {
    return {
      statement: this.getXAPIAnswerEvent().data.statement,
    };
  }

  /**
   * Return the current state for LMS persistence.
   * @returns {object|undefined} Current state, empty object after reset, or undefined.
   * @see contract at {@link https://h5p.org/documentation/developers/contracts#guides-header-7}
   */
  getCurrentState() {
    if (!this.getAnswerGiven()) {
      return this.contentWasReset ? {} : undefined;
    }

    return {
      userCoords: this.userCoords,
      answered: this.answered,
      solutionShown: this.solutionShown,
      score: this.score,
      distanceKm: this.distanceKm,
    };
  }

  /**
   * Get task title.
   * @returns {string} Task title.
   */
  getTitle() {
    return H5P.createTitle(
      this.extras?.metadata?.title || DEFAULT_DESCRIPTION,
    );
  }
}
