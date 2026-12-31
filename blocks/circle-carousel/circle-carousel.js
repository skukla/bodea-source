import { createOptimizedPicture } from '../../scripts/aem.js';

function parseBlockConfig(block) {
  const alignment = block.dataset.alignment || 'center';
  const autoplay = block.dataset.autoplay !== 'false';
  const itemsPerView = {
    mobile: parseInt(block.dataset.itemsMobile || '2', 10),
    tablet: parseInt(block.dataset.itemsTablet || '4', 10),
    desktop: parseInt(block.dataset.itemsDesktop || '6', 10),
  };

  const validAlignments = ['left', 'center', 'right'];

  return {
    alignment: validAlignments.includes(alignment) ? alignment : 'center',
    autoplay,
    itemsPerView,
  };
}

export function itemsForWidth(itemsPerView, viewportWidth) {
  if (viewportWidth < 768) return itemsPerView.mobile;
  if (viewportWidth < 1024) return itemsPerView.tablet;
  return itemsPerView.desktop;
}

export function lastSlide(totalItems, visible) {
  return Math.max(0, totalItems - visible);
}

function currentItemsPerView(block) {
  return itemsForWidth(parseBlockConfig(block).itemsPerView, window.innerWidth);
}

function updateNavigation(block, maxSlides) {
  const nav = block.querySelector('.circle-carousel-navigation');
  if (!nav) return;
  nav.hidden = maxSlides === 0;
  block.querySelectorAll('.circle-carousel-indicator').forEach((indicator, idx) => {
    indicator.hidden = idx > maxSlides;
  });
}

function updateCarousel(block, slideIndex) {
  const track = block.querySelector('.circle-carousel-track');
  const indicators = block.querySelectorAll('.circle-carousel-indicator');
  const items = block.querySelectorAll('.circle-carousel-item');

  if (!track || items.length === 0) return;

  const itemWidth = items[0].offsetWidth;
  const gap = parseFloat(getComputedStyle(track).columnGap) || 0;
  const offset = slideIndex * (itemWidth + gap);

  track.style.transform = `translateX(-${offset}px)`;
  block.dataset.currentSlide = slideIndex;

  indicators.forEach((indicator, idx) => {
    if (idx === slideIndex) {
      indicator.classList.add('active');
      indicator.querySelector('button').setAttribute('disabled', 'true');
    } else {
      indicator.classList.remove('active');
      indicator.querySelector('button').removeAttribute('disabled');
    }
  });
}

function showSlide(block, slideIndex) {
  const items = block.querySelectorAll('.circle-carousel-item');
  const maxSlides = lastSlide(items.length, currentItemsPerView(block));

  const realIndex = Math.min(Math.max(slideIndex, 0), maxSlides);

  updateNavigation(block, maxSlides);
  updateCarousel(block, realIndex);
}

function createNavigation(block, totalItems) {
  const nav = document.createElement('div');
  nav.classList.add('circle-carousel-navigation');

  const prevBtn = document.createElement('button');
  prevBtn.classList.add('circle-carousel-nav-btn', 'circle-carousel-prev');
  prevBtn.setAttribute('aria-label', 'Previous items');
  prevBtn.innerHTML = `
    <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
      <polyline points="15 18 9 12 15 6"></polyline>
    </svg>
  `;
  prevBtn.addEventListener('click', () => {
    const currentSlide = parseInt(block.dataset.currentSlide || '0', 10);
    showSlide(block, currentSlide - 1);
  });

  const indicatorsContainer = document.createElement('div');
  indicatorsContainer.classList.add('circle-carousel-indicators');

  const { itemsPerView } = parseBlockConfig(block);
  const fewestVisible = Math.min(itemsPerView.mobile, itemsPerView.tablet, itemsPerView.desktop);
  const totalSlides = lastSlide(totalItems, fewestVisible) + 1;

  for (let i = 0; i < totalSlides; i += 1) {
    const indicator = document.createElement('div');
    indicator.classList.add('circle-carousel-indicator');

    const btn = document.createElement('button');
    btn.setAttribute('aria-label', `Go to items ${i + 1}`);
    btn.addEventListener('click', () => showSlide(block, i));

    indicator.appendChild(btn);
    indicatorsContainer.appendChild(indicator);
  }

  const nextBtn = document.createElement('button');
  nextBtn.classList.add('circle-carousel-nav-btn', 'circle-carousel-next');
  nextBtn.setAttribute('aria-label', 'Next items');
  nextBtn.innerHTML = `
    <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
      <polyline points="9 18 15 12 9 6"></polyline>
    </svg>
  `;
  nextBtn.addEventListener('click', () => {
    const currentSlide = parseInt(block.dataset.currentSlide || '0', 10);
    showSlide(block, currentSlide + 1);
  });

  nav.appendChild(prevBtn);
  nav.appendChild(indicatorsContainer);
  nav.appendChild(nextBtn);

  return { nav };
}

function startAutoplay(block, interval = 4000) {
  const advance = () => {
    const currentSlide = parseInt(block.dataset.currentSlide || '0', 10);
    const items = block.querySelectorAll('.circle-carousel-item');
    const maxSlides = lastSlide(items.length, currentItemsPerView(block));

    const nextSlide = currentSlide >= maxSlides ? 0 : currentSlide + 1;
    showSlide(block, nextSlide);
  };
  let autoplayInterval = setInterval(advance, interval);

  block.addEventListener('mouseenter', () => {
    if (autoplayInterval) {
      clearInterval(autoplayInterval);
      autoplayInterval = null;
    }
  });

  block.addEventListener('mouseleave', () => {
    if (!autoplayInterval) {
      autoplayInterval = setInterval(advance, interval);
    }
  });
}

function addSwipe(block, viewport) {
  const minSwipe = 40;
  let startX = null;
  viewport.addEventListener('touchstart', (e) => {
    startX = e.touches[0].clientX;
  }, { passive: true });
  viewport.addEventListener('touchend', (e) => {
    if (startX === null) return;
    const dx = e.changedTouches[0].clientX - startX;
    startX = null;
    if (Math.abs(dx) < minSwipe) return;
    const currentSlide = parseInt(block.dataset.currentSlide || '0', 10);
    showSlide(block, currentSlide + (dx < 0 ? 1 : -1));
  }, { passive: true });
}

export default function decorate(block) {
  const config = parseBlockConfig(block);

  const rows = [...block.children];

  const container = document.createElement('div');
  container.classList.add('circle-carousel-container');
  container.setAttribute('data-alignment', config.alignment);

  const viewport = document.createElement('div');
  viewport.classList.add('circle-carousel-viewport');

  const track = document.createElement('div');
  track.classList.add('circle-carousel-track');

  rows.forEach((row, index) => {
    const columns = [...row.children];

    const item = document.createElement('div');
    item.classList.add('circle-carousel-item');
    item.dataset.index = index;

    const circle = document.createElement('div');
    circle.classList.add('circle-carousel-circle');

    const img = columns[0]?.querySelector('img');
    if (img) {
      const optimizedPic = createOptimizedPicture(img.src, img.alt, false, [{ width: '200' }]);
      circle.appendChild(optimizedPic);
    }

    item.appendChild(circle);

    if (columns[1]) {
      const textDiv = document.createElement('div');
      textDiv.classList.add('circle-carousel-text');

      const existingLink = columns[1].querySelector('a');
      if (existingLink) {
        textDiv.appendChild(existingLink);
      } else {
        while (columns[1].firstElementChild) {
          textDiv.appendChild(columns[1].firstElementChild);
        }
      }

      item.appendChild(textDiv);
    }

    track.appendChild(item);
  });

  viewport.appendChild(track);
  container.appendChild(viewport);

  block.innerHTML = '';
  block.appendChild(container);

  const { mobile, tablet, desktop } = config.itemsPerView;
  if (rows.length > Math.min(mobile, tablet, desktop)) {
    const { nav } = createNavigation(block, rows.length);
    block.appendChild(nav);
    addSwipe(block, viewport);

    if (config.autoplay) {
      startAutoplay(block);
    }
  }
  showSlide(block, 0);

  let resizeTimeout;
  window.addEventListener('resize', () => {
    clearTimeout(resizeTimeout);
    resizeTimeout = setTimeout(() => {
      const currentSlide = parseInt(block.dataset.currentSlide || '0', 10);
      showSlide(block, currentSlide);
    }, 250);
  });
}
