import MapComponent from '@components/map.js';
import { calculateScore, formatDistance } from '@services/util.js';

const ICON_EXPAND = '<svg viewBox="0 0 20 20" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="13 3 17 3 17 7"/><polyline points="7 17 3 17 3 13"/><line x1="17" y1="3" x2="11" y2="9"/><line x1="3" y1="17" x2="9" y2="11"/></svg>';
const ICON_SHRINK = '<svg viewBox="0 0 20 20" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="11 9 11 5 15 5"/><polyline points="9 11 9 15 5 15"/><line x1="17" y1="3" x2="11" y2="9"/><line x1="3" y1="17" x2="9" y2="11"/></svg>';
const ICON_MINIMIZE = '<svg viewBox="0 0 20 20" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><line x1="4" y1="10" x2="16" y2="10"/></svg>';
const ICON_MAP = '<svg viewBox="0 0 20 20" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="2 5 7 3 13 5 18 3 18 15 13 17 7 15 2 17 2 5"/><line x1="7" y1="3" x2="7" y2="15"/><line x1="13" y1="5" x2="13" y2="17"/></svg>';

export default class FindTheLocation extends H5P.Question {
  /**
   * @class
   * @param {object} params Parameters passed by the editor.
   * @param {number} contentId Content's id.
   * @param {object} [extras] Saved state, metadata, etc.
   */
  constructor(params, contentId, extras = {}) {
    super('find-the-location');

    this.params = H5P.jQuery.extend(true, {
      question: '',
      media: null,
      correctLocation: {
        latitude: 0,
        longitude: 0
      },
      toleranceRadius: 10,
      maxPenaltyDistance: 2000,
      maxScore: 10
    }, params);

    this.contentId = contentId;
    this.extras = extras;
    this.answerGiven = false;
    this.answered = false;
    this.score = 0;
    this.userLatLng = null;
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
   * Register DOM elements with H5P.Question.
   */
  registerDomElements() {
    const $ = H5P.jQuery;

    const $introduction = $('<div>', {
      'class': 'h5p-find-the-location-introduction'
    });
    const $content = $('<div>', {
      'class': 'h5p-find-the-location-content'
    });

    if (this.params.question) {
      $introduction.append($('<div>', {
        'class': 'h5p-find-the-location-question',
        html: this.params.question
      }));
    }

    const stage = document.createElement('div');
    stage.className = 'h5p-find-the-location-stage' + (this.hasMedia ? ' has-media' : ' is-map-only');

    if (this.hasMedia) {
      this.attachMedia($(stage));
    }

    // Floating / expandable map panel
    this.mapPanel = document.createElement('div');
    this.mapPanel.className = 'h5p-find-the-location-map-panel';

    if (this.hasMedia) {
      const toolbar = document.createElement('div');
      toolbar.className = 'h5p-find-the-location-map-toolbar';

      const title = document.createElement('span');
      title.className = 'h5p-find-the-location-map-title';
      title.textContent = 'Mapa';

      const actions = document.createElement('div');
      actions.className = 'h5p-find-the-location-map-actions';

      this.expandButton = document.createElement('button');
      this.expandButton.type = 'button';
      this.expandButton.className = 'h5p-find-the-location-icon-btn';
      this.expandButton.innerHTML = ICON_EXPAND;
      this.expandButton.title = 'Expandir mapa';
      this.expandButton.setAttribute('aria-label', 'Expandir mapa');
      this.expandButton.addEventListener('click', () => {
        this.setMapExpanded(!this.isMapExpanded);
      });

      const collapseButton = document.createElement('button');
      collapseButton.type = 'button';
      collapseButton.className = 'h5p-find-the-location-icon-btn';
      collapseButton.innerHTML = ICON_MINIMIZE;
      collapseButton.title = 'Ocultar mapa';
      collapseButton.setAttribute('aria-label', 'Ocultar mapa');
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
    this.confirmButton.textContent = 'Clique no mapa para marcar';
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
      this.reopenMapButton.innerHTML = `${ICON_MAP}<span>Abrir mapa</span>`;
      this.reopenMapButton.hidden = true;
      this.reopenMapButton.addEventListener('click', () => {
        this.setMapCollapsed(false);
      });
      stage.appendChild(this.reopenMapButton);
    }

    $content.append(stage);

    this.setIntroduction($introduction);
    this.setContent($content);

    // Initialize Map Component
    this.mapComponent = new MapComponent(mapContainer, {
      onClick: (latlng) => {
        if (this.answered) {
          return;
        }
        this.setUserMarker(latlng);
      }
    });

    this.mapPanel.addEventListener('transitionend', (event) => {
      if (event.target === this.mapPanel && this.mapComponent) {
        this.mapComponent.invalidateSize();
        if (this.answered) {
          this.mapComponent.fitResultBounds();
        }
      }
    });

    this.on('resize', () => {
      if (this.mapComponent) {
        this.mapComponent.invalidateSize();
      }
    });
  }

  /**
   * Toggle expanded state of the floating map panel.
   * @param {boolean} expanded
   */
  setMapExpanded(expanded) {
    if (!this.hasMedia || !this.mapPanel) {
      return;
    }

    this.isMapExpanded = expanded;
    this.mapPanel.classList.toggle('is-expanded', expanded);

    if (this.expandButton) {
      this.expandButton.innerHTML = expanded ? ICON_SHRINK : ICON_EXPAND;
      const label = expanded ? 'Reduzir mapa' : 'Expandir mapa';
      this.expandButton.title = label;
      this.expandButton.setAttribute('aria-label', label);
    }

    setTimeout(() => {
      if (this.mapComponent) {
        this.mapComponent.invalidateSize();
        if (this.answered) {
          this.mapComponent.fitResultBounds();
        }
      }
    }, 280);
  }

  /**
   * Toggle collapsed (hidden) state of the floating map panel.
   * @param {boolean} collapsed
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
      }, 60);
    }
  }

  /**
   * Attach media content.
   * @param {H5P.jQuery} $container
   */
  attachMedia($container) {
    const $ = H5P.jQuery;

    if (!this.hasMedia) {
      return;
    }

    this.mediaInstance = H5P.newRunnable(this.params.media, this.contentId);
    const $mediaWrapper = $('<div>', {
      'class': 'h5p-find-the-location-media-stage'
    });

    $container.append($mediaWrapper);
    this.mediaInstance.attach($mediaWrapper);
  }

  /**
   * Handle user choosing a coordinate.
   * @param {L.LatLng} latlng
   */
  setUserMarker(latlng) {
    this.userLatLng = latlng;
    this.answerGiven = true;
    this.confirmButton.disabled = false;
    this.confirmButton.textContent = 'Confirmar palpite';

    this.mapComponent.setUserMarker(latlng);
  }

  /**
   * Check user answer and show result/score.
   */
  checkAnswer() {
    /* global L */
    if (this.answered || !this.userLatLng) {
      return;
    }

    const correctLatLng = L.latLng(
      this.params.correctLocation.latitude,
      this.params.correctLocation.longitude
    );

    this.distanceKm = this.mapComponent.calculateDistanceKm(this.userLatLng, correctLatLng);
    this.score = calculateScore(
      this.distanceKm,
      this.getMaxScore(),
      this.params.toleranceRadius,
      this.params.maxPenaltyDistance
    );
    this.answered = true;
    this.confirmButton.disabled = true;
    this.confirmButton.textContent = 'Palpite confirmado';

    if (this.hasMedia) {
      this.setMapCollapsed(false);
      this.setMapExpanded(true);
    }

    const formattedDistance = formatDistance(this.distanceKm);
    this.mapComponent.showResult(correctLatLng, formattedDistance);

    const feedbackText = 'Sua marcação ficou a ' + formattedDistance + ' do local correto.';
    this.setFeedback(feedbackText, this.score, this.getMaxScore());

    if (typeof this.triggerXAPIAnswered === 'function') {
      this.triggerXAPIAnswered();
    }
  }

  /**
   * Reset the task to its initial state.
   */
  resetTask() {
    this.answered = false;
    this.answerGiven = false;
    this.score = 0;
    this.userLatLng = null;
    this.distanceKm = null;

    this.confirmButton.disabled = true;
    this.confirmButton.textContent = 'Clique no mapa para marcar';

    if (this.hasMedia) {
      this.setMapExpanded(false);
      this.setMapCollapsed(false);
    }

    if (this.mapComponent) {
      this.mapComponent.reset();
    }

    this.removeFeedback();
  }

  /**
   * Checks if an answer has been given.
   * @returns {boolean}
   */
  getAnswerGiven() {
    return this.answerGiven;
  }

  /**
   * Get current score.
   * @returns {number}
   */
  getScore() {
    return this.score;
  }

  /**
   * Get maximum score.
   * @returns {number}
   */
  getMaxScore() {
    return Number(this.params.maxScore) || 0;
  }

  /**
   * Check if task is passed.
   * @returns {boolean}
   */
  isPassed() {
    return this.getScore() >= this.getMaxScore();
  }

  /**
   * Get task title.
   * @returns {string}
   */
  getTitle() {
    return H5P.createTitle((this.extras && this.extras.metadata && this.extras.metadata.title) || 'Find The Location');
  }
}
