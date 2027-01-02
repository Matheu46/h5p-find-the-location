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

/** @constant {number} FULLSCREEN_RESIZE_DELAY_MS Delay before invalidating map size after fullscreen change. */
const FULLSCREEN_RESIZE_DELAY_MS = 100;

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

const ICON_PIN = [
  '<svg viewBox="0 0 20 20" width="14" height="14" fill="none" stroke="currentColor"',
  ' stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">',
  '<path d="M10 2a5.5 5.5 0 0 0-5.5 5.5c0 4.2 5.5 10.5 5.5 10.5s5.5-6.3 5.5-10.5A5.5 5.5 0 0 0 10 2z"/>',
  '<circle cx="10" cy="7.5" r="2"/></svg>',
].join('');

const ICON_FULLSCREEN_ENTER = [
  '<svg viewBox="0 0 20 20" width="16" height="16" fill="none" stroke="currentColor"',
  ' stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">',
  '<polyline points="3 7 3 3 7 3"/><polyline points="13 3 17 3 17 7"/>',
  '<polyline points="17 13 17 17 13 17"/><polyline points="7 17 3 17 3 13"/></svg>',
].join('');

const ICON_FULLSCREEN_EXIT = [
  '<svg viewBox="0 0 20 20" width="16" height="16" fill="none" stroke="currentColor"',
  ' stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">',
  '<polyline points="7 3 7 7 3 7"/><polyline points="17 7 13 7 13 3"/>',
  '<polyline points="13 17 13 13 17 13"/><polyline points="3 13 7 13 7 17"/></svg>',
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
        enterFullscreen: 'Enter fullscreen',
        exitFullscreen: 'Exit fullscreen',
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
    this.isFullscreen = false;

    this.mapComponent = null;
    this.stageElement = null;
    this.mapPanel = null;
    this.expandButton = null;
    this.reopenMapButton = null;
    this.fullscreenButton = null;
    this.statusTextElement = null;
    this.statusBarElement = null;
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
    const canFullscreen = Boolean(
      (H5P.canHasFullScreen || H5P.fullscreenSupported) &&
      (typeof this.isRoot !== 'function' || this.isRoot()),
    );

    // 1. Native H5P.Question introduction row with activity-level fullscreen toggle
    if (this.params.question || canFullscreen) {
      const introRow = document.createElement('div');
      introRow.className = 'h5p-find-the-location-intro-row';

      if (this.params.question) {
        const introText = document.createElement('div');
        introText.className = 'h5p-find-the-location-intro-text';
        introText.innerHTML = this.params.question;
        introRow.appendChild(introText);
      }

      if (canFullscreen) {
        this.fullscreenButton = this.createFullscreenButton();
        introRow.appendChild(this.fullscreenButton);
      }

      this.setIntroduction(introRow);
    }

    // 2. Interactive stage (media + floating expandable map panel, or full-stage map)
    const content = document.createElement('div');
    content.className = 'h5p-find-the-location-content';

    const stage = document.createElement('div');
    stage.className = `h5p-find-the-location-stage ${this.hasMedia ? 'has-media' : 'is-map-only'}`;
    this.stageElement = stage;

    if (this.hasMedia) {
      this.attachMedia(stage);
    }

    this.mapPanel = document.createElement('div');
    this.mapPanel.className = 'h5p-find-the-location-map-panel';

    // Map header toolbar (styled with H5P theme tokens)
    const toolbar = document.createElement('div');
    toolbar.className = 'h5p-find-the-location-map-toolbar';

    const titleWrap = document.createElement('div');
    titleWrap.className = 'h5p-find-the-location-map-title-wrap';
    titleWrap.innerHTML = ICON_MAP;

    const title = document.createElement('span');
    title.className = 'h5p-find-the-location-map-title';
    title.textContent = this.params.l10n.mapTitle;
    titleWrap.appendChild(title);
    toolbar.appendChild(titleWrap);

    if (this.hasMedia) {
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
      toolbar.appendChild(actions);
    }

    this.mapPanel.appendChild(toolbar);

    const mapContainer = document.createElement('div');
    mapContainer.className = 'h5p-find-the-location-map';
    mapContainer.setAttribute('role', 'region');
    mapContainer.setAttribute('aria-label', this.params.l10n.mapTitle);
    this.mapPanel.appendChild(mapContainer);

    // Subtle themed status bar inside the map footer
    this.statusBarElement = document.createElement('div');
    this.statusBarElement.className = 'h5p-find-the-location-map-status';
    this.statusBarElement.innerHTML = ICON_PIN;

    this.statusTextElement = document.createElement('span');
    this.statusTextElement.className = 'h5p-find-the-location-map-status-text';
    this.statusTextElement.textContent = this.params.l10n.clickToMark;
    this.statusBarElement.appendChild(this.statusTextElement);
    this.mapPanel.appendChild(this.statusBarElement);

    stage.appendChild(this.mapPanel);

    if (this.hasMedia) {
      this.reopenMapButton = document.createElement('button');
      this.reopenMapButton.type = 'button';
      this.reopenMapButton.className = 'h5p-find-the-location-reopen-btn';
      this.reopenMapButton.innerHTML = ICON_MAP;

      const reopenLabel = document.createElement('span');
      reopenLabel.textContent = this.params.l10n.openMap;
      this.reopenMapButton.appendChild(reopenLabel);
      this.reopenMapButton.hidden = true;
      this.reopenMapButton.addEventListener('click', () => {
        this.setMapCollapsed(false);
      });
      stage.appendChild(this.reopenMapButton);
    }

    content.appendChild(stage);
    this.setContent(content);

    // 3. Official H5P.Question action buttons
    this.addButtons();

    // 4. Initialize Leaflet map component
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

    this.on('enterFullScreen', () => {
      this.handleFullscreenChange(true);
    });

    this.on('exitFullScreen', () => {
      this.handleFullscreenChange(false);
    });

    this.restorePreviousState();
  }

  /**
   * Create the activity-level fullscreen toggle button.
   * @returns {HTMLButtonElement} Fullscreen toggle button.
   */
  createFullscreenButton() {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'h5p-find-the-location-fullscreen-btn';
    button.innerHTML = ICON_FULLSCREEN_ENTER;
    button.title = this.params.a11y.enterFullscreen;
    button.setAttribute('aria-label', this.params.a11y.enterFullscreen);
    button.setAttribute('aria-pressed', 'false');
    button.addEventListener('click', () => {
      this.toggleFullscreen();
    });

    return button;
  }

  /**
   * Enter or exit H5P fullscreen mode.
   */
  toggleFullscreen() {
    if (H5P.isFullscreen && typeof H5P.exitFullScreen === 'function') {
      H5P.exitFullScreen();
      return;
    }

    if (!this.stageElement || typeof H5P.fullScreen !== 'function') {
      return;
    }

    const $stage = H5P.jQuery(this.stageElement);
    let $container = $stage.closest('.h5p-container');
    if (!$container.length) {
      $container = $stage.closest('.h5p-question');
    }

    if ($container.length) {
      H5P.fullScreen($container, this);
    }
  }

  /**
   * Update UI state and redraw map when fullscreen state changes.
   * @param {boolean} active Whether fullscreen mode is active.
   */
  handleFullscreenChange(active) {
    this.isFullscreen = active;

    if (this.fullscreenButton) {
      const label = active ?
        this.params.a11y.exitFullscreen :
        this.params.a11y.enterFullscreen;
      this.fullscreenButton.innerHTML = active ? ICON_FULLSCREEN_EXIT : ICON_FULLSCREEN_ENTER;
      this.fullscreenButton.title = label;
      this.fullscreenButton.setAttribute('aria-label', label);
      this.fullscreenButton.setAttribute('aria-pressed', active ? 'true' : 'false');
    }

    setTimeout(() => {
      if (this.mapComponent) {
        this.mapComponent.invalidateSize();
        if (this.solutionShown) {
          this.mapComponent.fitResultBounds();
        }
      }
      this.trigger('resize');
    }, FULLSCREEN_RESIZE_DELAY_MS);
  }

  /**
   * Register standard H5P.Question buttons with official theme styles and icons.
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
        styleType: 'primary',
        icon: 'check',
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
      {
        styleType: 'secondary',
        icon: 'show-solutions',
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
      {
        styleType: 'secondary',
        icon: 'retry',
      },
    );
  }

  /**
   * Update the map panel footer status bar text and visual state.
   * @param {'idle'|'marked'|'confirmed'} state Visual state.
   * @param {string} text Status message.
   */
  setStatus(state, text) {
    if (!this.statusBarElement || !this.statusTextElement) {
      return;
    }

    this.statusBarElement.classList.toggle('is-marked', state === 'marked');
    this.statusBarElement.classList.toggle('is-confirmed', state === 'confirmed');
    this.statusTextElement.textContent = text;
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
   * Attach media content inside the stage.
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
   * Handle user choosing a coordinate.
   * @param {{ lat: number, lng: number }} coords Chosen coordinates.
   * @param {object} [options] Options.
   * @param {boolean} [options.silent] Skip xAPI interaction event (used when restoring state).
   */
  setUserMarker(coords, options = {}) {
    this.userCoords = coords;
    this.answerGiven = true;
    this.contentWasReset = false;

    this.setStatus('marked', this.params.l10n.userGuessMarker);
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

    this.setStatus('confirmed', this.params.l10n.guessConfirmed);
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
      this.mapComponent.showResult(correctCoords, formattedDistance, this.isPassed());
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

    const passPercentage = Math.max(
      0,
      Math.min(PERCENT_MULTIPLIER, Number(this.params.behaviour.passPercentage) || 0),
    );
    return ((this.getScore() / maxScore) * PERCENT_MULTIPLIER) >= passPercentage;
  }
}
