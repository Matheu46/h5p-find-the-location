import MapComponent from '@components/map.js';
import { calculateScore, formatDistance } from '@services/util.js';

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

    this.mapComponent = null;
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
    const $mapWrapper = $('<div>', {
      'class': 'h5p-find-the-location-map-wrapper'
    });

    if (this.params.question) {
      $introduction.append($('<div>', {
        'class': 'h5p-find-the-location-question',
        html: this.params.question
      }));
    }

    this.attachMedia($content);

    const mapContainer = document.createElement('div');
    mapContainer.className = 'h5p-find-the-location-map';

    $mapWrapper.append(mapContainer);
    $content.append($mapWrapper);

    this.confirmButton = document.createElement('button');
    this.confirmButton.type = 'button';
    this.confirmButton.className = 'h5p-question-check-answer h5p-joubelui-button';
    this.confirmButton.textContent = 'Confirmar';
    this.confirmButton.disabled = true;
    this.confirmButton.addEventListener('click', () => {
      this.checkAnswer();
    });

    $content.append(this.confirmButton);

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

    this.on('resize', () => {
      if (this.mapComponent) {
        this.mapComponent.invalidateSize();
      }
    });
  }

  /**
   * Attach media content.
   * @param {H5P.jQuery} $container
   */
  attachMedia($container) {
    const $ = H5P.jQuery;

    if (!this.params.media || !this.params.media.library) {
      return;
    }

    this.mediaInstance = H5P.newRunnable(this.params.media, this.contentId);
    const $mediaWrapper = $('<div>', {
      'class': 'h5p-find-the-location-media'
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

    this.mapComponent.showResult(correctLatLng);

    const feedbackText = 'Sua marcação ficou a ' + formatDistance(this.distanceKm) + ' do local correto.';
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
