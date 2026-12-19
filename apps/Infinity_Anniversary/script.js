const chapter = document.querySelector('#chapter');
const opening = document.querySelector('#opening');
const symbol = document.querySelector('#symbol');
const rotor = document.querySelector('#rotor');
const lowerLoop = document.querySelector('#lower-loop');
const message = document.querySelector('#message');
const todayMessage = document.querySelector('#today-message');
const ending = document.querySelector('#ending');
const gallery = document.querySelector('#gallery');
const milestoneCard = document.querySelector('#milestone-card');
const finalCard = document.querySelector('#final-card');
const replay = document.querySelector('#replay');
const music = document.querySelector('#music');
const musicStatus = document.querySelector('#music-status');
const soundtrack = document.querySelector('#soundtrack');
const musicGesture = window.PointerEvent ? 'pointerup' : 'touchend';
const photos = [
  document.querySelector('#opening-photo'),
  document.querySelector('#milestone-photo'),
  document.querySelector('#final-photo')
];
const placeholder = './resources/photo-placeholder.svg';
let openingPauseMs = 1500;
let milestonePauseMs = 2000;
let storyPlaying = false;
let screenLock;
let requestingScreenLock = false;

const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function configuredDelay(value, fallback) {
  return Number.isFinite(value) && value >= 0 ? value : fallback;
}

async function loadConfig() {
  try {
    const response = await fetch('./config.json', { cache: 'no-store' });
    if (!response.ok) return;
    const config = await response.json();
    openingPauseMs = configuredDelay(config.openingPauseMs, openingPauseMs);
    milestonePauseMs = configuredDelay(config.milestonePauseMs, milestonePauseMs);
    const resourceRoot = new URL(config.resourcePath || './resources/', document.baseURI);

    photos.forEach((photo, index) => {
      const entry = config.photos?.[index];
      if (!entry?.src) return;
      photo.src = new URL(entry.src, resourceRoot);
      if (entry.alt) photo.alt = entry.alt;
    });
  } catch (error) {
    console.warn('Using the default anniversary settings.', error);
  }
}

function show(element, visible) {
  element.setAttribute('aria-hidden', String(!visible));
}

async function keepScreenAwake() {
  if (!storyPlaying || document.visibilityState !== 'visible' || !navigator.wakeLock ||
      requestingScreenLock || (screenLock && !screenLock.released)) return;

  requestingScreenLock = true;
  try {
    const lock = await navigator.wakeLock.request('screen');
    if (storyPlaying && document.visibilityState === 'visible') {
      screenLock = lock;
    } else {
      await lock.release();
    }
  } catch {
    // Browsers can decline a lock, for example when the device is low on power.
  } finally {
    requestingScreenLock = false;
  }
}

async function transitionsFinished(...elements) {
  // Commit the new styles so getAnimations includes the transitions just started.
  chapter.getBoundingClientRect();
  const animations = elements.flatMap((element) => element.getAnimations());
  await Promise.allSettled(animations.map((animation) => animation.finished));
}

async function play() {
  storyPlaying = true;
  void keepScreenAwake();
  try {
    await playStory();
  } finally {
    storyPlaying = false;
    if (screenLock && !screenLock.released) {
      void screenLock.release().catch(() => {});
    }
    screenLock = undefined;
  }
}

async function playStory() {
  show(replay, false);
  chapter.classList.add('resetting');
  chapter.classList.remove('eight', 'infinity');
  gallery.classList.remove('milestone-space', 'final-space');
  symbol.setAttribute('aria-label', 'Zero');
  show(opening, true);
  [symbol, message, todayMessage, ending, milestoneCard, finalCard].forEach((element) => show(element, false));
  chapter.getBoundingClientRect();
  chapter.classList.remove('resetting');

  await photos[0].decode().catch(() => {});
  await pause(openingPauseMs);
  show(opening, false);
  show(symbol, true);
  await transitionsFinished(opening, symbol);
  show(message, true);
  await transitionsFinished(message);
  await pause(2150);

  show(message, false);
  await transitionsFinished(message);
  chapter.classList.add('eight');
  await transitionsFinished(rotor, lowerLoop);
  symbol.setAttribute('aria-label', 'Eight years');
  show(todayMessage, true);
  await transitionsFinished(todayMessage);
  gallery.classList.add('milestone-space');
  await transitionsFinished(gallery);
  show(milestoneCard, true);
  await transitionsFinished(milestoneCard);
  await pause(milestonePauseMs);

  show(todayMessage, false);
  show(milestoneCard, false);
  chapter.classList.add('infinity');
  await transitionsFinished(rotor, todayMessage, milestoneCard);
  symbol.setAttribute('aria-label', 'Infinity');
  show(ending, true);
  await transitionsFinished(ending);
  await pause(900);

  gallery.classList.add('final-space');
  await transitionsFinished(gallery);
  show(finalCard, true);
  await transitionsFinished(finalCard);
  show(replay, true);
}

photos.forEach((photo) => {
  photo.addEventListener('error', () => {
    if (photo.getAttribute('src') === placeholder) return;
    photo.src = placeholder;
  });
});

async function playMusic() {
  try {
    await soundtrack.play();
  } catch (error) {
    if (error.name === 'NotAllowedError' && soundtrack.paused) {
      musicStatus.textContent = 'Tap anywhere for music';
      musicStatus.hidden = false;
    } else if (error.name !== 'AbortError' && error.name !== 'NotAllowedError') {
      console.warn('Could not start the anniversary soundtrack.', error);
    }
  }
}

function stopListeningForMusicGesture() {
  document.removeEventListener(musicGesture, playMusic);
  document.removeEventListener('click', playMusic);
}

music.addEventListener('click', () => {
  if (soundtrack.paused) {
    void playMusic();
  } else {
    soundtrack.pause();
  }
});

soundtrack.addEventListener('playing', () => {
  stopListeningForMusicGesture();
  musicStatus.hidden = true;
  music.hidden = false;
  music.textContent = 'Pause music';
});

soundtrack.addEventListener('error', () => {
  stopListeningForMusicGesture();
  musicStatus.textContent = 'Music could not load';
  musicStatus.hidden = false;
  music.hidden = true;
});

soundtrack.addEventListener('pause', () => {
  music.textContent = 'Play music';
});

replay.addEventListener('click', () => {
  if (soundtrack.readyState > 0) {
    const keepPlaying = !soundtrack.paused;
    soundtrack.currentTime = 0;
    if (keepPlaying) void playMusic();
  }
  void play();
});
document.addEventListener('visibilitychange', keepScreenAwake);
document.addEventListener(musicGesture, playMusic);
document.addEventListener('click', playMusic);
void playMusic();
loadConfig().then(play);
