(function (H5P, $) {
  'use strict';

  function FindTheLocation(params, contentId, extras) {
    H5P.Question.call(this, 'find-the-location');

    this.params = $.extend(true, {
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
    this.extras = extras || {};
    this.answerGiven = false;
    this.answered = false;
    this.score = 0;
    this.userMarker = null;
    this.correctMarker = null;
    this.resultLine = null;
    this.userLatLng = null;
    this.distanceKm = null;
    this.map = null;
    this.mapContainer = null;
    this.confirmButton = null;
    this.mediaInstance = null;
  }

  FindTheLocation.prototype = Object.create(H5P.Question.prototype);
  FindTheLocation.prototype.constructor = FindTheLocation;

  FindTheLocation.prototype.registerDomElements = function () {
    var self = this;
    var $introduction = $('<div>', {
      'class': 'h5p-find-the-location-introduction'
    });
    var $content = $('<div>', {
      'class': 'h5p-find-the-location-content'
    });
    var $mapWrapper = $('<div>', {
      'class': 'h5p-find-the-location-map-wrapper'
    });

    if (self.params.question) {
      $introduction.append($('<div>', {
        'class': 'h5p-find-the-location-question',
        html: self.params.question
      }));
    }

    self.attachMedia($content);

    self.mapContainer = document.createElement('div');
    self.mapContainer.className = 'h5p-find-the-location-map';
    self.mapContainer.style.height = '420px';
    self.mapContainer.style.width = '100%';
    self.mapContainer.style.border = '1px solid #d1d5db';
    self.mapContainer.style.borderRadius = '8px';
    self.mapContainer.style.overflow = 'hidden';
    self.mapContainer.style.marginTop = '16px';

    $mapWrapper.append(self.mapContainer);
    $content.append($mapWrapper);

    self.confirmButton = document.createElement('button');
    self.confirmButton.type = 'button';
    self.confirmButton.className = 'h5p-question-check-answer h5p-joubelui-button';
    self.confirmButton.textContent = 'Confirmar';
    self.confirmButton.disabled = true;
    self.confirmButton.style.marginTop = '16px';
    self.confirmButton.addEventListener('click', function () {
      self.checkAnswer();
    });

    $content.append(self.confirmButton);

    this.setIntroduction($introduction);
    this.setContent($content);

    this.initializeMap();

    this.on('resize', function () {
      if (self.map) {
        self.map.invalidateSize();
      }
    });
  };

  FindTheLocation.prototype.attachMedia = function ($container) {
    if (!this.params.media || !this.params.media.library) {
      return;
    }

    this.mediaInstance = H5P.newRunnable(this.params.media, this.contentId);
    var $mediaWrapper = $('<div>', {
      'class': 'h5p-find-the-location-media'
    });

    $container.append($mediaWrapper);
    this.mediaInstance.attach($mediaWrapper);
  };

  FindTheLocation.prototype.initializeMap = function () {
    var self = this;

    this.map = L.map(this.mapContainer, {
      worldCopyJump: true
    }).setView([20, 0], 2);

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 18
    }).addTo(this.map);

    this.map.on('click', function (event) {
      if (self.answered) {
        return;
      }

      self.setUserMarker(event.latlng);
    });

    setTimeout(function () {
      if (self.map) {
        self.map.invalidateSize();
      }
    }, 0);
  };

  FindTheLocation.prototype.setUserMarker = function (latlng) {
    this.userLatLng = latlng;
    this.answerGiven = true;
    this.confirmButton.disabled = false;

    if (!this.userMarker) {
      this.userMarker = L.marker(latlng).addTo(this.map);
      return;
    }

    this.userMarker.setLatLng(latlng);
  };

  FindTheLocation.prototype.checkAnswer = function () {
    var correctLatLng;
    var feedbackText;

    if (this.answered || !this.userLatLng) {
      return;
    }

    correctLatLng = L.latLng(
      this.params.correctLocation.latitude,
      this.params.correctLocation.longitude
    );

    this.distanceKm = this.map.distance(this.userLatLng, correctLatLng) / 1000;
    this.score = this.calculateScore(this.distanceKm);
    this.answered = true;
    this.confirmButton.disabled = true;

    this.showResultOnMap(correctLatLng);

    feedbackText = 'Sua marcação ficou a ' + this.formatDistance(this.distanceKm) + ' do local correto.';
    this.setFeedback(feedbackText, this.score, this.getMaxScore());

    if (typeof this.triggerXAPIAnswered === 'function') {
      this.triggerXAPIAnswered();
    }
  };

  FindTheLocation.prototype.showResultOnMap = function (correctLatLng) {
    if (!this.correctMarker) {
      this.correctMarker = L.marker(correctLatLng).addTo(this.map);
    } else {
      this.correctMarker.setLatLng(correctLatLng);
    }

    if (!this.resultLine) {
      this.resultLine = L.polyline([this.userLatLng, correctLatLng], {
        color: '#dc2626',
        weight: 3,
        opacity: 0.85
      }).addTo(this.map);
    } else {
      this.resultLine.setLatLngs([this.userLatLng, correctLatLng]);
    }

    this.map.fitBounds(L.featureGroup([
      this.userMarker,
      this.correctMarker,
      this.resultLine
    ]).getBounds(), {
      padding: [40, 40]
    });
  };

  FindTheLocation.prototype.calculateScore = function (distanceKm) {
    var tolerance = Math.max(0, Number(this.params.toleranceRadius) || 0);
    var maxPenalty = Math.max(0, Number(this.params.maxPenaltyDistance) || 0);
    var maxScore = this.getMaxScore();
    var normalizedDistance;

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
  };

  FindTheLocation.prototype.resetTask = function () {
    this.answered = false;
    this.answerGiven = false;
    this.score = 0;
    this.userLatLng = null;
    this.distanceKm = null;
    
    // Habilita o botão novamente
    this.confirmButton.disabled = true;

    // Remove os marcadores e a linha do mapa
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

    // Reseta a visualização do mapa para o estado inicial
    this.map.setView([20, 0], 2);

    // Remove o feedback de nota da interface do H5P.Question
    this.removeFeedback();
  };

  FindTheLocation.prototype.formatDistance = function (distanceKm) {
    return (Math.round(distanceKm * 100) / 100).toFixed(2) + ' km';
  };

  FindTheLocation.prototype.getAnswerGiven = function () {
    return this.answerGiven;
  };

  FindTheLocation.prototype.getScore = function () {
    return this.score;
  };

  FindTheLocation.prototype.getMaxScore = function () {
    return Number(this.params.maxScore) || 0;
  };

  FindTheLocation.prototype.isPassed = function () {
    return this.getScore() >= this.getMaxScore();
  };

  FindTheLocation.prototype.getTitle = function () {
    return H5P.createTitle((this.extras && this.extras.metadata && this.extras.metadata.title) || 'Find The Location');
  };

  H5P.FindTheLocation = FindTheLocation;
})(H5P, H5P.jQuery);
