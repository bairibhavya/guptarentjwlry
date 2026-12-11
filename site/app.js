function selectShowcaseSets(catalogue) {
  const explore = [
    ...catalogue.filter(piece => piece.category === 'Jadau Kundan'),
    ...catalogue.filter(piece => piece.category !== 'Jadau Kundan'),
  ].slice(0, 3);

  function preferUnused(order, used) {
    return [
      ...order.filter(piece => !used.includes(piece)),
      ...order.filter(piece => used.includes(piece)),
    ].slice(0, 5);
  }

  const showroom = preferUnused(catalogue, explore);
  const bridalOrder = [...catalogue.slice(2), ...catalogue.slice(0, 2)];
  const bridalEdit = preferUnused(bridalOrder, [...explore, ...showroom]);
  return {explore, showroom, bridalEdit};
}

function configureShowroom() {
  const {explore, showroom, bridalEdit} = selectShowcaseSets(pieces);
  const displayImage = piece => piece.displayImage || url(piece);
  const rail = $('.rail');
  const arc = $('.bridal-arc');
  let look = explore[0];
  let featured = bridalEdit[0];
  let filtered = showroom;
  let active = 0;

  function switchPhoto(photo, piece) {
    photo.classList.remove('image-enter');
    photo.src = url(piece);
    photo.alt = piece.name;
    void photo.offsetWidth;
    photo.classList.add('image-enter');
  }

  function photoButton(piece, handler) {
    const button = document.createElement('button');
    button.type = 'button';
    button.setAttribute('aria-label', piece.name);
    const img = document.createElement('img');
    img.src = url(piece);
    img.alt = '';
    button.append(img);
    button.addEventListener('click', () => handler(piece));
    return button;
  }

  function setSelection(selector, piece) {
    for (const button of all(selector)) {
      button.setAttribute('aria-pressed', String(Number(button.dataset.id) === piece.id));
    }
  }

  function showLook(piece) {
    look = piece;
    switchPhoto($('#look-photo'), piece);
    $('#look-category').textContent = piece.category;
    $('#look-name').textContent = piece.name;
    $('#look-description').textContent = piece.description;
    setSelection('.look-options button', piece);
  }

  function showFeatured(piece) {
    featured = piece;
    const index = bridalEdit.indexOf(piece);
    for (const [position, card] of [...arc.children].entries()) {
      const side = Math.sign(position - index);
      card.style.setProperty('--turn', `${side * -15}deg`);
      card.style.setProperty('--lean', `${side * 8}deg`);
      card.setAttribute('aria-current', String(position === index));
    }
    $('#edit-name').textContent = piece.name;
    $('#edit-prev').disabled = index === 0;
    $('#edit-next').disabled = index === bridalEdit.length - 1;
    setSelection('.edit-swatches button', piece);
  }

  function centreCard(track, index, instant = false) {
    const card = track.children[index];
    if (!card) return;
    const distance = card.offsetLeft + card.offsetWidth / 2 - track.clientWidth / 2;
    track.scrollTo({
      left: distance,
      behavior: instant || matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth',
    });
  }

  function nearestCard(track) {
    const centre = track.scrollLeft + track.clientWidth / 2;
    return [...track.children].reduce((best, card, index) => {
      const distance = Math.abs(card.offsetLeft + card.offsetWidth / 2 - centre);
      return distance < best.distance ? {index, distance} : best;
    }, {index: 0, distance: Infinity}).index;
  }

  function updateRail(index) {
    active = index;
    for (const [position, card] of [...rail.children].entries()) {
      card.setAttribute('aria-current', String(position === index));
    }
    const piece = filtered[index];
    $('#rail-title').textContent = piece.name;
    $('#rail-category').textContent = piece.category;
    $('#prev').disabled = index === 0;
    $('#next').disabled = index === filtered.length - 1;
  }

  function renderRail(category) {
    filtered = category === 'All' ? showroom : pieces.filter(piece => piece.category === category).slice(0, 5);
    for (const button of all('.filters button')) {
      button.setAttribute('aria-pressed', String(button.dataset.category === category));
    }
    rail.replaceChildren(...filtered.map(piece => {
      const button = photoButton(piece, selected => showPiece(selected, filtered));
      button.querySelector('img').src = displayImage(piece);
      button.className = 'rail-card';
      return button;
    }));
    rail.scrollLeft = 0;
    updateRail(0);
  }

  function bindTrack(track, currentIndex, onChange) {
    let animationFrame;
    track.addEventListener('scroll', () => {
      cancelAnimationFrame(animationFrame);
      animationFrame = requestAnimationFrame(() => {
        const index = nearestCard(track);
        if (index !== currentIndex()) onChange(index);
      });
    }, {passive: true});

    track.addEventListener('keydown', event => {
      if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
      event.preventDefault();
      centreCard(track, currentIndex() + (event.key === 'ArrowLeft' ? -1 : 1));
    });
  }

  // Touch and trackpads use native scrolling. This adds click-and-drag for a mouse.
  let mouseDrag = null;
  let suppressClick = false;
  rail.addEventListener('dragstart', event => event.preventDefault());
  rail.addEventListener('pointerdown', event => {
    if (event.pointerType !== 'mouse' || event.button !== 0) return;
    suppressClick = false;
    mouseDrag = { id: event.pointerId, start: event.clientX, scroll: rail.scrollLeft };
  });
  rail.addEventListener('pointermove', event => {
    if (!mouseDrag || event.pointerId !== mouseDrag.id) return;
    const dx = event.clientX - mouseDrag.start;
    if (Math.abs(dx) < 8 && !suppressClick) return;
    if (!suppressClick) {
      suppressClick = true;
      rail.setPointerCapture(event.pointerId);
      rail.classList.add('dragging');
    }
    rail.scrollLeft = mouseDrag.scroll - dx;
  });
  function finishDrag(event) {
    if (!mouseDrag || event.pointerId !== mouseDrag.id) return;
    mouseDrag = null;
    if (!suppressClick) return;
    const index = nearestCard(rail);
    rail.classList.remove('dragging');
    centreCard(rail, index);
  }
  window.addEventListener('pointerup', finishDrag);
  window.addEventListener('pointercancel', finishDrag);
  rail.addEventListener('click', event => {
    if (!suppressClick || event.detail === 0) return;
    suppressClick = false;
    event.preventDefault();
    event.stopPropagation();
  }, true);

  bindTrack(rail, () => active, updateRail);
  bindTrack(arc, () => bridalEdit.indexOf(featured), index => showFeatured(bridalEdit[index]));

  for (const piece of explore) {
    const lookButton = photoButton(piece, showLook);
    lookButton.dataset.id = piece.id;
    $('.look-options').append(lookButton);
  }

  for (const [index, piece] of bridalEdit.entries()) {
    const swatch = photoButton(piece, () => centreCard(arc, index));
    swatch.dataset.id = piece.id;
    $('.edit-swatches').append(swatch);

    const card = photoButton(piece, () => {
      if (featured === piece) showPiece(piece, bridalEdit);
      else centreCard(arc, index);
    });
    card.className = 'arc-card';
    arc.append(card);
  }

  for (const category of ['All', ...new Set(pieces.map(piece => piece.category))]) {
    const button = document.createElement('button');
    button.type = 'button';
    button.dataset.category = category;
    button.textContent = category === 'All' ? 'All pieces' : category;
    button.addEventListener('click', () => renderRail(category));
    $('.filters').append(button);
  }

  for (const button of all('[data-family], [data-show]')) {
    const category = button.dataset.family || button.dataset.show;
    const representative = pieces.find(piece => piece.category === category);
    if (!representative) {
      button.hidden = true;
      continue;
    }
    const photo = button.querySelector('img');
    if (photo) photo.src = url(representative);
    button.addEventListener('click', () => {
      renderRail(button.dataset.family || button.dataset.show);
      $('#display-heading').setAttribute('tabindex', '-1');
      $('#display-heading').focus({preventScroll:true});
      $('#display').scrollIntoView();
    });
  }

  $('#spot').addEventListener('click', () => showPiece(look, explore));
  $('#look-detail').addEventListener('click', () => showPiece(look, explore));
  $('#rail-detail').addEventListener('click', () => showPiece(filtered[active], filtered));
  $('#prev').addEventListener('click', () => centreCard(rail, active - 1));
  $('#next').addEventListener('click', () => centreCard(rail, active + 1));
  $('#edit-prev').addEventListener('click', () => centreCard(arc, bridalEdit.indexOf(featured) - 1));
  $('#edit-next').addEventListener('click', () => centreCard(arc, bridalEdit.indexOf(featured) + 1));
  showLook(look);
  showFeatured(featured);
  renderRail('All');
  centreCard(arc, bridalEdit.indexOf(featured), true);
}

if (pieces.length) {
  configureShowroom();
} else {
  $('#home-empty').hidden = false;
  for (const section of all('.showroom-index,.families,.looks,.display,.finale')) section.hidden = true;
}

if ('IntersectionObserver' in window && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
  const observer = new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      entry.target.classList.add('scene-enter');
      observer.unobserve(entry.target);
    }
  }, { threshold: 0.16 });
  for (const scene of all('.look-layout,.family-grid,.display-platform,.bridal-arc')) {
    if (scene.getBoundingClientRect().top > innerHeight) {
      scene.classList.add('scene-ready');
      observer.observe(scene);
    }
  }
}


function configureFrameOpening() {
  const chapter = $('#opening');
  const stage = chapter.querySelector('.opening');
  const panel = chapter.querySelector('.frame-panel');
  const actions = chapter.querySelector('.frame-actions');
  const base = panel.querySelector('.frame-base');
  const meter = actions.querySelector('.scene-progress > span');
  const focalPoints = [77, 77, 65, 48, 46, 43, 59];
  const frameCount = window.guptaMedia.openingFrames;
  const mobile = matchMedia('(max-width: 760px)');
  const frames = new Map();
  let scheduled = false;

  function loadFrame(index) {
    if (frames.has(index)) return frames.get(index);
    const image = new Image();
    const frame = {image, ready:false};
    image.src = `assets/opening/frame-${index + 1}.webp`;
    frames.set(index, frame);
    image.decode().then(() => {
      if (frames.get(index) !== frame) return;
      frame.ready = true;
      schedule();
    }).catch(() => {});
    return frame;
  }

  function focus(index) {
    const position = index / Math.max(1, frameCount - 1) * (focalPoints.length - 1);
    const left = Math.floor(position);
    const right = Math.min(left + 1, focalPoints.length - 1);
    return focalPoints[left] + (focalPoints[right] - focalPoints[left]) * (position - left);
  }

  function paint() {
    scheduled = false;
    const pinnedDistance = chapter.offsetHeight - stage.offsetHeight;
    const travel = Math.max(1, pinnedDistance - (mobile.matches ? 24 : 100));
    const top = chapter.getBoundingClientRect().top;
    const stickyTop = parseFloat(getComputedStyle(stage).top) || 0;
    const offset = stickyTop - top;
    const progress = Math.max(0, Math.min(1, offset / travel));
    const index = Math.floor(progress * (frameCount - 1));
    const nearby = [index];
    for (let step = 1; step <= 5; step++) {
      if (index + step < frameCount) nearby.push(index + step);
      if (step <= 3 && index >= step) nearby.push(index - step);
    }
    for (const key of frames.keys()) {
      if (!nearby.includes(key)) frames.delete(key);
    }
    for (const key of nearby) loadFrame(key);
    const frame = frames.get(index);
    if (frame.ready && base.src !== frame.image.src) {
      base.src = frame.image.src;
      base.style.setProperty('--desktop-focus', `${focus(index)}%`);
    }
    // Keep the next section in the layout but reveal it only after the pinned intro releases.
    chapter.classList.toggle('opening-complete', offset >= pinnedDistance - 1 &&
      index === frameCount - 1 && frame.ready);
    meter.style.transform = `scaleX(${progress})`;
  }

  function schedule() {
    if (scheduled) return;
    scheduled = true;
    requestAnimationFrame(paint);
  }

  // Keep the existing hero if the supplied sequence cannot be loaded.
  base.decode().then(() => {
    stage.classList.add('has-frames');
    chapter.classList.add('frame-chapter');
    panel.hidden = false;
    actions.hidden = false;
    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', schedule);
    mobile.addEventListener('change', schedule);
    schedule();
  }).catch(() => {});
}

function configureOpening() {
  const config = window.guptaMedia;
  const stage = $('.opening');
  const video = $('.opening-film');
  const curtain = $('.silk-curtain');
  const replay = $('#replay');
  const heading = $('#headline');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

  function fallback() {
    stage.classList.remove('has-film', 'zoom-end');
    video.hidden = true;
    replay.hidden = true;
    if (reduce) return;
    curtain.classList.add('lift');
    $('.opening-art img').classList.add('opening-reveal');
  }

  if (!config.openingFilm && config.openingFrames > 1) {
    configureFrameOpening();
    return;
  }

  if (reduce || !config.openingFilm) {
    fallback();
    return;
  }

  let portrait = false;
  video.addEventListener('playing', () => {
    video.hidden = false;
    stage.classList.add('has-film');
    curtain.classList.remove('lift');
    replay.hidden = false;
    replay.textContent = 'Pause opening film';
  });
  video.addEventListener('pause', () => {
    replay.textContent = video.ended ? 'Replay opening film' : 'Play opening film';
  });
  video.addEventListener('timeupdate', () => {
    const showPortrait = video.currentTime >= config.bridalRevealSeconds;
    if (showPortrait === portrait) return;
    portrait = showPortrait;
    heading.replaceChildren(document.createTextNode(portrait ? 'The bridal ' : 'For the day'));
    const ending = document.createElement('em');
    ending.textContent = portrait ? 'collection.' : 'you’ll remember.';
    heading.append(document.createElement('br'), ending);
    heading.classList.remove('hero-copy-change');
    void heading.offsetWidth;
    heading.classList.add('hero-copy-change');
  });
  video.addEventListener('ended', () => {
    stage.classList.add('zoom-end');
    replay.textContent = 'Replay opening film';
  });
  video.addEventListener('error', fallback);
  replay.addEventListener('click', () => {
    if (!video.paused) {
      video.pause();
      return;
    }
    if (video.ended) video.currentTime = 0;
    stage.classList.remove('zoom-end');
    video.play().catch(fallback);
  });

  video.src = config.openingFilm;
  video.play().catch(() => {
    fallback();
    if (!video.error) {
      replay.hidden = false;
      replay.textContent = 'Play opening film';
    }
  });
}

configureOpening();
