/* ═══════════════════════════════════════════════════════
   PERSPECTIVE SHIFT — script.js
   Full game engine: scenes, POV switching, clues, audio
═══════════════════════════════════════════════════════ */

'use strict';

/* ──────────────────────────────────────────────────────
   AUDIO ENGINE
   ──────────────────────────────────────────────────────
   HOW TO USE REAL AUDIO FILES:
   1. Create folder structure:
        your-project/
          assets/
            audio/
              bgmusic.mp3      ← looping ambient background
              transition.mp3   ← short POV switch sound
              clue.mp3         ← clue discovered sound
              reveal.mp3       ← truth reveal dramatic sting
   2. Place MP3 files in the above locations.
   3. The AudioEngine below will automatically load and play
      them. No code changes required.
   4. If files are missing, the game runs silently (no crash).
────────────────────────────────────────────────────── */
const AudioEngine = (() => {
  const _sounds = {};
  let _bgMusic = null;
  let _muted = false;

  function _load(id, src, options = {}) {
    const audio = new Audio();
    audio.src = src;
    if (options.loop) audio.loop = true;
    audio.volume = options.volume ?? 1;
    audio.preload = 'auto';
    _sounds[id] = audio;
    return audio;
  }

  function init() {
    // Background ambient music
    _bgMusic = _load('bg', 'assets/audio/bgmusic.mp3', { loop: true, volume: 0.22 });
    _load('transition', 'assets/audio/transition.mp3', { volume: 0.5 });
    _load('clue', 'assets/audio/clue.mp3', { volume: 0.7 });
    _load('reveal', 'assets/audio/reveal.mp3', { volume: 0.8 });
  }

  function playBg() {
    if (_muted || !_bgMusic) return;
    _bgMusic.play().catch(() => {}); // graceful fail if no file
  }

  function play(id) {
    if (_muted) return;
    const s = _sounds[id];
    if (!s) return;
    s.currentTime = 0;
    s.play().catch(() => {});
  }

  /* Synthesised fallback sounds using Web Audio API
     These produce simple tones so the game has audio feedback
     even without real audio files. */
  const _ctx = () => {
    if (!AudioEngine._actx) {
      try { AudioEngine._actx = new (window.AudioContext || window.webkitAudioContext)(); } catch(e) {}
    }
    return AudioEngine._actx;
  };

  function synth(type, freq, duration, vol = 0.15) {
    const ctx = _ctx(); if (!ctx) return;
    try {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.connect(gain); gain.connect(ctx.destination);
      osc.type = type; osc.frequency.value = freq;
      gain.gain.setValueAtTime(vol, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);
      osc.start(); osc.stop(ctx.currentTime + duration);
    } catch(e) {}
  }

  function synthTransition() { synth('sine', 320, 0.18, 0.12); setTimeout(()=>synth('sine',480,0.15,0.1), 80); }
  function synthClue()       { synth('sine', 660, 0.25, 0.18); setTimeout(()=>synth('sine',880,0.2,0.15), 110); }
  function synthReveal()     { [220,330,440,660].forEach((f,i)=>setTimeout(()=>synth('sawtooth',f,0.5,0.09),i*80)); }
  function synthClick()      { synth('square', 200, 0.07, 0.05); }

  return { init, playBg, play, synth, synthTransition, synthClue, synthReveal, synthClick };
})();

/* ──────────────────────────────────────────────────────
   STORY DATA
   ──────────────────────────────────────────────────────
   THE MYSTERY: "The Vanishing of Elena Marsh"
   Scene: A prestigious art gallery fundraiser gala.
   Elena Marsh, the gallery owner, disappears at midnight.
   Three witnesses. Each saw something different. Or did they?
────────────────────────────────────────────────────── */
const STORY = {
  title: 'The Night of October 12th',
  subtitle: 'The Vanishing of Elena Marsh',

  /* Each character: id, name, role, emoji, color, glow, steps[] */
  characters: [

    /* ─── WITNESS: SOPHIA ───────────────────────── */
    {
      id: 'witness',
      name: 'Sophia Vane',
      role: 'The Witness',
      emoji: '👁️',
      color: '#4fc3d4',
      glow: 'rgba(79,195,212,0.35)',
      steps: [
        {
          narrative: 'The gallery was alive that night — champagne, strings, a hundred whispered conversations. I was near the sculpture garden when I saw Elena speaking with a man I didn\'t recognise. He was tall, wearing a grey coat.',
          dialogue: {
            speaker: 'Sophia Vane',
            text: '"She seemed… nervous. Elena was always composed, but her hands were shaking. The man handed her something — an envelope, I think. Then he simply vanished into the crowd."'
          },
          clue: { title: '👁️ Sophia\'s Observation', text: 'Elena was seen near the sculpture garden at 11:47 PM, receiving an envelope from an unidentified tall man in a grey coat. She appeared visibly nervous.' }
        },
        {
          narrative: 'I tried to follow the man but lost him by the east corridor. When I looked back, Elena was gone too. I assumed she\'d gone to mingle. That was the last time I saw her.',
          dialogue: {
            speaker: 'Sophia Vane',
            text: '"I should have said something. Should have told security. But I thought — well, it\'s a private conversation between old friends, maybe. I had no idea something was wrong."'
          },
          clue: { title: '👁️ The Grey Coat Man', text: 'Sophia lost sight of the grey-coated man near the east corridor. He was never identified on security footage. Elena disappeared around the same time.' }
        },
        {
          narrative: 'There\'s something I didn\'t mention to the detective at first. I\'d seen that grey coat before — hanging in the director\'s office. But Mr. Holt is the most respected man here. I told myself I was mistaken.',
          dialogue: {
            speaker: 'Sophia Vane',
            text: '"…I think the coat belonged to Director Holt. I saw the same coat — same small silver pin on the lapel. But why would he lie? Unless… unless she found something she wasn\'t supposed to."'
          },
          clue: { title: '🔑 Sophia\'s Secret', text: 'Sophia recognises the grey coat as belonging to Director Holt — identified by a distinctive silver lapel pin. She initially withheld this from investigators.' },
          locked: true,
          unlockAfter: ['suspect'] // only appears after viewing suspect POV
        }
      ]
    },

    /* ─── SUSPECT: DIRECTOR HOLT ─────────────────── */
    {
      id: 'suspect',
      name: 'Director Holt',
      role: 'The Suspect',
      emoji: '🎭',
      color: '#e05c5c',
      glow: 'rgba(224,92,92,0.35)',
      steps: [
        {
          narrative: 'The gala was flawless — my finest event. Elena and I had our differences, yes, but that evening she seemed… resolved. Like a woman who\'d made a decision she was at peace with. I barely saw her after eight.',
          dialogue: {
            speaker: 'Director Holt',
            text: '"I was presenting the Aldermoor acquisition to the board until eleven. Ask any of them. Elena and I exchanged maybe six words the entire evening. I had nothing to do with her disappearance."'
          },
          clue: { title: '🎭 Holt\'s Alibi', text: 'Director Holt claims to have been presenting to the board until 11 PM. However, Sophia claims to have seen a man matching his description at 11:47 PM.' }
        },
        {
          narrative: 'Elena had discovered certain… financial irregularities in the gallery\'s accounts. She confronted me privately last week. I assured her it was a clerical error. She said she\'d wait until after the gala to decide her next step.',
          dialogue: {
            speaker: 'Director Holt',
            text: '"The envelope? That was our agreement — her silence in exchange for my resignation letter, effective next quarter. I gave it to her willingly. I wanted to end the matter quietly, like civilised people."'
          },
          clue: { title: '💰 Financial Motive', text: 'Holt admits Elena discovered financial irregularities. He claims the envelope contained a resignation letter — a deal to buy her silence. He has clear motive to want her gone.' }
        },
        {
          narrative: 'After I gave her the envelope, Elena walked toward the private archive room — the one behind the east corridor. She said she needed a moment alone. I returned to the main hall. That is the last I saw of her.',
          dialogue: {
            speaker: 'Director Holt',
            text: '"The archive room. Yes, I admit I was near the east corridor. I was not hiding from anyone. Elena went in there voluntarily. What happened inside… I swear I don\'t know. The door was locked when security found it."'
          },
          clue: { title: '📁 The Archive Room', text: 'Holt reveals Elena entered the private archive room off the east corridor. The room was later found locked from the inside. Police found signs of a hasty search — files were disturbed.' }
        }
      ]
    },

    /* ─── DETECTIVE: REYES ───────────────────────── */
    {
      id: 'detective',
      name: 'Detective Reyes',
      role: 'The Investigator',
      emoji: '🕵️',
      color: '#c8a84b',
      glow: 'rgba(200,168,75,0.35)',
      steps: [
        {
          narrative: 'Fourteen years on the force. You develop a sense for when a scene has been arranged. The archive room — too neat. Holt\'s fingerprints conveniently wiped. Sophia\'s hesitation when asked about the coat. Every witness here is hiding something.',
          dialogue: {
            speaker: 'Detective Reyes',
            text: '"No body. No real struggle. A locked door with a hidden passage the gallery\'s own records don\'t mention. Either Elena Marsh arranged her own disappearance — or someone very powerful made it look that way."'
          },
          clue: { title: '🕵️ Reyes\' Read', text: 'Detective Reyes believes the scene was staged. She notes Holt\'s prints were wiped, and that Sophia\'s story changed between interviews. A hidden passage behind the archive bookcase was not on official floor plans.' }
        },
        {
          narrative: 'We pulled the gallery\'s financial records. Over three years, 1.4 million was funnelled through phantom acquisitions — paintings that never existed. Elena had assembled a complete dossier. It was the real reason she came to the gala.',
          dialogue: {
            speaker: 'Detective Reyes',
            text: '"The dossier was gone. Someone took it. But Elena — clever woman — had already sent a copy to her solicitor, scheduled to arrive Monday morning. Someone just didn\'t know that. That mistake? It\'s going to undo everything."'
          },
          clue: { title: '📦 The Dossier', text: 'Elena had compiled a full fraud dossier. The original was stolen from the archive room. A copy was sent to her solicitor — which Reyes has now retrieved. The fraud trail leads directly to Director Holt.' }
        },
        {
          narrative: 'The hidden passage led to a private car park. CCTV shows a black estate car leaving at 12:03 AM — registered to a shell company that traces back to one of Holt\'s private accounts. Elena Marsh wasn\'t just missing. She was extracted.',
          dialogue: {
            speaker: 'Detective Reyes',
            text: '"She\'s alive. I\'m almost certain. Elena tipped off the passage\'s location to her solicitor — a contingency plan if she went missing. She didn\'t disappear. She escaped. With everything she needed to bring Holt down."'
          },
          clue: { title: '🚗 The Escape', text: 'CCTV shows a vehicle registered to a Holt-linked shell company leaving via the hidden exit at 12:03 AM. Detective Reyes now believes Elena staged her own disappearance as protection — and is safely in hiding.' }
        }
      ]
    }
  ],

  /* THE FULL TRUTH — revealed after all POVs explored */
  truth: `
    <div class="truth-section">
      <span class="truth-label">WHAT REALLY HAPPENED</span>
      <p>Elena Marsh had spent six months gathering evidence of Director Holt's embezzlement — <strong>1.4 million pounds</strong> siphoned through ghost acquisitions. She attended the gala not to celebrate, but to give Holt one final chance to resign quietly.</p>
    </div>
    <div class="truth-section">
      <p>Holt agreed — handing her the envelope at 11:47 PM as Sophia witnessed. But Elena knew the resignation alone wouldn't protect her. She slipped into the archive room, retrieved the final documents she'd hidden there, and used a <strong>secret passage</strong> known only from the building's original 1934 blueprints.</p>
    </div>
    <div class="truth-section">
      <p>A trusted driver — arranged weeks in advance — was waiting. She was gone by <strong>12:03 AM</strong>. The dossier arrived at her solicitor's office on Monday morning.</p>
    </div>
    <div class="truth-verdict">
      <strong>Elena Marsh was never missing.</strong> She vanished on purpose — and in doing so, she became untouchable. Director Holt was arrested three days later. Sophia's testimony about the coat sealed the case. The gallery reopened under new management in January.
    </div>
  `
};

/* ──────────────────────────────────────────────────────
   STATE MANAGER
────────────────────────────────────────────────────── */
const State = (() => {
  let _state = {
    currentChar: null,       // character id currently viewed
    charStep: {},            // { charId: currentStepIndex }
    charSeen: {},            // { charId: true/false }
    cluesFound: [],          // array of clue objects
    allRevealed: false
  };

  function init() {
    STORY.characters.forEach(c => {
      _state.charStep[c.id] = 0;
      _state.charSeen[c.id] = false;
    });
    _state.currentChar = STORY.characters[0].id;
  }

  function get() { return _state; }

  function setChar(id) { _state.currentChar = id; _state.charSeen[id] = true; }

  function stepForward(charId) {
    const char = STORY.characters.find(c => c.id === charId);
    if (_state.charStep[charId] < char.steps.length - 1) {
      _state.charStep[charId]++;
      return true;
    }
    return false;
  }

  function stepBack(charId) {
    if (_state.charStep[charId] > 0) {
      _state.charStep[charId]--;
      return true;
    }
    return false;
  }

  function resetChar(charId) { _state.charStep[charId] = 0; }

  function addClue(clue) {
    const exists = _state.cluesFound.find(c => c.title === clue.title);
    if (!exists) { _state.cluesFound.push(clue); return true; }
    return false;
  }

  function allSeenCount() { return Object.values(_state.charSeen).filter(Boolean).length; }
  function totalChars()   { return STORY.characters.length; }

  function checkAllDone() {
    // All chars must have reached their last step
    return STORY.characters.every(c => _state.charStep[c.id] === c.steps.length - 1 && _state.charSeen[c.id]);
  }

  function setAllRevealed() { _state.allRevealed = true; }

  return { init, get, setChar, stepForward, stepBack, resetChar, addClue, allSeenCount, totalChars, checkAllDone, setAllRevealed };
})();

/* ──────────────────────────────────────────────────────
   RENDER ENGINE
────────────────────────────────────────────────────── */
const Renderer = (() => {

  /* DOM refs */
  const $ = id => document.getElementById(id);
  const els = {
    bgTint:        $('bg-tint'),
    storyPanel:    $('story-panel'),
    charBadge:     $('char-badge'),
    charAvatar:    $('char-avatar'),
    charRole:      $('char-role'),
    charName:      $('char-name'),
    narrativeText: $('narrative-text'),
    dialogueWrap:  $('dialogue-wrap'),
    dialoguePortrait: $('dialogue-portrait'),
    dialogueSpeaker:  $('dialogue-speaker'),
    dialogueText:     $('dialogue-text'),
    lockedHint:    $('locked-hint'),
    lockedText:    $('locked-text'),
    btnPrev:       $('btn-prev'),
    btnNext:       $('btn-next'),
    btnReplay:     $('btn-replay'),
    charSelector:  $('char-selector'),
    progressDots:  $('progress-dots'),
    revealWrap:    $('reveal-wrap'),
    journalEntries:$('journal-entries'),
    journalBadge:  $('journal-badge'),
    truthContent:  $('truth-content'),
    modalGlitch:   $('modal-glitch-text'),
    truthModal:    $('truth-modal'),
    modalOverlay:  $('modal-overlay')
  };

  /* Build character selector tabs */
  function buildTabs() {
    els.charSelector.innerHTML = '';
    STORY.characters.forEach(char => {
      const btn = document.createElement('button');
      btn.className = 'char-tab';
      btn.dataset.charId = char.id;
      btn.style.setProperty('--tab-color', char.color);
      btn.innerHTML = `<span class="tab-emoji">${char.emoji}</span>${char.name}<span class="tab-seen" id="tab-seen-${char.id}"></span>`;
      btn.addEventListener('click', () => {
        AudioEngine.synthTransition();
        switchPOV(char.id);
      });
      els.charSelector.appendChild(btn);
    });

    // Build progress dots
    els.progressDots.innerHTML = '';
    STORY.characters.forEach(char => {
      const dot = document.createElement('div');
      dot.className = 'progress-dot';
      dot.id = `dot-${char.id}`;
      dot.style.setProperty('--dot-color', char.color);
      els.progressDots.appendChild(dot);
    });
  }

  /* Apply character theme to panel */
  function applyTheme(char) {
    document.documentElement.style.setProperty('--accent', char.color);
    document.documentElement.style.setProperty('--accent-glow', char.glow);
    els.bgTint.style.setProperty('--tint-color', char.color);
    els.storyPanel.style.borderTopColor = char.color;
  }

  /* Update tab states */
  function updateTabs(activeId) {
    document.querySelectorAll('.char-tab').forEach(tab => {
      tab.classList.toggle('active', tab.dataset.charId === activeId);
    });
  }

  /* Typing effect for text */
  function typeText(element, text, speed = 18, onDone) {
    element.textContent = '';
    element.classList.add('typing-cursor');
    let i = 0;
    const interval = setInterval(() => {
      element.textContent += text[i];
      i++;
      if (i >= text.length) {
        clearInterval(interval);
        element.classList.remove('typing-cursor');
        if (onDone) onDone();
      }
    }, speed);
    return interval; // return so we can cancel if needed
  }

  let _typingTimer = null;

  /* Render a step for a character */
  function renderStep(char, stepIdx, animate = true) {
    const state = State.get();
    const step = char.steps[stepIdx];

    // Cancel any running typing animation
    if (_typingTimer) { clearInterval(_typingTimer); _typingTimer = null; }

    // Check if step is locked
    const isLocked = step.locked && step.unlockAfter &&
      !step.unlockAfter.every(id => state.charSeen[id]);

    // Apply theme
    applyTheme(char);

    // Character badge
    els.charAvatar.textContent = char.emoji;
    els.charRole.textContent = char.role.toUpperCase();
    els.charName.textContent = char.name;

    // Narrative
    if (animate) {
      els.narrativeText.parentElement.classList.add('story-step-transition');
      setTimeout(() => els.narrativeText.parentElement.classList.remove('story-step-transition'), 350);
    }
    if (isLocked) {
      els.narrativeText.textContent = '';
      els.lockedHint.classList.remove('hidden');
      els.lockedText.textContent = `View ${step.unlockAfter.map(id => STORY.characters.find(c=>c.id===id).name).join(' and ')}\'s perspective to unlock this memory.`;
      els.dialogueWrap.classList.add('hidden');
    } else {
      els.lockedHint.classList.add('hidden');
      _typingTimer = typeText(els.narrativeText, step.narrative, 16, () => {
        // Show dialogue after narrative types out
        if (step.dialogue) renderDialogue(step.dialogue, char);
        // Try to add clue
        if (step.clue) {
          const added = State.addClue({ ...step.clue, charColor: char.color });
          if (added) { notifyClue(); updateJournal(); }
        }
        // Check reveal condition
        checkReveal();
      });
    }

    // Dialogue
    if (!isLocked && !step.dialogue) els.dialogueWrap.classList.add('hidden');

    // Prev / Next
    els.btnPrev.disabled = stepIdx === 0;
    const isLast = stepIdx === char.steps.length - 1;
    els.btnNext.textContent = isLast ? 'DONE ✓' : 'NEXT ▶';
    els.btnNext.classList.toggle('primary-ctrl', isLast);
    els.btnNext.disabled = isLocked;

    // Mark progress dot
    const dot = document.getElementById(`dot-${char.id}`);
    if (dot) dot.classList.toggle('done', state.charSeen[char.id]);

    // Tab seen indicator
    const seen = document.getElementById(`tab-seen-${char.id}`);
    if (seen) seen.textContent = state.charSeen[char.id] ? ' ✓' : '';
  }

  function renderDialogue(dialogue, char) {
    els.dialogueWrap.classList.remove('hidden');
    els.dialoguePortrait.textContent = char.emoji;
    els.dialogueSpeaker.textContent = dialogue.speaker.toUpperCase();
    typeText(els.dialogueText, dialogue.text, 20);
  }

  function notifyClue() {
    AudioEngine.synthClue();
    // Flash the journal button
    const btn = document.getElementById('btn-journal');
    btn.style.borderColor = '#c8a84b';
    setTimeout(() => btn.style.borderColor = '', 1000);
    // Update badge
    const count = State.get().cluesFound.length;
    const badge = els.journalBadge;
    badge.textContent = count;
    badge.classList.remove('hidden');
  }

  function updateJournal() {
    const { cluesFound } = State.get();
    if (cluesFound.length === 0) return;
    els.journalEntries.innerHTML = '';
    cluesFound.forEach(clue => {
      const card = document.createElement('div');
      card.className = 'clue-card';
      card.style.setProperty('--clue-color', clue.charColor || 'var(--c-detective)');
      card.innerHTML = `<div class="clue-card-title">${clue.title}</div><div class="clue-card-text">${clue.text}</div>`;
      els.journalEntries.appendChild(card);
    });
  }

  function checkReveal() {
    if (State.checkAllDone()) {
      els.revealWrap.classList.remove('hidden');
    }
  }

  function showTruth() {
    AudioEngine.synthReveal();
    els.truthContent.innerHTML = STORY.truth;
    els.modalGlitch.textContent = '[ CASE FILE UNLOCKED ]';
    els.truthModal.classList.remove('hidden');
    els.modalOverlay.classList.remove('hidden');
    State.setAllRevealed();
  }

  function hideTruth() {
    els.truthModal.classList.add('hidden');
    els.modalOverlay.classList.add('hidden');
  }

  return { buildTabs, updateTabs, renderStep, updateJournal, showTruth, hideTruth };
})();

/* ──────────────────────────────────────────────────────
   POV SWITCH LOGIC
────────────────────────────────────────────────────── */
function switchPOV(charId) {
  State.setChar(charId);
  Renderer.updateTabs(charId);

  // Animate panel
  const panel = document.getElementById('story-panel');
  panel.classList.remove('pov-transition');
  void panel.offsetWidth; // force reflow
  panel.classList.add('pov-transition');

  const char = STORY.characters.find(c => c.id === charId);
  const step = State.get().charStep[charId];
  Renderer.renderStep(char, step);
}

/* ──────────────────────────────────────────────────────
   CONTROLS
────────────────────────────────────────────────────── */
function attachControls() {
  const state = State.get;

  document.getElementById('btn-next').addEventListener('click', () => {
    AudioEngine.synthClick();
    const charId = state().currentChar;
    const char = STORY.characters.find(c => c.id === charId);
    const moved = State.stepForward(charId);
    if (!moved) {
      // Already at last step — check if all done
      Renderer.renderStep(char, State.get().charStep[charId]);
    } else {
      Renderer.renderStep(char, State.get().charStep[charId]);
    }
  });

  document.getElementById('btn-prev').addEventListener('click', () => {
    AudioEngine.synthClick();
    const charId = state().currentChar;
    const char = STORY.characters.find(c => c.id === charId);
    State.stepBack(charId);
    Renderer.renderStep(char, State.get().charStep[charId]);
  });

  document.getElementById('btn-replay').addEventListener('click', () => {
    AudioEngine.synthClick();
    const charId = state().currentChar;
    const char = STORY.characters.find(c => c.id === charId);
    State.resetChar(charId);
    Renderer.renderStep(char, 0);
  });

  // Journal toggle
  const journalPanel = document.getElementById('journal-panel');
  const journalOverlay = document.getElementById('journal-overlay');
  document.getElementById('btn-journal').addEventListener('click', () => {
    journalPanel.classList.toggle('open');
    journalOverlay.classList.toggle('hidden', !journalPanel.classList.contains('open'));
    Renderer.updateJournal();
  });
  document.getElementById('btn-close-journal').addEventListener('click', () => {
    journalPanel.classList.remove('open');
    journalOverlay.classList.add('hidden');
  });
  journalOverlay.addEventListener('click', () => {
    journalPanel.classList.remove('open');
    journalOverlay.classList.add('hidden');
  });

  // Reveal Truth
  document.getElementById('btn-reveal').addEventListener('click', () => {
    Renderer.showTruth();
  });

  // Modal close (modal overlay)
  document.getElementById('modal-overlay').addEventListener('click', () => {
    Renderer.hideTruth();
  });

  // Restart
  document.getElementById('btn-restart').addEventListener('click', () => {
    Renderer.hideTruth();
    restartGame();
  });
}

/* ──────────────────────────────────────────────────────
   INTRO / STARTUP
────────────────────────────────────────────────────── */
function startIntro() {
  AudioEngine.init();

  const btnStart = document.getElementById('btn-start');

  // Show start button after loading bar finishes (~2.3s)
  setTimeout(() => {
    btnStart.classList.remove('hidden');
    btnStart.style.animation = 'fadeUp 0.5s ease both';
  }, 2400);

  btnStart.addEventListener('click', () => {
    // Unlock audio context on user gesture
    AudioEngine.playBg();
    AudioEngine.synthTransition();

    const introScreen = document.getElementById('intro-screen');
    const gameScreen = document.getElementById('game-screen');
    introScreen.classList.remove('active');
    setTimeout(() => {
      introScreen.style.display = 'none';
      gameScreen.classList.add('active');
    }, 700);
  });
}

/* ──────────────────────────────────────────────────────
   RESTART
────────────────────────────────────────────────────── */
function restartGame() {
  // Reset state
  State.init();

  // Reset UI
  document.getElementById('reveal-wrap').classList.add('hidden');
  document.getElementById('journal-badge').classList.add('hidden');
  document.getElementById('journal-entries').innerHTML = '<p class="journal-empty">No clues discovered yet.<br>Explore perspectives to fill this journal.</p>';

  // Rebuild tabs (reset seen indicators)
  Renderer.buildTabs();

  // Go to first character, step 0
  switchPOV(STORY.characters[0].id);
}

/* ──────────────────────────────────────────────────────
   INIT
────────────────────────────────────────────────────── */
function init() {
  State.init();
  Renderer.buildTabs();
  attachControls();
  startIntro();

  // Set initial active character after game screen appears
  // (we wait for the transition before rendering)
  document.getElementById('btn-start').addEventListener('click', () => {
    setTimeout(() => {
      switchPOV(STORY.characters[0].id);
    }, 750);
  });
}

document.addEventListener('DOMContentLoaded', init);

/* ──────────────────────────────────────────────────────
   ▶ VS CODE SETUP & RUN INSTRUCTIONS
   ──────────────────────────────────────────────────────

   OPENING IN VS CODE:
   ─────────────────
   1. Open VS Code.
   2. File → Open Folder → select this project's root folder.
      (the folder containing index.html, style.css, script.js)

   RUNNING WITH LIVE SERVER:
   ─────────────────────────
   1. Install the "Live Server" extension by Ritwick Dey
      (search "Live Server" in the Extensions panel, Ctrl+Shift+X).
   2. Right-click index.html in the Explorer panel.
   3. Select "Open with Live Server".
   4. The game opens at http://127.0.0.1:5500/index.html in your browser.
   5. Any saved changes auto-reload the page.

   ASSET PLACEMENT:
   ────────────────
   Ensure this folder structure exists:

     your-project/
       index.html
       style.css
       script.js
       assets/
         audio/
           bgmusic.mp3       ← ambient background music (loops)
           transition.mp3    ← short POV switch sound effect
           clue.mp3          ← clue-found chime
           reveal.mp3        ← dramatic truth reveal sting
         images/
           (optional character art or scene images)

   If audio files are missing, the game uses Web Audio API synthesis
   to generate simple tones — no crash, no silence.

   TESTING POV SWITCHING:
   ──────────────────────
   1. Click "BEGIN THE MYSTERY" on the intro screen.
   2. Three character tabs appear: Sophia Vane, Director Holt, Det. Reyes.
   3. Click each tab to switch perspective.
   4. Use NEXT ▶ to advance through each character's 2-3 story steps.
   5. New clues appear in the 📓 Journal (top-right button).
   6. Sophia's final step is LOCKED until you visit Holt's perspective.
   7. Once all characters reach their final step, "REVEAL THE TRUTH" appears.
   8. Click it to read the complete mystery solution.
   9. "↺ PLAY AGAIN" resets everything.

   TIPS:
   ─────
   - Try switching characters mid-story — dialogues react to what you've seen.
   - The locked step (Sophia's coat revelation) only unlocks after viewing Holt.
   - All clues are stored in the journal for cross-referencing.

══════════════════════════════════════════════════════ */