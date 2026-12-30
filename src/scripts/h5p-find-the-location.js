import MapComponent from '@components/map.js';
import QuestionTypeContract from '@mixins/question-type-contract.js';
import XAPI from '@mixins/xapi.js';
import Util from '@services/util.js';

/** @constant {string} DEFAULT_DESCRIPTION Default task title/description. */
export const DEFAULT_DESCRIPTION = 'Find The Location';

/** @constant {number} EXPAND_TRANSITION_DELAY_MS Delay before invalidating map size after expand. */
const EXPAND_TRANSITION_DELAY_MS = 280;

/** @constant {number} COLLAPSE_TRANSITION_DELAY_MS Delay before invalidating map size after reopen. */
const COLLAPSE_TRANSITION_DELAY_MS = 60;

/** @constant {number} PERCENT_MULTIPLIER Multiplier to convert ratio to percentage. */
const PERCENT_MULTIPLIER = 100;

const ICON_EXPAND = [
  '<svg viewBox="0 0 20 20" width="16" height="16" fill="none" stroke="currentColor"',
  ' stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">',
  '<polyline points="13 3 17 3 17 7"/><polyline points="7 17 3 17 3 13"/>',
  '<line x1="17" y1="3" x2="11" y2="9"/><line x1="3" y1="17" x2="9" y2="11"/></svg>',
].join('');

const ICON_SHRINK = [
  '<svg viewBox="0 0 20 20" width="16" height="16" fill="none" stroke="currentColor"',
  ' stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">',
  '<polyline points="11 9 11 5 15 5"/><polyline points="9 11 9 15 5 15"/>',
  '<line x1="17" y1="3" x2="11" y2="9"/><line x1="3" y1="17" x2="9" y2="11"/></svg>',
].join('');

const ICON_MINIMIZE = [
  '<svg viewBox="0 0 20 20" width="16" height="16" fill="none" stroke="currentColor"',
  ' stroke-width="2" stroke-linecap="round" aria-hidden="true">',
  '<line x1="4" y1="10" x2="16" y2="10"/></svg>',
].join('');

const ICON_MAP = [
  '<svg viewBox="0 0 20 20" width="16" height="16" fill="none" stroke="currentColor"',
  ' stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">',
  '<polygon points="2 5 7 3 13 5 18 3 18 15 13 17 7 15 2 17 2 5"/>',
  '<line x1="7" y1="3" x2="7" y2="15"/><line x1="13" y1="5" x2="13" y2="17"/></svg>',
].join('');

export default class FindTheLocation extends H5P.Question {
  /**
   * @class
   * @param {object} params Parameters passed by the editor.
   * @param {number} contentId Content's id.
   * @param {object} [extras] Saved state, metadata, etc.
   */
  constructor(params, contentId, extras = {}) {
    super('find-the-location', { theme: true });

    Util.addMixins(FindTheLocation, [QuestionTypeContract, XAPI]);

    this.params = Util.extend({
      question: '',
      media: null,
      correctLocation: {
        latitude: 0,
        longitude: 0,
      },
      toleranceRadius: 5,
      maxPenaltyDistance: 2000,
      maxScore: 10,
      overallFeedback: [],
      behaviour: {
        enableRetry: true,
        enableSolutionsButton: true,
        passPercentage: 50,
      },
      l10n: {
        checkAnswer: 'Check',
        submitAnswer: 'Submit',
        tryAgain: 'Retry',
        showSolution: 'Show solution',
        mapTitle: 'Map',
        openMap: 'Open map',
        clickToMark: 'Click on the map to place a pin',
        confirmGuess: 'Confirm guess',
        guessConfirmed: 'Guess confirmed',
        userGuessMarker: 'Your guess',
        correctLocationMarker: 'Correct location',
        distanceUnit: 'km',
        feedbackDistance: 'Your mark was @distance from the correct location.',
      },
      a11y: {
        checkAnswer: 'Check the answer. The distance to the correct location and your score will be shown.',
        tryAgain: 'Retry the task. Reset your pin on the map and start the task over again.',
        showSolution: 'Show the solution. The correct location will be highlighted on the map.',
        expandMap: 'Expand map',
        shrinkMap: 'Shrink map',
        hideMap: 'Hide map',
        yourResult: 'You got @score out of @total points',
      },
    }, params);

    this.sanitizeStrings(this.params.l10n);
    this.sanitizeStrings(this.params.a11y);

    this.contentId = contentId;
    this.extras = extras;
    this.languageTag = Util.formatLanguageCode(extras?.metadata?.defaultLanguage || 'en');

    this.answerGiven = false;
    this.answered = false;
    this.solutionShown = false;
    this.contentWasReset = false;
    this.score = 0;
    this.userCoords = null;
    this.distanceKm = null;

    this.hasMedia = Boolean(this.params.media && this.params.media.library);
    this.isMapExpanded = false;
    this.isMapCollapsed = false;

    this.mapComponent = null;
    this.mapPanel = null;
    this.expandButton = null;
    this.reopenMapButton = null;
    this.confirmButton = null;
    this.mediaInstance = null;
  }

  /**
   * Decode HTML entities and strip HTML tags from editor strings.
   * @param {object} group Dictionary of strings to sanitize in place.
   */
  sanitizeStrings(group) {
    Object.keys(group).forEach((key) => {
      group[key] = Util.stripHTML(Util.htmlDecode(group[key]));
    });
  }

  /**
   * Get the target correct coordinates.
   * @returns {{ lat: number, lng: number }} Correct coordinate pair.
   */
  getCorrectCoords() {
    return {
      lat: Number(this.params.correctLocation.latitude) || 0,
      lng: Number(this.params.correctLocation.longitude) || 0,
    };
  }

  /**
   * Register DOM elements with H5P.Question.
   */
  registerDomElements() {
    if (this.params.question) {
      const introduction = document.createElement('div');
      introduction.className = 'h5p-find-the-location-introduction';

      const question = document.createElement('div');
      question.className = 'h5p-find-the-location-question';
      question.innerHTML = this.params.question;
      introduction.appendChild(question);

      this.setIntroduction(introduction);
    }

    const content = document.createElement('div');
    content.className = 'h5p-find-the-location-content';

    const stage = document.createElement('div');
    stage.className = `h5p-find-the-location-stage ${this.hasMedia ? 'has-media' : 'is-map-only'}`;

    if (this.hasMedia) {
      this.attachMedia(stage);
    }

    // Floating / expandable map panel
    this.mapPanel = document.createElement('div');
    this.mapPanel.className = 'h5p-find-the-location-map-panel';

    if (this.hasMedia) {
      const toolbar = document.createElement('div');
      toolbar.className = 'h5p-find-the-location-map-toolbar';

      const title = document.createElement('span');
      title.className = 'h5p-find-the-location-map-title';
      title.textContent = this.params.l10n.mapTitle;

      const actions = document.createElement('div');
      actions.className = 'h5p-find-the-location-map-actions';

      this.expandButton = document.createElement('button');
      this.expandButton.type = 'button';
      this.expandButton.className = 'h5p-find-the-location-icon-btn';
      this.expandButton.innerHTML = ICON_EXPAND;
      this.expandButton.title = this.params.a11y.expandMap;
      this.expandButton.setAttribute('aria-label', this.params.a11y.expandMap);
      this.expandButton.addEventListener('click', () => {
        this.setMapExpanded(!this.isMapExpanded);
      });

      const collapseButton = document.createElement('button');
      collapseButton.type = 'button';
      collapseButton.className = 'h5p-find-the-location-icon-btn';
      collapseButton.innerHTML = ICON_MINIMIZE;
      collapseButton.title = this.params.a11y.hideMap;
      collapseButton.setAttribute('aria-label', this.params.a11y.hideMap);
      collapseButton.addEventListener('click', () => {
        this.setMapCollapsed(true);
      });

      actions.appendChild(this.expandButton);
      actions.appendChild(collapseButton);
      toolbar.appendChild(title);
      toolbar.appendChild(actions);
      this.mapPanel.appendChild(toolbar);
    }

    const mapContainer = document.createElement('div');
    mapContainer.className = 'h5p-find-the-location-map';
    this.mapPanel.appendChild(mapContainer);

    const footer = document.createElement('div');
    footer.className = 'h5p-find-the-location-map-footer';

    this.confirmButton = document.createElement('button');
    this.confirmButton.type = 'button';
    this.confirmButton.className = 'h5p-find-the-location-confirm-btn';
    this.confirmButton.textContent = this.params.l10n.clickToMark;
    this.confirmButton.disabled = true;
    this.confirmButton.addEventListener('click', () => {
      this.checkAnswer();
    });

    footer.appendChild(this.confirmButton);
    this.mapPanel.appendChild(footer);
    stage.appendChild(this.mapPanel);

    if (this.hasMedia) {
      this.reopenMapButton = document.createElement('button');
      this.reopenMapButton.type = 'button';
      this.reopenMapButton.className = 'h5p-find-the-location-reopen-btn';

      const reopenLabel = document.createElement('span');
      reopenLabel.textContent = this.params.l10n.openMap;
      this.reopenMapButton.innerHTML = ICON_MAP;
      this.reopenMapButton.appendChild(reopenLabel);
      this.reopenMapButton.hidden = true;
      this.reopenMapButton.addEventListener('click', () => {
        this.setMapCollapsed(false);
      });
      stage.appendChild(this.reopenMapButton);
    }

    content.appendChild(stage);
    this.setContent(content);

    this.addButtons();

    this.mapComponent = new MapComponent(
      mapContainer,
      {
        labels: {
          userGuess: this.params.l10n.userGuessMarker,
          correctLocation: this.params.l10n.correctLocationMarker,
        },
      },
      {
        onClick: (coords) => {
          if (this.answered) {
            return;
          }
          this.setUserMarker(coords);
        },
      },
    );

    this.mapPanel.addEventListener('transitionend', (event) => {
      if (event.target === this.mapPanel && this.mapComponent) {
        this.mapComponent.invalidateSize();
        if (this.solutionShown) {
          this.mapComponent.fitResultBounds();
        }
      }
    });

    this.on('resize', () => {
      if (this.mapComponent) {
        this.mapComponent.invalidateSize();
      }
    });

    this.restorePreviousState();
  }

  /**
   * Register standard H5P.Question buttons.
   */
  addButtons() {
    this.addButton(
      'check-answer',
      this.params.l10n.checkAnswer,
      () => {
        this.checkAnswer();
      },
      false,
      {
        'aria-label': this.params.a11y.checkAnswer,
      },
      {
        contentData: this.extras,
        textIfSubmitting: this.params.l10n.submitAnswer,
      },
    );

    this.addButton(
      'show-solution',
      this.params.l10n.showSolution,
      () => {
        this.showSolutions();
      },
      false,
      {
        'aria-label': this.params.a11y.showSolution,
      },
    );

    this.addButton(
      'try-again',
      this.params.l10n.tryAgain,
      () => {
        this.resetTask();
      },
      false,
      {
        'aria-label': this.params.a11y.tryAgain,
      },
    );
  }

  /**
   * Restore previously saved state from LMS if available.
   */
  restorePreviousState() {
    const state = this.extras?.previousState;
    if (!state || typeof state !== 'object') {
      return;
    }

    if (
      state.userCoords &&
      typeof state.userCoords.lat === 'number' &&
      typeof state.userCoords.lng === 'number'
    ) {
      this.setUserMarker(state.userCoords, { silent: true });
    }

    if (state.answered) {
      this.checkAnswer({ silent: true, showSolutionImmediately: Boolean(state.solutionShown) });
    }
    else if (state.solutionShown) {
      this.showSolutions();
    }
  }

  /**
   * Toggle expanded state of the floating map panel.
   * @param {boolean} expanded Whether the map panel should be expanded.
   */
  setMapExpanded(expanded) {
    if (!this.hasMedia || !this.mapPanel) {
      return;
    }

    this.isMapExpanded = expanded;
    this.mapPanel.classList.toggle('is-expanded', expanded);

    if (this.expandButton) {
      this.expandButton.innerHTML = expanded ? ICON_SHRINK : ICON_EXPAND;
      const label = expanded ? this.params.a11y.shrinkMap : this.params.a11y.expandMap;
      this.expandButton.title = label;
      this.expandButton.setAttribute('aria-label', label);
    }

    setTimeout(() => {
      if (this.mapComponent) {
        this.mapComponent.invalidateSize();
        if (this.solutionShown) {
          this.mapComponent.fitResultBounds();
        }
      }
      this.trigger('resize');
    }, EXPAND_TRANSITION_DELAY_MS);
  }

  /**
   * Toggle collapsed (hidden) state of the floating map panel.
   * @param {boolean} collapsed Whether the map panel should be collapsed.
   */
  setMapCollapsed(collapsed) {
    if (!this.hasMedia || !this.mapPanel) {
      return;
    }

    this.isMapCollapsed = collapsed;
    this.mapPanel.classList.toggle('is-collapsed', collapsed);

    if (this.reopenMapButton) {
      this.reopenMapButton.hidden = !collapsed;
    }

    if (!collapsed && this.mapComponent) {
      setTimeout(() => {
        this.mapComponent.invalidateSize();
      }, COLLAPSE_TRANSITION_DELAY_MS);
    }
  }

  /**
   * Attach media content.
   * @param {HTMLElement} container Stage element.
   */
  attachMedia(container) {
    if (!this.hasMedia) {
      return;
    }

    this.mediaInstance = H5P.newRunnable(this.params.media, this.contentId);

    const mediaWrapper = document.createElement('div');
    mediaWrapper.className = 'h5p-find-the-location-media-stage';
    container.appendChild(mediaWrapper);

    this.mediaInstance.attach(H5P.jQuery(mediaWrapper));
  }

  /**
   * Handle user choosing a coordinate.
   * @param {{ lat: number, lng: number }} coords Chosen coordinates.
   * @param {object} [options] Options.
   * @param {boolean} [options.silent] Skip xAPI interaction event (used when restoring state).
   */
  setUserMarker(coords, options = {}) {
    this.userCoords = coords;
    this.answerGiven = true;
    this.contentWasReset = false;

    if (this.confirmButton) {
      this.confirmButton.disabled = false;
      this.confirmButton.textContent = this.params.l10n.confirmGuess;
    }

    this.showButton('check-answer');

    if (this.mapComponent) {
      this.mapComponent.setUserMarker(coords);
    }

    if (!options.silent) {
      this.triggerXAPI('interacted');
    }

    this.trigger('resize');
  }

  /**
   * Check user answer and show result/score.
   * @param {object} [options] Options.
   * @param {boolean} [options.silent] Skip xAPI answered event and screen-reader announcement.
   * @param {boolean} [options.showSolutionImmediately] Force showing solution markers.
   */
  checkAnswer(options = {}) {
    if (this.answered || !this.userCoords) {
      return;
    }

    const correctCoords = this.getCorrectCoords();
    const maxScore = this.getMaxScore();

    this.distanceKm = this.mapComponent.calculateDistanceKm(this.userCoords, correctCoords);
    this.score = Util.calculateScore(
      this.distanceKm,
      maxScore,
      this.params.toleranceRadius,
      this.params.maxPenaltyDistance,
    );
    this.answered = true;

    if (this.confirmButton) {
      this.confirmButton.disabled = true;
      this.confirmButton.textContent = this.params.l10n.guessConfirmed;
    }

    this.hideButton('check-answer');

    const formattedDistance = Util.formatDistance(this.distanceKm, this.params.l10n.distanceUnit);
    const shouldRevealSolution =
      options.showSolutionImmediately ||
      this.score >= maxScore;

    if (shouldRevealSolution) {
      this.solutionShown = true;
      if (this.hasMedia) {
        this.setMapCollapsed(false);
        this.setMapExpanded(true);
      }
      this.mapComponent.showResult(correctCoords, formattedDistance);
    }
    else if (this.params.behaviour.enableSolutionsButton) {
      this.showButton('show-solution');
    }

    if (this.params.behaviour.enableRetry) {
      this.showButton('try-again');
    }

    const distanceFeedback = this.params.l10n.feedbackDistance.replace('@distance', formattedDistance);
    const ratio = maxScore > 0 ? this.score / maxScore : 0;
    const rangeFeedback = H5P.Question.determineOverallFeedback(this.params.overallFeedback, ratio);
    const feedbackText = rangeFeedback ? `${rangeFeedback} ${distanceFeedback}` : distanceFeedback;

    const scoreBarLabel = this.params.a11y.yourResult
      .replace('@score', ':num')
      .replace('@total', ':total');

    this.setFeedback(feedbackText, this.score, maxScore, scoreBarLabel);

    if (!options.silent) {
      const announcement = this.params.a11y.yourResult
        .replace('@score', String(this.score))
        .replace('@total', String(maxScore));
      this.read(`${feedbackText} ${announcement}`);
      this.trigger(this.getXAPIAnswerEvent());
    }

    this.trigger('resize');
  }

  /**
   * Check if task is passed according to configured pass percentage.
   * @returns {boolean} True if passed.
   */
  isPassed() {
    const maxScore = this.getMaxScore();
    if (maxScore === 0) {
      return true;
    }

    const passPercentage = Math.max(0, Math.min(PERCENT_MULTIPLIER, Number(this.params.behaviour.passPercentage) || 0));
    return ((this.getScore() / maxScore) * PERCENT_MULTIPLIER) >= passPercentage;
  }
}
