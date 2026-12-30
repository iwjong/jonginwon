jQuery(document).ready(function(){
  var $slidesContainer = jQuery('.slides-project-container');
  var $slideGrouping = $slidesContainer.find('.slides-project-grouping').first();
  var $originalLink = $slidesContainer.find('[data-gallery-original]');
  var $slidePrev = jQuery();
  var $slideMain = jQuery();
  var $slideNext = jQuery();
  var $mainProjectContainer = jQuery('.main-project-container');
  var galleryItems = [];
  var currentSlideIndex = 0;
  var aboutBackLinkStorageKey = 'inwon:last-project-page';
  var footerYearStart = 1996;

  function isAboutPage() {
    return jQuery('body').hasClass('body-about');
  }

  function normalizePageLabel(text) {
    return jQuery.trim(String(text || '').replace(/\s+/g, ' '));
  }

  function getCurrentProjectPageData() {
    var $projectTitleLabel = jQuery('.main-project-text-title-item-label').first();

    if (isAboutPage() || !$projectTitleLabel.length) {
      return null;
    }

    return {
      type: 'project',
      label: normalizePageLabel($projectTitleLabel.text()),
      url: window.location.href
    };
  }

  function rememberLastProjectPage() {
    var pageData = getCurrentProjectPageData();

    try {
      if (pageData) {
        sessionStorage.setItem(aboutBackLinkStorageKey, JSON.stringify(pageData));
      }
    } catch (error) {}
  }

  function initAboutBackLink() {
    var $backLink = jQuery('[data-about-back-link]');
    var $backLabel = jQuery('[data-about-back-label]');
    var pageData = null;
    var fallbackUrl;
    var fallbackLabel;

    if (!isAboutPage() || !$backLink.length || !$backLabel.length) {
      return;
    }

    fallbackUrl = $backLink.attr('data-about-back-default-href') || '../projects/23-telfair-childrens-art-museum/';
    fallbackLabel = $backLink.attr('data-about-back-default-label') || 'Telfair Children\'s Art Museum';

    try {
      pageData = JSON.parse(sessionStorage.getItem(aboutBackLinkStorageKey) || 'null');
    } catch (error) {}

    if (!pageData || pageData.type !== 'project' || !pageData.url || !pageData.label) {
      pageData = {
        type: 'project',
        url: fallbackUrl,
        label: fallbackLabel
      };
    }

    $backLink.attr('href', pageData.url);
    $backLink.attr('aria-label', 'Return to ' + pageData.label);
    $backLabel.text(pageData.label);
  }

  function getProjectImages() {
    return jQuery('.main-project-img-item');
  }

  function getNavHeight() {
    var $nav = jQuery('.nav-container-images').first();

    if ($nav.length) {
      return $nav.outerHeight();
    }

    return 0;
  }

  function getPrimaryScrollTarget() {
    var $homeFeed = jQuery('body.body-images .main-images-container').first();
    var feedElement;
    var feedStyles;

    if ($homeFeed.length) {
      feedElement = $homeFeed[0];
      feedStyles = window.getComputedStyle ? window.getComputedStyle(feedElement) : null;

      if (feedStyles && (feedStyles.overflowY === 'auto' || feedStyles.overflowY === 'scroll') && feedElement.scrollHeight > feedElement.clientHeight) {
        return feedElement;
      }
    }

    return window;
  }

  function isGalleryOpen() {
    return $slidesContainer.length && $slidesContainer.css('display') == 'block';
  }

  function buildGalleryItems() {
    galleryItems = [];

    getProjectImages().each(function() {
      var image = this.querySelector('.artwork');

      if (image) {
        galleryItems.push({
          element: this,
          image: image
        });
      }
    });
  }

  function getGalleryIndex(clickedElement) {
    for (var i = 0; i < galleryItems.length; i += 1) {
      if (galleryItems[i].element === clickedElement) {
        return i;
      }
    }

    return -1;
  }

  function ensureGalleryLayout() {
    var $existingSlide;

    if (!$slideGrouping.length) {
      return;
    }

    $slidesContainer.addClass('slides-project-container-vertical')
      .attr({ role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Project gallery' });

    $existingSlide = $slideGrouping.find('.slides-project-img-item').first();

    if (!$existingSlide.length) {
      $existingSlide = jQuery('<div class="slides-project-img-item"></div>');
      $slideGrouping.prepend($existingSlide);
    }

    $existingSlide
      .attr({ 'data-gallery-role': 'main', role: 'button', tabindex: '0' })
      .addClass('slides-project-img-item-main')
      .removeClass('slides-project-img-item-prev slides-project-img-item-next');

    if (!$slideGrouping.find('[data-gallery-role="prev"]').length) {
      $existingSlide.before('<button type="button" class="slides-project-img-item slides-project-img-item-prev" data-gallery-role="prev"></button>');
    }

    if (!$slideGrouping.find('[data-gallery-role="next"]').length) {
      $existingSlide.after('<button type="button" class="slides-project-img-item slides-project-img-item-next" data-gallery-role="next"></button>');
    }

    $slidePrev = $slideGrouping.find('[data-gallery-role="prev"]').first();
    $slideMain = $slideGrouping.find('[data-gallery-role="main"]').first();
    $slideNext = $slideGrouping.find('[data-gallery-role="next"]').first();

    $slidePrev.add($slideMain).add($slideNext).append('<img class="artwork" alt="" draggable="false">');
    $slidesContainer.find('.slides-project-counter').remove();
  }

  function setSlide($slide, index, action) {
    var item = galleryItems[index];
    var isVideo = item.image.tagName === 'VIDEO';
    var $artwork = $slide.children('.artwork');

    // Animations are videos, so the slide element has to match its item.
    if ($artwork.is('video') !== isVideo) {
      $artwork = jQuery(isVideo ? '<video class="artwork" autoplay loop muted playsinline></video>' : '<img class="artwork" alt="" draggable="false">').replaceAll($artwork);
    }

    // Only load the current image and its neighbors, even on long project pages.
    $slide
      .toggleClass('image-aspect-portrait', item.element.classList.contains('image-aspect-portrait'))
      .attr('data-index', index)
      .attr('aria-label', action + ', image ' + (index + 1) + ' of ' + galleryItems.length + ': ' + getArtworkLabel(item.image));
    $artwork.attr({ src: item.image.src, poster: item.image.poster || null });
  }

  function getArtworkLabel(artwork) {
    return artwork.alt || artwork.getAttribute('aria-label') || '';
  }

  function renderSlide(index) {
    var itemCount = galleryItems.length;
    var previousIndex;
    var nextIndex;

    if (!$slideMain.length || !itemCount) {
      return;
    }

    currentSlideIndex = (index + itemCount) % itemCount;
    previousIndex = (currentSlideIndex - 1 + itemCount) % itemCount;
    nextIndex = (currentSlideIndex + 1) % itemCount;

    setSlide($slideMain, currentSlideIndex, 'Close gallery');
    setSlide($slidePrev, previousIndex, 'Previous');
    setSlide($slideNext, nextIndex, 'Next');

    if ($originalLink.length) {
      $originalLink.attr('href', galleryItems[currentSlideIndex].image.src);
    }
  }

  function openGallery(clickedElement) {
    if (_checkSize() != "desktop" || !$slidesContainer.length) {
      return;
    }

    buildGalleryItems();

    currentSlideIndex = getGalleryIndex(clickedElement);

    if (currentSlideIndex < 0) {
      return;
    }

    renderSlide(currentSlideIndex);
    $slidesContainer.css('display', 'block');
    jQuery('body').addClass('is-gallery-open');
    window.scrollTo(0, 48);
    $mainProjectContainer.addClass('main-project-container-hidden');
    $mainProjectContainer.add('.nav-container-images').attr('inert', '');
    $slideMain[0].focus({ preventScroll: true });
  }

  function closeGallery() {
    var $exitImage;

    if (!isGalleryOpen()) {
      return;
    }

    $exitImage = galleryItems[currentSlideIndex] ? jQuery(galleryItems[currentSlideIndex].element) : jQuery();

    jQuery('body').removeClass('is-gallery-open');
    $mainProjectContainer.removeClass('main-project-container-hidden');
    $mainProjectContainer.add('.nav-container-images').removeAttr('inert');
    $slidesContainer.css('display', 'none');
    $slidesContainer.find('video').each(function() {
      this.pause();
    });

    if ($exitImage.length) {
      $exitImage[0].focus({ preventScroll: true });
      window.scrollTo(0, Math.max(0, parseInt($exitImage.offset().top, 10) - getNavHeight()));
    }
  }

  function showNextSlide() {
    if (!isGalleryOpen() || galleryItems.length < 2) {
      return;
    }

    renderSlide((currentSlideIndex + 1) % galleryItems.length);
  }

  function showPreviousSlide() {
    if (!isGalleryOpen() || galleryItems.length < 2) {
      return;
    }

    renderSlide((currentSlideIndex - 1 + galleryItems.length) % galleryItems.length);
  }

  function scrollToTop() {
    var scrollTarget = getPrimaryScrollTarget();

    if (scrollTarget !== window) {
      if (typeof scrollTarget.scrollTo === 'function' && 'scrollBehavior' in document.documentElement.style) {
        scrollTarget.scrollTo({
          top: 0,
          behavior: 'smooth'
        });
      } else {
        scrollTarget.scrollTop = 0;
      }

      return;
    }

    if ('scrollBehavior' in document.documentElement.style) {
      window.scrollTo({
        top: 0,
        behavior: 'smooth'
      });
    } else {
      window.scrollTo(0, 0);
    }
  }

  function initFooterMeta() {
    var footerYearText = footerYearStart + ' - ' + new Date().getFullYear();

    jQuery('.body-images .footer-project-comment-container').html(
      '<button type="button" class="footer-scroll-top" aria-label="' + footerYearText + ' — Back to top">' +
        '<em>' + footerYearText + '</em></button>'
    );
  }

  getProjectImages().attr({
    role: 'button',
    tabindex: '0',
    'aria-haspopup': 'dialog',
    'aria-label': function() {
      return 'Open gallery: ' + getArtworkLabel(this.querySelector('.artwork'));
    }
  }).on('click', function() {
    openGallery(this);
  });

  jQuery(document).on('keydown', '.main-project-img-item, .slides-project-img-item-main', function(e) {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      if (!e.repeat) this.click();
    }
  });

  $slidesContainer.on('click', '.slides-project-img-item', function(e) {
    var role = this.getAttribute('data-gallery-role');

    e.preventDefault();
    e.stopPropagation();

    if (!isGalleryOpen()) {
      return;
    }

    if (role === 'prev') {
      showPreviousSlide();
      return;
    }

    if (role === 'next') {
      showNextSlide();
      return;
    }

    closeGallery();
  });

  $slidesContainer.on('click', function(e) {
    if (!isGalleryOpen()) {
      return;
    }

    if (jQuery(e.target).closest('.slides-project-img-item, [data-gallery-original]').length) {
      return;
    }

    closeGallery();
  });

  $slidesContainer.on('wheel', function(e) {
    var originalEvent;

    if (!isGalleryOpen()) {
      return;
    }

    originalEvent = e.originalEvent || {};

    if (!originalEvent.deltaY) {
      return;
    }

    e.preventDefault();

    if (originalEvent.deltaY > 0) {
      showNextSlide();
    } else {
      showPreviousSlide();
    }
  });

  jQuery('.slides-project-group-icons-close').on('click keyup', function(e) {
    if (e.type == 'click' || e.key == 'Enter' || e.key == ' ' || e.keyCode == 13 || e.keyCode == 32) {
      closeGallery();
    }
  });

  jQuery(".main-project-text-title").click(function(){
    window.scrollTo(0 , 0);
  });

  jQuery(document).keyup(function(e) {
    if (e.keyCode == 27 || e.key == 'Escape') {
      closeGallery();
      return;
    }

    if (!isGalleryOpen()) {
      return;
    }

    if (e.keyCode == 40 || e.key == 'ArrowDown' || e.keyCode == 39 || e.key == 'ArrowRight') {
      showNextSlide();
      return;
    }

    if (e.keyCode == 38 || e.key == 'ArrowUp' || e.keyCode == 37 || e.key == 'ArrowLeft') {
      showPreviousSlide();
    }
  });

  jQuery(document).on('click', '.footer-scroll-top', function(e) {
    e.preventDefault();
    var homeLink = document.querySelector('.body-images .nav-menu-brand-wrapper');
    if (homeLink) {
      homeLink.focus({ preventScroll: true });
    }
    scrollToTop();
  });

  initAboutBackLink();
  ensureGalleryLayout();
  rememberLastProjectPage();
  jQuery(window).on('pageshow', function() {
    rememberLastProjectPage();
  });
  initFooterMeta();
  jQuery('.main-project-img-item video').each(function() {
    _playWhenVisible(this);
  });
});

// Animations are videos: load and play them only while they are on screen.
var _videoObserver = 'IntersectionObserver' in window ? new IntersectionObserver(function(entries) {
  entries.forEach(function(entry) {
    if (entry.isIntersecting) {
      _playVideo(entry.target);
    } else {
      entry.target.pause();
    }
  });
}, { rootMargin: '200px 0px' }) : null;

function _playVideo(video) {
  var playing = video.play();

  if (playing) {
    playing.catch(function(error) {
      // Autoplay can be refused (iOS Low Power Mode). The poster stays; outside links, offer controls.
      if (error.name === 'NotAllowedError' && !video.closest('a')) {
        video.controls = true;
      }
    });
  }
}

function _playWhenVisible(video) {
  video.muted = true;

  if (_videoObserver) {
    _videoObserver.observe(video);
  } else {
    _playVideo(video);
  }
}

function _checkSize(){
  var mobileTest = jQuery(".mobile-test").css("text-align")
  switch (mobileTest){
    case "left":
      return "mobile"
      break
    case "center":
      return "tablet"
      break
    case "right":
      return "desktop"
      break
  }
}
function _mobileIconToggle (_className){
  if(_className.css('display') == 'table-cell'){
    _className.css('display', 'none')
  }else{
    _className.css('display', 'table-cell')
  }
}
document.addEventListener('gesturestart', function (e) {
    e.preventDefault();
});
