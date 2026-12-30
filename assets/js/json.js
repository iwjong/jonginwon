jQuery(function() {
  var $index = jQuery('.main-images-container');
  var dataSource = window.homeImageData;
  var batchSize = 18;
  var sentinelClass = 'home-feed-sentinel';
  var sentinel = null;
  var feedObserver = null;
  var scrollFallbackHandler = null;
  var scrollTarget = null;
  var isRendering = false;
  var projectQueues = [];
  var round = [];
  var lastQueue = null;

  if (!$index.length || !Array.isArray(dataSource) || !dataSource.length) {
    return;
  }

  initHomeFeed(dataSource);

  function initHomeFeed(projectData) {
    projectQueues = projectData.map(function(projectImages) {
      return shuffleArray(projectImages.slice());
    });

    renderNextBatch();

    if (hasRemainingImages()) {
      setupLoadMoreObserver();
    }
  }

  function setupLoadMoreObserver() {
    scrollTarget = getFeedScrollTarget();
    sentinel = document.createElement('div');
    sentinel.className = sentinelClass;
    sentinel.setAttribute('aria-hidden', 'true');
    $index[0].appendChild(sentinel);

    if ('IntersectionObserver' in window) {
      feedObserver = new IntersectionObserver(function(entries) {
        entries.forEach(function(entry) {
          if (entry.isIntersecting) {
            // A wider grid can leave the next batch within the loading range.
            feedObserver.unobserve(entry.target);
            renderNextBatch();
            if (sentinel) {
              feedObserver.observe(sentinel);
            }
          }
        });
      }, {
        root: scrollTarget === window ? null : scrollTarget,
        rootMargin: '900px 0px'
      });

      feedObserver.observe(sentinel);
      return;
    }

    scrollFallbackHandler = function() {
      if (!sentinel) {
        return;
      }

      if (isSentinelWithinLoadRange()) {
        renderNextBatch();
      }
    };

    if (scrollTarget === window) {
      window.addEventListener('scroll', scrollFallbackHandler, {
        passive: true
      });
    } else {
      scrollTarget.addEventListener('scroll', scrollFallbackHandler, {
        passive: true
      });
    }

    window.addEventListener('resize', scrollFallbackHandler);
    scrollFallbackHandler();
  }

  function teardownLoadMoreObserver() {
    if (feedObserver && sentinel) {
      feedObserver.unobserve(sentinel);
      feedObserver.disconnect();
      feedObserver = null;
    }

    if (scrollFallbackHandler) {
      if (scrollTarget && scrollTarget !== window) {
        scrollTarget.removeEventListener('scroll', scrollFallbackHandler);
      } else {
        window.removeEventListener('scroll', scrollFallbackHandler);
      }

      window.removeEventListener('resize', scrollFallbackHandler);
      scrollFallbackHandler = null;
    }

    if (sentinel && sentinel.parentNode) {
      sentinel.parentNode.removeChild(sentinel);
    }

    sentinel = null;
    scrollTarget = null;
  }

  function renderNextBatch() {
    var nextImages;
    var fragment = document.createDocumentFragment();

    if (isRendering) {
      return;
    }

    nextImages = getNextBatch(batchSize);

    if (!nextImages.length) {
      teardownLoadMoreObserver();
      return;
    }

    isRendering = true;
    nextImages.forEach(function(data, index) {
      fragment.appendChild(buildImage(data, !sentinel && index === 0));
    });

    if (sentinel) {
      $index[0].insertBefore(fragment, sentinel);
    } else {
      $index[0].appendChild(fragment);
    }

    isRendering = false;

    if (!hasRemainingImages()) {
      teardownLoadMoreObserver();
    }
  }

  function getNextBatch(size) {
    var batch = [];
    var queue;

    // Keep each shuffled round intact across lazy-loaded batches.
    while (batch.length < size) {
      if (!round.length) {
        round = shuffleArray(projectQueues.filter(hasImages));
        if (!round.length) {
          break;
        }

        // Avoid consecutive images from one project at a round boundary.
        if (round.length > 1 && round[round.length - 1] === lastQueue) {
          round.unshift(round.pop());
        }
      }

      queue = round.pop();
      batch.push(queue.pop());
      lastQueue = queue;
    }

    return batch;
  }

  function hasImages(queue) {
    return queue.length > 0;
  }

  function hasRemainingImages() {
    return projectQueues.some(hasImages);
  }

  function buildImage(imageData, isFirst) {
    var wrapper = document.createElement('div');
    var link = document.createElement('a');
    var isVideo = /\.mp4$/.test(imageData.image);
    var image = document.createElement(isVideo ? 'video' : 'img');
    // A video's poster sizes and reveals its tile, so the tile holds up when autoplay is refused.
    var still = isVideo ? new Image() : image;
    var projectName = imageData.title || imageData.link.replace(/^projects\/\d+-|\/$/g, '').replace(/-/g, ' ');

    wrapper.className = 'section-images-item-container';
    link.className = 'section-images-item home-feed-asset';
    link.href = imageData.link;
    link.setAttribute('aria-label', projectName);
    image.className = 'artwork';
    still.onload = function() {
      link.classList.toggle('image-aspect-portrait', still.naturalHeight > still.naturalWidth);
      link.classList.add('lazy-asset-loaded');
    };
    still.onerror = function() {
      link.classList.add('lazy-asset-error');
    };

    if (isVideo) {
      image.setAttribute('aria-label', projectName);
      image.setAttribute('playsinline', '');
      image.loop = true;
      image.preload = 'none';
      image.poster = still.src = imageData.image.replace(/mp4$/, 'jpg');
      image.src = imageData.image;
      _playWhenVisible(image);
    } else {
      image.alt = projectName;
      image.loading = isFirst ? 'eager' : 'lazy';
      image.src = imageData.image;
    }
    link.appendChild(image);
    wrapper.appendChild(link);
    return wrapper;
  }

  function shuffleArray(arr) {
    var index;
    var randomIndex;
    var temp;

    for (index = arr.length - 1; index > 0; index -= 1) {
      randomIndex = Math.floor(Math.random() * (index + 1));
      temp = arr[index];
      arr[index] = arr[randomIndex];
      arr[randomIndex] = temp;
    }

    return arr;
  }

  function getFeedScrollTarget() {
    var element = $index[0];
    var styles;

    if (!element || !window.getComputedStyle) {
      return window;
    }

    styles = window.getComputedStyle(element);

    if ((styles.overflowY === 'auto' || styles.overflowY === 'scroll') && element.scrollHeight > element.clientHeight) {
      return element;
    }

    return window;
  }

  function isSentinelWithinLoadRange() {
    var sentinelRect;
    var rootRect;

    if (!sentinel) {
      return false;
    }

    sentinelRect = sentinel.getBoundingClientRect();

    if (scrollTarget && scrollTarget !== window) {
      rootRect = scrollTarget.getBoundingClientRect();
      return sentinelRect.top - rootRect.top < scrollTarget.clientHeight + 900;
    }

    return sentinelRect.top - window.innerHeight < 900;
  }

});
