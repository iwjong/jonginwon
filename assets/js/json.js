jQuery(function() {
  var $index = jQuery('.main-images-container');
  var dataSource = window.homeImageData;
  var batchSize = 18;
  var homeImageClass = 'home-feed-asset';
  var sentinelClass = 'home-feed-sentinel';
  var lazyLoader = null;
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

    lazyLoader = createLazyLoader();
    renderNextBatch();

    if (hasRemainingImages()) {
      setupLoadMoreObserver();
    }
  }

  function createLazyLoader() {
    if (typeof window.LazyLoad === 'function') {
      return new window.LazyLoad({
        elements_selector: '.' + homeImageClass + '[data-bg]',
        threshold: 700,
        data_bg: 'bg',
        class_loading: 'lazy-asset-loading',
        class_loaded: 'lazy-asset-loaded',
        class_error: 'lazy-asset-error'
      });
    }

    return {
      update: function(elements) {
        normalizeElements(elements).forEach(function(element) {
          var imageUrl = element.getAttribute('data-bg');
          var preloader;

          if (!imageUrl) {
            return;
          }

          preloader = new Image();
          preloader.onload = function() {
            element.classList.add('image-aspect-item');
            element.classList.toggle('image-aspect-portrait', preloader.naturalHeight > preloader.naturalWidth);
            element.classList.toggle('image-aspect-landscape', preloader.naturalHeight <= preloader.naturalWidth);
            element.dataset.aspectReady = 'true';
            element.dataset.aspectSource = imageUrl;
            element.style.backgroundImage = 'url("' + imageUrl + '")';
            element.classList.add('lazy-asset-loaded');
          };
          preloader.onerror = function() {
            element.classList.add('lazy-asset-error');
          };
          preloader.src = imageUrl;
        });
      }
    };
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
    var wrapper = document.createElement('div');
    var fragment = document.createDocumentFragment();
    var newElements;

    if (isRendering) {
      return;
    }

    nextImages = getNextBatch(batchSize);

    if (!nextImages.length) {
      teardownLoadMoreObserver();
      return;
    }

    isRendering = true;
    wrapper.innerHTML = buildBatchMarkup(nextImages);
    newElements = normalizeElements(wrapper.querySelectorAll('.' + homeImageClass));

    while (wrapper.firstChild) {
      fragment.appendChild(wrapper.firstChild);
    }

    if (sentinel) {
      $index[0].insertBefore(fragment, sentinel);
    } else {
      $index[0].appendChild(fragment);
    }

    if (lazyLoader) {
      lazyLoader.update(newElements);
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

  function buildBatchMarkup(images) {
    var markup = '';
    var index;

    for (index = 0; index < images.length; index += 1) {
      markup += buildImageMarkup(images[index]);
    }

    return markup;
  }

  function buildImageMarkup(imageData) {
    var anchorClass = 'section-images-item ' + homeImageClass;
    var projectName = imageData.title || imageData.link.replace(/^projects\/\d+-|\/$/g, '').replace(/-/g, ' ');

    return [
      "<div class='section-images-item-container'>",
      "<a class='" + anchorClass + "' href='" + escapeAttribute(imageData.link) + "' aria-label='" + escapeAttribute(projectName) + "' data-bg='" + escapeAttribute(imageData.image) + "'><span class='visually-hidden'>" + escapeAttribute(projectName) + "</span></a>",
      '</div>'
    ].join('');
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

  function normalizeElements(elements) {
    if (!elements) {
      return [];
    }

    if (elements.nodeType === 1) {
      return [elements];
    }

    return Array.prototype.slice.call(elements);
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

  function escapeAttribute(value) {
    return String(value || '')
      .replace(/&/g, '&amp;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');
  }
});
