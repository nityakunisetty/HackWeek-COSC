// Audio Engine and Application State
let audioCtx = null;
let masterGainNode = null;
let analyserNode = null;
let activeSoundSources = []; // Tracks playing AudioNode sources to allow stopping them
let activeTimeouts = [];     // Tracks visual timers to clean them up on stop

// DOM Elements
const volumeSlider = document.getElementById('volume-slider');
const volumeVal = document.getElementById('volume-val');
const pitchSlider = document.getElementById('pitch-slider');
const pitchVal = document.getElementById('pitch-val');
const stopAllBtn = document.getElementById('stop-all-btn');
const soundCards = document.querySelectorAll('.sound-card');
const filterBtns = document.querySelectorAll('.filter-btn');
const visualizerCanvas = document.getElementById('visualizer');
const canvasCtx = visualizerCanvas.getContext('2d');

// Shared noise buffer for explosion sound (generated once when AudioContext is initialized)
let noiseBuffer = null;

// Initialize Audio Context (lazy load on user interaction)
function initAudio() {
    if (audioCtx) return;
    
    // Create Audio Context (with fallback for safari)
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    audioCtx = new AudioContextClass();
    
    // Create Nodes
    masterGainNode = audioCtx.createGain();
    masterGainNode.gain.setValueAtTime(volumeSlider.value / 100, audioCtx.currentTime);
    
    analyserNode = audioCtx.createAnalyser();
    analyserNode.fftSize = 256;
    
    // Chain connections: Source -> Master Gain -> Analyser -> Output Destination
    masterGainNode.connect(analyserNode);
    analyserNode.connect(audioCtx.destination);
    
    // Generate white noise buffer
    createNoiseBuffer();
    
    // Start Visualizer Loop
    drawVisualizer();
}

// Create a pre-filled audio buffer containing white noise
function createNoiseBuffer() {
    if (!audioCtx) return;
    const bufferSize = audioCtx.sampleRate * 1.5; // 1.5 seconds of noise
    noiseBuffer = audioCtx.createBuffer(1, bufferSize, audioCtx.sampleRate);
    const data = noiseBuffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
        data[i] = Math.random() * 2 - 1;
    }
}

// Tracks sound sources and stops them when requested
function registerSource(source, targetCard, durationMs) {
    activeSoundSources.push(source);
    
    // Add visual state class
    targetCard.classList.add('playing');
    
    // Schedule visual removal
    const timeoutId = setTimeout(() => {
        targetCard.classList.remove('playing');
        // Clean up from tracking array
        activeSoundSources = activeSoundSources.filter(s => s !== source);
    }, durationMs);
    
    activeTimeouts.push({ id: timeoutId, card: targetCard });
}

// Get the current master pitch multiplier from UI (0.5 to 2.0)
function getPitchMultiplier() {
    return parseFloat(pitchSlider.value) / 100;
}

// -------------------------------------------------------------
// Sound Synthesis Generators
// -------------------------------------------------------------

const soundGenerators = {
    // 1. Laser Shoot: Frequency sweep down
    laser: (card) => {
        const pitch = getPitchMultiplier();
        const duration = 0.35 / pitch;
        
        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();
        
        osc.type = 'sawtooth';
        
        const startFreq = 1200 * pitch;
        const endFreq = 80 * pitch;
        
        osc.frequency.setValueAtTime(startFreq, audioCtx.currentTime);
        osc.frequency.exponentialRampToValueAtTime(endFreq, audioCtx.currentTime + duration);
        
        gain.gain.setValueAtTime(0.6, audioCtx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + duration);
        
        osc.connect(gain);
        gain.connect(masterGainNode);
        
        osc.start();
        osc.stop(audioCtx.currentTime + duration);
        
        registerSource(osc, card, duration * 1000);
    },
    
    // 2. Coin Collect: High pitch arpeggio
    coin: (card) => {
        const pitch = getPitchMultiplier();
        const duration = 0.35 / pitch;
        
        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();
        
        osc.type = 'square';
        
        const time = audioCtx.currentTime;
        const note1Freq = 987.77 * pitch; // B5
        const note2Freq = 1318.51 * pitch; // E6
        
        // Play B5 for 0.08s, then slide to E6
        osc.frequency.setValueAtTime(note1Freq, time);
        osc.frequency.setValueAtTime(note2Freq, time + (0.08 / pitch));
        
        gain.gain.setValueAtTime(0.3, time);
        gain.gain.setValueAtTime(0.3, time + (0.08 / pitch));
        gain.gain.exponentialRampToValueAtTime(0.001, time + duration);
        
        osc.connect(gain);
        gain.connect(masterGainNode);
        
        osc.start();
        osc.stop(time + duration);
        
        registerSource(osc, card, duration * 1000);
    },
    
    // 3. Explosion: White noise filtered down
    explosion: (card) => {
        if (!noiseBuffer) return;
        
        const pitch = getPitchMultiplier();
        const duration = 1.2 / pitch;
        
        const source = audioCtx.createBufferSource();
        source.buffer = noiseBuffer;
        
        const filter = audioCtx.createBiquadFilter();
        filter.type = 'lowpass';
        
        const gain = audioCtx.createGain();
        
        // Start filter high and drop rapidly
        filter.frequency.setValueAtTime(1000 * pitch, audioCtx.currentTime);
        filter.frequency.exponentialRampToValueAtTime(20, audioCtx.currentTime + duration);
        
        gain.gain.setValueAtTime(0.8, audioCtx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + duration);
        
        source.connect(filter);
        filter.connect(gain);
        gain.connect(masterGainNode);
        
        source.start();
        source.stop(audioCtx.currentTime + duration);
        
        registerSource(source, card, duration * 1000);
    },
    
    // 4. Power Up: Multi-pitch arpeggio
    powerup: (card) => {
        const pitch = getPitchMultiplier();
        const duration = 0.55 / pitch;
        const time = audioCtx.currentTime;
        
        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();
        
        osc.type = 'triangle';
        
        const notes = [220, 277.18, 329.63, 440, 554.37, 659.25, 880]; // A major arpeggio
        const step = (0.07 / pitch);
        
        notes.forEach((freq, index) => {
            osc.frequency.setValueAtTime(freq * pitch, time + (index * step));
        });
        
        gain.gain.setValueAtTime(0.5, time);
        gain.gain.exponentialRampToValueAtTime(0.001, time + duration);
        
        osc.connect(gain);
        gain.connect(masterGainNode);
        
        osc.start();
        osc.stop(time + duration);
        
        registerSource(osc, card, duration * 1000);
    },
    
    // 5. Level Up: Major chord arpeggio/swell
    levelup: (card) => {
        const pitch = getPitchMultiplier();
        const duration = 0.75 / pitch;
        const time = audioCtx.currentTime;
        
        // Create 3 oscillators to play a harmonic chord
        const notes = [261.63, 329.63, 392.00, 523.25]; // C4, E4, G4, C5
        const oscs = [];
        const masterChordGain = audioCtx.createGain();
        
        masterChordGain.gain.setValueAtTime(0.4, time);
        masterChordGain.gain.exponentialRampToValueAtTime(0.001, time + duration);
        masterChordGain.connect(masterGainNode);
        
        notes.forEach((freq, i) => {
            const osc = audioCtx.createOscillator();
            osc.type = 'sine';
            osc.frequency.setValueAtTime(freq * pitch, time + (i * 0.08 / pitch));
            
            // Sweep frequency slightly up
            osc.frequency.linearRampToValueAtTime((freq * 1.03) * pitch, time + duration);
            
            const oscGain = audioCtx.createGain();
            oscGain.gain.setValueAtTime(0.25, time + (i * 0.08 / pitch));
            
            osc.connect(oscGain);
            oscGain.connect(masterChordGain);
            osc.start(time + (i * 0.08 / pitch));
            osc.stop(time + duration);
            
            oscs.push(osc);
            // Track the oscillators so they can be stopped
            activeSoundSources.push(osc);
        });
        
        // Add visual state class
        card.classList.add('playing');
        
        const timeoutId = setTimeout(() => {
            card.classList.remove('playing');
            // Remove those oscillators from active sources
            activeSoundSources = activeSoundSources.filter(s => !oscs.includes(s));
        }, duration * 1000);
        
        activeTimeouts.push({ id: timeoutId, card: card });
    },
    
    // 6. Retro Jump: Quick upward pitch sweep
    jump: (card) => {
        const pitch = getPitchMultiplier();
        const duration = 0.22 / pitch;
        
        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();
        
        osc.type = 'triangle';
        
        osc.frequency.setValueAtTime(150 * pitch, audioCtx.currentTime);
        osc.frequency.exponentialRampToValueAtTime(850 * pitch, audioCtx.currentTime + duration);
        
        gain.gain.setValueAtTime(0.5, audioCtx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + duration);
        
        osc.connect(gain);
        gain.connect(masterGainNode);
        
        osc.start();
        osc.stop(audioCtx.currentTime + duration);
        
        registerSource(osc, card, duration * 1000);
    },
    
    // 7. Ambient Pad: Lush slow sweep
    pad: (card) => {
        const pitch = getPitchMultiplier();
        const duration = 2.8 / pitch;
        const time = audioCtx.currentTime;
        
        const osc1 = audioCtx.createOscillator();
        const osc2 = audioCtx.createOscillator();
        const filter = audioCtx.createBiquadFilter();
        const gain = audioCtx.createGain();
        
        osc1.type = 'sawtooth';
        osc1.frequency.setValueAtTime(220 * pitch, time); // A3
        
        osc2.type = 'triangle';
        osc2.frequency.setValueAtTime(221 * pitch, time); // Slightly detuned
        
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(120 * pitch, time);
        filter.frequency.exponentialRampToValueAtTime(1200 * pitch, time + (1.2 / pitch));
        filter.frequency.exponentialRampToValueAtTime(200 * pitch, time + duration);
        
        // Attack/Release envelope
        gain.gain.setValueAtTime(0.001, time);
        gain.gain.linearRampToValueAtTime(0.4, time + (0.5 / pitch)); // Attack
        gain.gain.setValueAtTime(0.4, time + (1.6 / pitch));
        gain.gain.exponentialRampToValueAtTime(0.001, time + duration); // Release
        
        osc1.connect(filter);
        osc2.connect(filter);
        filter.connect(gain);
        gain.connect(masterGainNode);
        
        osc1.start();
        osc2.start();
        osc1.stop(time + duration);
        osc2.stop(time + duration);
        
        registerSource(osc1, card, duration * 1000);
        registerSource(osc2, card, duration * 1000);
    },
    
    // 8. Cyber Hum: Modulated lower synth drone
    cyberhum: (card) => {
        const pitch = getPitchMultiplier();
        const duration = 2.0 / pitch;
        const time = audioCtx.currentTime;
        
        const osc = audioCtx.createOscillator();
        const mod = audioCtx.createOscillator();
        const modGain = audioCtx.createGain();
        const gain = audioCtx.createGain();
        
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(65.41 * pitch, time); // C2
        
        // Modulation to create rumble
        mod.type = 'sine';
        mod.frequency.setValueAtTime(45 * pitch, time);
        modGain.gain.setValueAtTime(15, time); // FM index
        
        gain.gain.setValueAtTime(0.001, time);
        gain.gain.linearRampToValueAtTime(0.4, time + (0.2 / pitch));
        gain.gain.exponentialRampToValueAtTime(0.001, time + duration);
        
        mod.connect(modGain);
        modGain.connect(osc.frequency);
        osc.connect(gain);
        gain.connect(masterGainNode);
        
        osc.start();
        mod.start();
        osc.stop(time + duration);
        mod.stop(time + duration);
        
        registerSource(osc, card, duration * 1000);
        registerSource(mod, card, duration * 1000);
    },
    
    // 9. Alarm Siren: Alternating warning frequency
    alarm: (card) => {
        const pitch = getPitchMultiplier();
        const duration = 1.6 / pitch;
        const time = audioCtx.currentTime;
        
        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();
        
        osc.type = 'square';
        
        const cycles = 6;
        const step = (0.2 / pitch);
        
        for (let i = 0; i < cycles; i++) {
            const freq = (i % 2 === 0) ? 680 : 880;
            osc.frequency.setValueAtTime(freq * pitch, time + (i * step));
        }
        
        gain.gain.setValueAtTime(0.2, time);
        gain.gain.setValueAtTime(0.2, time + duration - (0.1 / pitch));
        gain.gain.exponentialRampToValueAtTime(0.001, time + duration);
        
        osc.connect(gain);
        gain.connect(masterGainNode);
        
        osc.start();
        osc.stop(time + duration);
        
        registerSource(osc, card, duration * 1000);
    },
    
    // 10. Teleport: Spacey sci-fi laser hum
    teleport: (card) => {
        const pitch = getPitchMultiplier();
        const duration = 0.85 / pitch;
        const time = audioCtx.currentTime;
        
        const osc = audioCtx.createOscillator();
        const mod = audioCtx.createOscillator();
        const modGain = audioCtx.createGain();
        const gain = audioCtx.createGain();
        
        osc.type = 'sine';
        osc.frequency.setValueAtTime(300 * pitch, time);
        osc.frequency.exponentialRampToValueAtTime(2000 * pitch, time + duration);
        
        mod.type = 'sawtooth';
        mod.frequency.setValueAtTime(60 * pitch, time);
        modGain.gain.setValueAtTime(200, time);
        
        gain.gain.setValueAtTime(0.4, time);
        gain.gain.exponentialRampToValueAtTime(0.001, time + duration);
        
        mod.connect(modGain);
        modGain.connect(osc.frequency);
        osc.connect(gain);
        gain.connect(masterGainNode);
        
        osc.start();
        mod.start();
        osc.stop(time + duration);
        mod.stop(time + duration);
        
        registerSource(osc, card, duration * 1000);
        registerSource(mod, card, duration * 1000);
    },
    
    // 11. Synth Kick: Deep drum kick
    kick: (card) => {
        const pitch = getPitchMultiplier();
        const duration = 0.25 / pitch;
        
        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();
        
        osc.type = 'sine';
        
        osc.frequency.setValueAtTime(150 * pitch, audioCtx.currentTime);
        osc.frequency.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + duration);
        
        gain.gain.setValueAtTime(1.0, audioCtx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + duration);
        
        osc.connect(gain);
        gain.connect(masterGainNode);
        
        osc.start();
        osc.stop(audioCtx.currentTime + duration);
        
        registerSource(osc, card, duration * 1000);
    },
    
    // 12. Chime Bell: Decaying metallic ring
    chime: (card) => {
        const pitch = getPitchMultiplier();
        const duration = 2.0 / pitch;
        const time = audioCtx.currentTime;
        
        const osc = audioCtx.createOscillator();
        const overtone = audioCtx.createOscillator();
        const gain = audioCtx.createGain();
        
        osc.type = 'sine';
        osc.frequency.setValueAtTime(880 * pitch, time); // A5
        
        overtone.type = 'sine';
        overtone.frequency.setValueAtTime(1320 * pitch, time); // E6 (harmonic ratio 1.5)
        
        gain.gain.setValueAtTime(0.001, time);
        gain.gain.linearRampToValueAtTime(0.5, time + (0.01 / pitch));
        gain.gain.exponentialRampToValueAtTime(0.001, time + duration);
        
        const overtoneGain = audioCtx.createGain();
        overtoneGain.gain.setValueAtTime(0.2, time);
        
        osc.connect(gain);
        overtone.connect(overtoneGain);
        overtoneGain.connect(gain);
        gain.connect(masterGainNode);
        
        osc.start();
        overtone.start();
        osc.stop(time + duration);
        overtone.stop(time + duration);
        
        registerSource(osc, card, duration * 1000);
        registerSource(overtone, card, duration * 1000);
    }
};

// Play sound handler
function playSound(soundId, card) {
    // 1. Initialize audio on first click
    initAudio();
    
    // 2. Resume context if suspended (browser standard autoplay behavior)
    if (audioCtx && audioCtx.state === 'suspended') {
        audioCtx.resume();
    }
    
    // 3. Trigger specified synthesizer generator
    if (soundGenerators[soundId]) {
        soundGenerators[soundId](card);
    }
}

// Stop all sounds
function stopAllSounds() {
    // Stop all audio source nodes
    activeSoundSources.forEach(source => {
        try {
            source.stop();
        } catch (e) {
            // Node might have already finished or stopped
        }
    });
    activeSoundSources = [];
    
    // Clear visual timeouts and remove playing classes
    activeTimeouts.forEach(item => {
        clearTimeout(item.id);
        item.card.classList.remove('playing');
    });
    activeTimeouts = [];
    
    // Reset cards explicitly
    soundCards.forEach(card => card.classList.remove('playing'));
}

// -------------------------------------------------------------
// Real-time Canvas Audio Visualizer
// -------------------------------------------------------------

function resizeCanvas() {
    const rect = visualizerCanvas.parentElement.getBoundingClientRect();
    visualizerCanvas.width = rect.width;
    visualizerCanvas.height = rect.height;
}

window.addEventListener('resize', resizeCanvas);
// Call once initially
resizeCanvas();

function drawVisualizer() {
    if (!analyserNode) return;
    
    requestAnimationFrame(drawVisualizer);
    
    const bufferLength = analyserNode.frequencyBinCount;
    const dataArray = new Uint8Array(bufferLength);
    
    analyserNode.getByteFrequencyData(dataArray);
    
    const width = visualizerCanvas.width;
    const height = visualizerCanvas.height;
    
    // Clear with slight transparency to get motion blur trails
    canvasCtx.fillStyle = 'rgba(10, 6, 18, 0.2)';
    canvasCtx.fillRect(0, 0, width, height);
    
    // Draw neon bars
    const barWidth = (width / bufferLength) * 2.0;
    let barHeight;
    let x = 0;
    
    for (let i = 0; i < bufferLength; i++) {
        barHeight = dataArray[i] * 0.7; // Scale height
        
        if (barHeight > 0) {
            // Colors shifting from Cyan to Pink/Purple
            const r = Math.floor(i * (255 / bufferLength));
            const g = Math.floor(242 - (i * (242 / bufferLength)));
            const b = 254;
            
            canvasCtx.fillStyle = `rgb(${r}, ${g}, ${b})`;
            
            // Add slight neon glow
            canvasCtx.shadowBlur = 6;
            canvasCtx.shadowColor = `rgba(${r}, ${g}, ${b}, 0.5)`;
            
            // Center the bars vertically for a cooler look
            const y = (height - barHeight) / 2;
            
            canvasCtx.fillRect(x, y, barWidth - 1, barHeight);
        }
        
        x += barWidth;
    }
    
    // Reset shadow values for next draw runs
    canvasCtx.shadowBlur = 0;
}

// Draw static wave line when audio context is inactive
function drawStaticWave() {
    if (audioCtx) return; // Skip if visualizer loop is running
    
    canvasCtx.fillStyle = '#0a0612';
    canvasCtx.fillRect(0, 0, visualizerCanvas.width, visualizerCanvas.height);
    
    canvasCtx.strokeStyle = 'rgba(0, 242, 254, 0.2)';
    canvasCtx.lineWidth = 2;
    canvasCtx.beginPath();
    
    const width = visualizerCanvas.width;
    const height = visualizerCanvas.height;
    
    canvasCtx.moveTo(0, height / 2);
    for (let i = 0; i < width; i++) {
        const y = height / 2 + Math.sin(i * 0.05) * 4;
        canvasCtx.lineTo(i, y);
    }
    canvasCtx.stroke();
    
    requestAnimationFrame(drawStaticWave);
}
// Start drawing idle wave
drawStaticWave();

// -------------------------------------------------------------
// Interactive Event Listeners
// -------------------------------------------------------------

// Sound card click trigger
soundCards.forEach(card => {
    card.addEventListener('click', () => {
        const soundId = card.getAttribute('data-sound');
        playSound(soundId, card);
    });
});

// Master volume slider change
volumeSlider.addEventListener('input', (e) => {
    const val = e.target.value;
    volumeVal.textContent = `${val}%`;
    if (masterGainNode) {
        // Linear mapping to decibel-like curve: volume^2 fits logarithmic volume perception nicely
        const gainValue = Math.pow(val / 100, 2);
        masterGainNode.gain.setValueAtTime(gainValue, audioCtx.currentTime);
    }
});

// Pitch slider change
pitchSlider.addEventListener('input', (e) => {
    const val = e.target.value / 100;
    pitchVal.textContent = `${val.toFixed(1)}x`;
});

// Stop All Button
stopAllBtn.addEventListener('click', stopAllSounds);

// Category Filters logic
filterBtns.forEach(btn => {
    btn.addEventListener('click', () => {
        // Toggle active button
        filterBtns.forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        
        const filter = btn.getAttribute('data-filter');
        
        soundCards.forEach(card => {
            const cardCat = card.getAttribute('data-category');
            if (filter === 'all' || cardCat === filter) {
                card.style.display = 'block';
            } else {
                card.style.display = 'none';
            }
        });
    });
});

// Keyboard hotkeys handler
window.addEventListener('keydown', (e) => {
    const key = e.key.toUpperCase();
    
    // Stop all triggers on Spacebar
    if (e.code === 'Space') {
        e.preventDefault();
        stopAllSounds();
        // Give temporary glow effect to Stop All button
        stopAllBtn.classList.add('active-trigger');
        setTimeout(() => stopAllBtn.classList.remove('active-trigger'), 150);
        return;
    }
    
    // Find matching card
    const targetCard = Array.from(soundCards).find(card => card.getAttribute('data-key') === key);
    
    if (targetCard && targetCard.style.display !== 'none') {
        e.preventDefault();
        const soundId = targetCard.getAttribute('data-sound');
        
        // Add visual keyboard active class
        targetCard.classList.add('key-active');
        playSound(soundId, targetCard);
        
        // Remove class after quick tap delay
        setTimeout(() => targetCard.classList.remove('key-active'), 120);
    }
});
