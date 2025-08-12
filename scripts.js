// Game variables
const canvas = document.getElementById('game-canvas');
const ctx = canvas.getContext('2d');
const garageScreen = document.getElementById('garage-screen');
const countdownScreen = document.getElementById('countdown-screen');
const countdownElement = document.getElementById('countdown');
const finishScreen = document.getElementById('finish-screen');
const startBtn = document.getElementById('start-btn');
const restartBtn = document.getElementById('restart-btn');
const speedValue = document.getElementById('speed-value');
const lapValue = document.getElementById('lap-value');
const positionDisplay = document.getElementById('position-display');
const speedBoostIndicator = document.getElementById('speed-boost-indicator');
const resultsTable = document.getElementById('results-table');
const boostStorage = document.getElementById('boost-storage');
const fullscreenBtn = document.getElementById('fullscreen-btn');
const boostEffect = document.getElementById('boost-effect');
const muteBtn = document.getElementById('mute-btn');

// Audio context for sound effects
const audioContext = new (window.AudioContext || window.webkitAudioContext)();
let sounds = {
    engine: null,
    boost: null,
    countdown: null,
    pickup: null,
    activate: null,
    finish: null,
    lap: null,
    go: null,
    ambient: null
};

// Create sound effects
function createEngineSound() {
    const oscillator = audioContext.createOscillator();
    const gainNode = audioContext.createGain();
    
    oscillator.type = 'sawtooth';
    oscillator.frequency.value = 80;
    gainNode.gain.value = 0.2;
    
    oscillator.connect(gainNode);
    gainNode.connect(audioContext.destination);
    
    oscillator.start();
    
    return {
        oscillator: oscillator,
        gain: gainNode,
        update: function(speedRatio) {
            this.oscillator.frequency.value = 80 + (speedRatio * 120);
        }
    };
}

function createSound(frequency, duration, type = 'sine') {
    const oscillator = audioContext.createOscillator();
    const gainNode = audioContext.createGain();
    
    oscillator.type = type;
    oscillator.frequency.value = frequency;
    gainNode.gain.value = 0.3;
    
    oscillator.connect(gainNode);
    gainNode.connect(audioContext.destination);
    
    gainNode.gain.exponentialRampToValueAtTime(0.0001, audioContext.currentTime + duration);
    
    oscillator.start();
    oscillator.stop(audioContext.currentTime + duration);
}

function createBoostSound() {
    createSound(150, 0.5, 'square');
}

function createCountdownSound() {
    createSound(440, 0.3);
}

function createPickupSound() {
    createSound(523.25, 0.2);
}

function createActivateSound() {
    const oscillator = audioContext.createOscillator();
    const gainNode = audioContext.createGain();
    
    oscillator.type = 'sawtooth';
    oscillator.frequency.setValueAtTime(300, audioContext.currentTime);
    oscillator.frequency.exponentialRampToValueAtTime(100, audioContext.currentTime + 0.5);
    gainNode.gain.value = 0.4;
    
    oscillator.connect(gainNode);
    gainNode.connect(audioContext.destination);
    
    gainNode.gain.exponentialRampToValueAtTime(0.0001, audioContext.currentTime + 0.6);
    
    oscillator.start();
    oscillator.stop(audioContext.currentTime + 0.6);
}

function createFinishSound() {
    const oscillator = audioContext.createOscillator();
    const gainNode = audioContext.createGain();
    
    oscillator.type = 'sine';
    oscillator.frequency.setValueAtTime(523.25, audioContext.currentTime);
    oscillator.frequency.exponentialRampToValueAtTime(1046.5, audioContext.currentTime + 0.5);
    gainNode.gain.value = 0.5;
    
    oscillator.connect(gainNode);
    gainNode.connect(audioContext.destination);
    
    gainNode.gain.exponentialRampToValueAtTime(0.0001, audioContext.currentTime + 1.5);
    
    oscillator.start();
    oscillator.stop(audioContext.currentTime + 1.5);
}

function createLapSound() {
    createSound(659.25, 0.3);
}

function createGoSound() {
    createSound(587.33, 0.2);
    setTimeout(() => createSound(783.99, 0.3), 200);
}

function createAmbientSound() {
    // Create a background city sound
    const noise = audioContext.createBufferSource();
    const buffer = audioContext.createBuffer(1, audioContext.sampleRate * 2, audioContext.sampleRate);
    const data = buffer.getChannelData(0);
    
    for (let i = 0; i < buffer.length; i++) {
        data[i] = Math.random() * 2 - 1;
    }
    
    const filter = audioContext.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 300;
    filter.Q.value = 1.0;
    
    const gain = audioContext.createGain();
    gain.gain.value = 0.02;
    
    noise.buffer = buffer;
    noise.loop = true;
    noise.connect(filter);
    filter.connect(gain);
    gain.connect(audioContext.destination);
    
    noise.start();
    
    return noise;
}

// Set canvas size to window size
function resizeCanvas() {
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
}
resizeCanvas();
window.addEventListener('resize', resizeCanvas);

// Game state
const gameState = {
    current: 'garage', // garage, countdown, racing, finished
    countdown: 3,
    countdownInterval: null,
    lap: 1,
    maxLaps: 5,
    position: 1,
    raceStarted: false,
    raceFinished: false,
    playerSpeedBoost: 0,
    raceStartTime: 0,
    raceTimes: [],
    carsFinished: 0,
    playerBoosts: 0,
    cameraOffset: 0,
    trackLength: 40000,
    muted: false,
    neonSigns: [],
    roadMarkings: []
};

// Initialize the game
function initGame() {
    // Reset game state
    gameState.current = 'countdown';
    gameState.countdown = 3;
    gameState.lap = 1;
    gameState.position = 1;
    gameState.raceStarted = false;
    gameState.raceFinished = false;
    gameState.playerSpeedBoost = 0;
    gameState.raceTimes = [];
    gameState.carsFinished = 0;
    gameState.playerBoosts = 0;
    gameState.cameraOffset = 0;
    gameState.trackLength = 40000;
    
    // Reinitialize game objects
    initGameObjects();
    
    // Update boost storage UI
    updateBoostStorage();
    
    // Hide/show screens
    garageScreen.style.display = 'none';
    countdownScreen.style.display = 'flex';
    finishScreen.style.display = 'none';
    
    // Update UI
    lapValue.textContent = `${gameState.lap}/${gameState.maxLaps}`;
    positionDisplay.textContent = '1st';
    speedValue.textContent = '0 km/h';
    speedBoostIndicator.classList.remove('active');
    
    // Start countdown
    countdownElement.textContent = gameState.countdown;
    playCountdownSound();
    
    if (gameState.countdownInterval) {
        clearInterval(gameState.countdownInterval);
    }
    
    gameState.countdownInterval = setInterval(() => {
        gameState.countdown--;
        countdownElement.textContent = gameState.countdown;
        playCountdownSound();
        
        if (gameState.countdown <= 0) {
            clearInterval(gameState.countdownInterval);
            countdownElement.textContent = 'GO!';
            playGoSound();
            
            setTimeout(() => {
                countdownScreen.style.display = 'none';
                gameState.current = 'racing';
                gameState.raceStarted = true;
                gameState.raceStartTime = Date.now();
                
                // Start engine and ambient sounds
                if (!gameState.muted) {
                    sounds.engine = createEngineSound();
                    sounds.ambient = createAmbientSound();
                }
            }, 1000);
        }
    }, 1000);
}

// Update boost storage UI
function updateBoostStorage() {
    const boostItems = boostStorage.querySelectorAll('.boost-item');
    boostItems.forEach((item, index) => {
        if (index < gameState.playerBoosts) {
            item.classList.remove('empty');
        } else {
            item.classList.add('empty');
        }
    });
}

// Sound functions
function playCountdownSound() {
    if (gameState.muted) return;
    createCountdownSound();
}

function playGoSound() {
    if (gameState.muted) return;
    createGoSound();
}

function playBoostSound() {
    if (gameState.muted) return;
    createBoostSound();
}

function playPickupSound() {
    if (gameState.muted) return;
    createPickupSound();
}

function playActivateSound() {
    if (gameState.muted) return;
    createActivateSound();
}

function playFinishSound() {
    if (gameState.muted) return;
    createFinishSound();
}

function playLapSound() {
    if (gameState.muted) return;
    createLapSound();
}

function toggleMute() {
    gameState.muted = !gameState.muted;
    muteBtn.textContent = gameState.muted ? "Unmute" : "Mute";
    
    if (gameState.raceStarted) {
        if (gameState.muted) {
            if (sounds.engine) {
                sounds.engine.gain.gain.value = 0.001;
            }
            if (sounds.ambient) {
                sounds.ambient.stop();
                sounds.ambient = null;
            }
        } else {
            if (!sounds.engine) {
                sounds.engine = createEngineSound();
            } else {
                sounds.engine.gain.gain.value = 0.2;
            }
            
            if (!sounds.ambient) {
                sounds.ambient = createAmbientSound();
            }
        }
    }
}

// Building class for city environment
class Building {
    constructor(x, y) {
        this.x = x;
        this.y = y;
        this.width = 100 + Math.random() * 150;
        this.height = 300 + Math.random() * 400;
        this.color = `hsl(${Math.floor(Math.random() * 360)}, 60%, ${10 + Math.random() * 20}%)`;
        this.windows = [];
        this.neonColor = `hsl(${Math.floor(Math.random() * 360)}, 100%, 70%)`;
        
        // Create windows
        for (let i = 0; i < Math.floor(this.height/40); i++) {
            for (let j = 0; j < Math.floor(this.width/20); j++) {
                if (Math.random() > 0.4) {
                    this.windows.push({
                        x: 10 + j * 25,
                        y: 20 + i * 40,
                        lit: Math.random() > 0.5
                    });
                }
            }
        }
    }
    
    draw(cameraOffset) {
        const screenY = this.y - cameraOffset;
        if (screenY < -this.height || screenY > canvas.height + this.height) return;
        
        // Building shadow
        ctx.fillStyle = 'rgba(0, 0, 0, 0.6)';
        ctx.fillRect(this.x + 10, screenY + 10, this.width, this.height);
        
        // Building
        ctx.fillStyle = this.color;
        ctx.fillRect(this.x, screenY, this.width, this.height);
        
        // Neon signs
        if (Math.random() > 0.8) {
            ctx.fillStyle = this.neonColor;
            ctx.shadowBlur = 15;
            ctx.shadowColor = this.neonColor;
            ctx.fillRect(this.x, screenY, this.width, 20);
            ctx.shadowBlur = 0;
        }
        
        // Windows
        this.windows.forEach(window => {
            ctx.fillStyle = window.lit ? 
                `hsl(60, 100%, ${70 + Math.random() * 30}%)` : 
                '#1a1c2f';
            ctx.fillRect(this.x + window.x, screenY + window.y, 15, 25);
        });
    }
}

// Car class with realistic design
class Car {
    constructor(x, y, width, height, color, isPlayer = false) {
        this.x = x;
        this.y = y;
        this.width = width;
        this.height = height;
        this.color = color;
        this.speed = 0;
        this.maxSpeed = isPlayer ? 8 : 6 + Math.random() * 3;
        this.acceleration = isPlayer ? 0.2 : 0.1 + Math.random() * 0.15;
        this.friction = 0.05;
        this.isPlayer = isPlayer;
        this.aiBehavior = isPlayer ? null : this.getRandomBehavior();
        this.boostTimer = 0;
        this.lap = 1;
        this.position = 0;
        this.name = isPlayer ? "Player" : this.getRandomName();
        this.finished = false;
        this.finishTime = 0;
        this.lane = Math.floor(Math.random() * 3);
        this.targetLane = this.lane;
        this.laneChangeSpeed = 0.05;
        this.offTrackTimer = 0;
        this.hasCrossedFinish = false;
        this.headlightOn = true;
    }
    
    getRandomBehavior() {
        const behaviors = ['aggressive', 'defensive', 'steady', 'erratic'];
        return behaviors[Math.floor(Math.random() * behaviors.length)];
    }
    
    getRandomName() {
        const names = ['Night Fury', 'Urban Ghost', 'Neon Viper', 'Midnight Racer', 'Shadow Drifter'];
        return names[Math.floor(Math.random() * names.length)];
    }
    
    update(road) {
        if (!gameState.raceStarted || this.finished) return;
        
        // Apply friction
        this.speed -= this.friction;
        
        // Cap speed
        if (this.speed > this.maxSpeed) this.speed = this.maxSpeed;
        if (this.speed < 0) this.speed = 0;
        
        // Apply boost if active
        if (this.boostTimer > 0) {
            this.speed = this.maxSpeed * 1.8;
            this.boostTimer--;
        }
        
        // Move car forward
        this.y -= this.speed;
        
        // Lane changing logic for AI
        if (!this.isPlayer) {
            this.aiMove(road);
            
            // Smooth lane changing
            const targetX = road.getLaneCenter(this.targetLane);
            this.x += (targetX - this.x) * this.laneChangeSpeed;
        }
        
        // Boundary checks
        if (this.x < road.roadX + 20) {
            this.x = road.roadX + 20;
            this.offTrackTimer = 30;
        }
        if (this.x > road.roadX + road.roadWidth - this.width - 20) {
            this.x = road.roadX + road.roadWidth - this.width - 20;
            this.offTrackTimer = 30;
        }
        
        // Off-track penalty
        if (this.offTrackTimer > 0) {
            this.speed *= 0.95;
            this.offTrackTimer--;
        }
        
        // Check for lap completion (finish line at y=0)
        if (this.y <= 0 && !this.hasCrossedFinish) {
            this.lap++;
            this.hasCrossedFinish = true;
            
            if (this.isPlayer) {
                gameState.lap = this.lap;
                lapValue.textContent = `${gameState.lap}/${gameState.maxLaps}`;
                playLapSound();
            }
            
            if (this.lap > gameState.maxLaps) {
                this.finished = true;
                this.finishTime = Date.now() - gameState.raceStartTime;
                gameState.raceTimes.push({
                    name: this.name,
                    time: this.finishTime,
                    isPlayer: this.isPlayer
                });
                gameState.carsFinished++;
                
                // Stop the car and set position to the finish line
                this.speed = 0;
                this.y = 0; // Fix position at finish line
                
                if (this.isPlayer) {
                    gameState.raceFinished = true;
                }
                
                // Check if all cars finished
                if (gameState.carsFinished === 5) {
                    showResults();
                }
            } else {
                // Reset for next lap
                setTimeout(() => {
                    this.hasCrossedFinish = false;
                }, 1000);
            }
        }
    }
    
    aiMove(road) {
        // Different behaviors based on AI type
        switch(this.aiBehavior) {
            case 'aggressive':
                this.speed += this.acceleration * 1.4;
                if (Math.random() < 0.02) {
                    this.targetLane = Math.floor(Math.random() * 3);
                }
                break;
            case 'defensive':
                this.speed += this.acceleration * 0.9;
                if (Math.random() < 0.01) {
                    this.targetLane = Math.floor(Math.random() * 3);
                }
                break;
            case 'steady':
                this.speed += this.acceleration;
                if (Math.random() < 0.015) {
                    this.targetLane = Math.floor(Math.random() * 3);
                }
                break;
            case 'erratic':
                this.speed += this.acceleration * (0.8 + Math.random() * 0.5);
                if (Math.random() < 0.03) {
                    this.targetLane = Math.floor(Math.random() * 3);
                }
                break;
        }
    }
    
    draw(screenY) {
        ctx.save();
        ctx.translate(this.x, screenY);
        
        // Car body
        ctx.fillStyle = this.color;
        ctx.beginPath();
        ctx.moveTo(-this.width*0.4, -this.height*0.3);
        ctx.lineTo(-this.width*0.45, this.height*0.4);
        ctx.lineTo(this.width*0.45, this.height*0.4);
        ctx.lineTo(this.width*0.4, -this.height*0.3);
        ctx.closePath();
        ctx.fill();
        
        // Car top
        ctx.fillStyle = this.isPlayer ? '#ff6b6b' : '#444';
        ctx.beginPath();
        ctx.moveTo(-this.width*0.3, -this.height*0.25);
        ctx.lineTo(-this.width*0.35, this.height*0.1);
        ctx.lineTo(this.width*0.35, this.height*0.1);
        ctx.lineTo(this.width*0.3, -this.height*0.25);
        ctx.closePath();
        ctx.fill();
        
        // Windows
        ctx.fillStyle = 'rgba(173, 216, 230, 0.7)';
        ctx.beginPath();
        ctx.moveTo(-this.width*0.25, -this.height*0.2);
        ctx.lineTo(-this.width*0.3, this.height*0.05);
        ctx.lineTo(this.width*0.3, this.height*0.05);
        ctx.lineTo(this.width*0.25, -this.height*0.2);
        ctx.closePath();
        ctx.fill();
        
        // Wheels
        ctx.fillStyle = '#111';
        ctx.beginPath();
        ctx.ellipse(-this.width*0.35, this.height*0.3, this.width*0.1, this.height*0.15, 0, 0, Math.PI * 2);
        ctx.fill();
        
        ctx.beginPath();
        ctx.ellipse(this.width*0.35, this.height*0.3, this.width*0.1, this.height*0.15, 0, 0, Math.PI * 2);
        ctx.fill();
        
        // Headlights
        if (this.headlightOn) {
            ctx.fillStyle = '#fff';
            ctx.beginPath();
            ctx.arc(-this.width*0.38, -this.height*0.2, this.width*0.05, 0, Math.PI * 2);
            ctx.fill();
            
            ctx.beginPath();
            ctx.arc(this.width*0.38, -this.height*0.2, this.width*0.05, 0, Math.PI * 2);
            ctx.fill();
            
            // Headlight beams
            ctx.fillStyle = 'rgba(255, 255, 200, 0.3)';
            ctx.beginPath();
            ctx.moveTo(-this.width*0.38, -this.height*0.2);
            ctx.lineTo(-this.width*0.5, -this.height);
            ctx.lineTo(this.width*0.5, -this.height);
            ctx.lineTo(this.width*0.38, -this.height*0.2);
            ctx.closePath();
            ctx.fill();
        }
        
        // Neon underglow
        ctx.strokeStyle = this.isPlayer ? '#ff00e6' : '#00f7ff';
        ctx.lineWidth = 3;
        ctx.shadowBlur = 15;
        ctx.shadowColor = this.isPlayer ? '#ff00e6' : '#00f7ff';
        ctx.beginPath();
        ctx.moveTo(-this.width*0.4, this.height*0.35);
        ctx.lineTo(this.width*0.4, this.height*0.35);
        ctx.stroke();
        ctx.shadowBlur = 0;
        
        // Boost effect
        if (this.boostTimer > 0) {
            ctx.fillStyle = `rgba(255, 0, 230, ${Math.random() * 0.8})`;
            ctx.beginPath();
            ctx.moveTo(-this.width*0.2, this.height*0.4);
            ctx.lineTo(0, this.height*0.6 + Math.random() * 20);
            ctx.lineTo(this.width*0.2, this.height*0.4);
            ctx.closePath();
            ctx.fill();
        }
        
        ctx.restore();
    }
    
    activateBoost(duration) {
        this.boostTimer = duration;
        if (this.isPlayer) {
            playActivateSound();
            speedBoostIndicator.classList.add('active');
            setTimeout(() => {
                speedBoostIndicator.classList.remove('active');
            }, duration * 16);
            
            // Visual boost effect
            boostEffect.style.left = (this.x - 100) + 'px';
            boostEffect.style.top = (canvas.height * 0.7 - 100) + 'px';
            boostEffect.classList.add('active');
            setTimeout(() => {
                boostEffect.classList.remove('active');
            }, 500);
        }
    }
}

// Road class for the track with neon effects
class Road {
    constructor() {
        this.roadWidth = 400;
        this.roadX = canvas.width/2 - this.roadWidth/2;
        this.laneWidth = this.roadWidth / 3;
        this.length = gameState.trackLength;
    }
    
    getLaneCenter(laneIndex) {
        return this.roadX + this.laneWidth * laneIndex + this.laneWidth/2;
    }
    
    draw(cameraOffset) {
        // Draw road
        ctx.fillStyle = '#222';
        ctx.fillRect(this.roadX, -cameraOffset, this.roadWidth, this.length);
        
        // Draw road markings with neon effect
        ctx.strokeStyle = '#00f7ff';
        ctx.lineWidth = 4;
        ctx.shadowBlur = 10;
        ctx.shadowColor = '#00f7ff';
        ctx.setLineDash([40, 30]);
        
        // Center lines
        for (let y = 0; y < this.length; y += 100) {
            ctx.beginPath();
            ctx.moveTo(canvas.width/2, y - cameraOffset);
            ctx.lineTo(canvas.width/2, y - cameraOffset + 50);
            ctx.stroke();
        }
        
        // Lane markings
        ctx.beginPath();
        ctx.moveTo(this.roadX + this.laneWidth, -cameraOffset);
        ctx.lineTo(this.roadX + this.laneWidth, this.length - cameraOffset);
        ctx.stroke();
        
        ctx.beginPath();
        ctx.moveTo(this.roadX + this.laneWidth * 2, -cameraOffset);
        ctx.lineTo(this.roadX + this.laneWidth * 2, this.length - cameraOffset);
        ctx.stroke();
        
        ctx.setLineDash([]);
        ctx.shadowBlur = 0;
        
        // Draw road borders
        ctx.strokeStyle = '#ff00e6';
        ctx.lineWidth = 5;
        ctx.shadowBlur = 10;
        ctx.shadowColor = '#ff00e6';
        ctx.beginPath();
        ctx.moveTo(this.roadX, -cameraOffset);
        ctx.lineTo(this.roadX, this.length - cameraOffset);
        ctx.stroke();
        
        ctx.beginPath();
        ctx.moveTo(this.roadX + this.roadWidth, -cameraOffset);
        ctx.lineTo(this.roadX + this.roadWidth, this.length - cameraOffset);
        ctx.stroke();
        ctx.shadowBlur = 0;
        
        // Draw start/finish line at the top (y=0)
        ctx.fillStyle = '#ff00e6';
        ctx.shadowBlur = 15;
        ctx.shadowColor = '#ff00e6';
        for (let i = 0; i < 10; i++) {
            if (i % 2 === 0) {
                ctx.fillRect(this.roadX, i * 10 - cameraOffset, this.roadWidth, 10);
            }
        }
        
        // Draw finish line at the bottom (y=trackLength)
        ctx.fillStyle = '#00f7ff';
        ctx.shadowColor = '#00f7ff';
        for (let i = 0; i < 10; i++) {
            if (i % 2 === 0) {
                ctx.fillRect(this.roadX, this.length - i * 10 - cameraOffset, this.roadWidth, 10);
            }
        }
        ctx.shadowBlur = 0;
    }
}

// Speed booster class with neon effect
class SpeedBooster {
    constructor(x, y) {
        this.x = x;
        this.y = y;
        this.width = 30;
        this.height = 30;
        this.active = true;
        this.respawnTimer = 0;
        this.hue = Math.random() * 360;
    }
    
    update() {
        if (!this.active) {
            this.respawnTimer--;
            if (this.respawnTimer <= 0) {
                this.active = true;
                this.hue = Math.random() * 360;
            }
        } else {
            this.hue = (this.hue + 2) % 360;
        }
    }
    
    draw(cameraOffset) {
        if (!this.active) return;
        
        const screenY = this.y - cameraOffset;
        if (screenY < -50 || screenY > canvas.height + 50) return;
        
        ctx.save();
        ctx.translate(this.x, screenY);
        
        // Outer glow
        ctx.fillStyle = `hsla(${this.hue}, 100%, 50%, 0.3)`;
        ctx.shadowBlur = 20;
        ctx.shadowColor = `hsl(${this.hue}, 100%, 50%)`;
        ctx.beginPath();
        ctx.arc(0, 0, this.width, 0, Math.PI * 2);
        ctx.fill();
        
        // Inner glow
        ctx.fillStyle = `hsla(${this.hue}, 100%, 70%, 0.7)`;
        ctx.beginPath();
        ctx.arc(0, 0, this.width/1.5, 0, Math.PI * 2);
        ctx.fill();
        
        // Core
        ctx.fillStyle = 'rgba(255, 255, 255, 1)';
        ctx.beginPath();
        ctx.arc(0, 0, this.width/3, 0, Math.PI * 2);
        ctx.fill();
        
        ctx.restore();
        ctx.shadowBlur = 0;
    }
    
    checkCollision(car, cameraOffset) {
        if (!this.active) return false;
        
        const distance = Math.sqrt(
            Math.pow(car.x - this.x, 2) + 
            Math.pow((car.y - cameraOffset) - (this.y - cameraOffset), 2)
        );
        
        if (distance < (car.width/2 + this.width/2)) {
            this.active = false;
            this.respawnTimer = 300; // 5 seconds at 60fps
            return true;
        }
        
        return false;
    }
}

// Game objects
let road, playerCar, aiCars, boosters, buildings, clouds;

// Initialize game objects
function initGameObjects() {
    // Create road
    road = new Road();
    
    // Create player and AI cars at starting positions
    playerCar = new Car(road.getLaneCenter(1), road.length - 500, 80, 40, '#ff3d3d', true);
    
    aiCars = [];
    const colors = ['#00a8ff', '#4cd137', '#fbc531', '#9c88ff'];
    for (let i = 0; i < 4; i++) {
        aiCars.push(new Car(
            road.getLaneCenter(i % 3),
            road.length - 600 - i * 50,
            80, 40, 
            colors[i],
            false
        ));
    }
    
    // Create speed boosters on the road
    boosters = [];
    for (let i = 0; i < 200; i++) {
        boosters.push(new SpeedBooster(
            road.roadX + 50 + Math.random() * (road.roadWidth - 100),
            road.length - 300 - i * 200
        ));
    }
    
    // Create buildings on both sides
    buildings = [];
    // Left buildings
    for (let i = 0; i < 200; i++) {
        buildings.push(new Building(
            20, 
            i * 500
        ));
    }
    // Right buildings
    for (let i = 0; i < 200; i++) {
        buildings.push(new Building(
            canvas.width - 250, 
            i * 500
        ));
    }
    
    // Create road markings
    gameState.roadMarkings = [];
    for (let i = 0; i < 500; i++) {
        gameState.roadMarkings.push({
            x: Math.random() * canvas.width,
            y: Math.random() * road.length,
            width: 3 + Math.random() * 7
        });
    }
    
    // Create neon signs
    gameState.neonSigns = [];
    const signs = ['DRIFT', 'SPEED', 'NITRO', 'RACE', 'BOOST', 'FAST', 'GO'];
    for (let i = 0; i < 30; i++) {
        gameState.neonSigns.push({
            x: Math.random() < 0.5 ? 50 + Math.random() * 100 : canvas.width - 200 - Math.random() * 100,
            y: Math.random() * road.length,
            text: signs[Math.floor(Math.random() * signs.length)],
            hue: Math.floor(Math.random() * 360)
        });
    }
}

// Initialize game objects at start
initGameObjects();

// Key controls
const keys = {
    ArrowUp: false,
    ArrowDown: false,
    ArrowLeft: false,
    ArrowRight: false,
    ' ': false // Spacebar for boost
};

window.addEventListener('keydown', (e) => {
    if (keys.hasOwnProperty(e.key)) {
        keys[e.key] = true;
    }
});

window.addEventListener('keyup', (e) => {
    if (keys.hasOwnProperty(e.key)) {
        keys[e.key] = false;
    }
});

// Button event listeners
startBtn.addEventListener('click', initGame);
restartBtn.addEventListener('click', initGame);
muteBtn.addEventListener('click', toggleMute);

// Fullscreen button
fullscreenBtn.addEventListener('click', () => {
    if (!document.fullscreenElement) {
        document.documentElement.requestFullscreen().catch(err => {
            console.error(`Error attempting to enable fullscreen: ${err.message}`);
        });
    } else {
        document.exitFullscreen();
    }
});

// Show results
function showResults() {
    // Sort by finish time
    gameState.raceTimes.sort((a, b) => a.time - b.time);
    
    // Clear existing results (except header)
    const rows = resultsTable.querySelectorAll('.result-row:not(.header)');
    rows.forEach(row => row.remove());
    
    // Add results
    gameState.raceTimes.forEach((car, index) => {
        const row = document.createElement('div');
        row.className = 'result-row';
        row.innerHTML = `
            <div class="result-position">${index+1}${index === 0 ? 'st' : index === 1 ? 'nd' : index === 2 ? 'rd' : 'th'}</div>
            <div class="result-name">${car.name}</div>
            <div class="result-time">${formatTime(car.time)}</div>
        `;
        if (car.isPlayer) {
            row.style.background = 'rgba(255, 0, 230, 0.2)';
            document.getElementById('finish-position').textContent = 
                index === 0 ? '1st' : 
                index === 1 ? '2nd' : 
                index === 2 ? '3rd' : 
                (index+1) + 'th';
        }
        resultsTable.appendChild(row);
    });
    
    finishScreen.style.display = 'flex';
    playFinishSound();
}

// Format time as mm:ss:ms
function formatTime(ms) {
    const totalSeconds = ms / 1000;
    const minutes = Math.floor(totalSeconds / 60);
    const seconds = Math.floor(totalSeconds % 60);
    const milliseconds = Math.floor((ms % 1000) / 10);
    
    return `${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}:${milliseconds.toString().padStart(2, '0')}`;
}

// Game loop
function animate() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    
    // Update camera to follow player
    let targetOffset = playerCar.y - canvas.height * 0.7;
    // Don't let camera go above the start (y=0) of the track
    if (targetOffset < 0) {
        targetOffset = 0;
    }
    gameState.cameraOffset = targetOffset;
    
    // Draw sky with stars
    const gradient = ctx.createLinearGradient(0, 0, 0, canvas.height);
    gradient.addColorStop(0, "#0c0e1d");
    gradient.addColorStop(1, "#1a1c2f");
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    
    // Draw stars
    ctx.fillStyle = 'white';
    for (let i = 0; i < 200; i++) {
        const x = Math.random() * canvas.width;
        const y = (Math.random() * canvas.height + gameState.cameraOffset * 0.2) % canvas.height;
        const size = Math.random() * 2;
        ctx.beginPath();
        ctx.arc(x, y, size, 0, Math.PI * 2);
        ctx.fill();
    }
    
    // Draw moon
    ctx.fillStyle = '#f0f0f0';
    ctx.shadowBlur = 30;
    ctx.shadowColor = '#f0f0f0';
    ctx.beginPath();
    ctx.arc(canvas.width - 100, 100, 40, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;
    
    // Draw buildings
    buildings.forEach(building => {
        building.draw(gameState.cameraOffset);
    });
    
    // Draw neon signs
    gameState.neonSigns.forEach(sign => {
        const screenY = sign.y - gameState.cameraOffset;
        if (screenY < -100 || screenY > canvas.height + 100) return;
        
        ctx.font = 'bold 30px Orbitron';
        ctx.fillStyle = `hsl(${sign.hue}, 100%, 70%)`;
        ctx.shadowBlur = 15;
        ctx.shadowColor = `hsl(${sign.hue}, 100%, 70%)`;
        ctx.fillText(sign.text, sign.x, screenY);
        ctx.shadowBlur = 0;
    });
    
    // Draw road
    road.draw(gameState.cameraOffset);
    
    // Draw road markings
    ctx.fillStyle = '#00f7ff';
    ctx.shadowBlur = 5;
    ctx.shadowColor = '#00f7ff';
    gameState.roadMarkings.forEach(mark => {
        const screenY = mark.y - gameState.cameraOffset;
        if (screenY < -50 || screenY > canvas.height + 50) return;
        ctx.fillRect(mark.x, screenY, mark.width, 2);
    });
    ctx.shadowBlur = 0;
    
    // Draw boosters
    boosters.forEach(booster => {
        booster.update();
        booster.draw(gameState.cameraOffset);
    });
    
    // Update and draw player car
    if (gameState.current === 'racing' && !playerCar.finished) {
        // Player controls
        if (keys.ArrowUp) playerCar.speed += playerCar.acceleration;
        if (keys.ArrowDown) playerCar.speed -= playerCar.acceleration;
        
        if (keys.ArrowLeft) playerCar.x -= 5;
        if (keys.ArrowRight) playerCar.x += 5;
        
        // Use stored boost
        if (keys[' '] && gameState.playerBoosts > 0 && !playerCar.finished) {
            playerCar.activateBoost(150);
            gameState.playerBoosts--;
            updateBoostStorage();
            playBoostSound();
            keys[' '] = false; // Prevent continuous activation
        }
        
        // Update speed display
        speedValue.textContent = Math.round(playerCar.speed * 30) + ' km/h';
        
        // Update engine sound pitch based on speed
        if (sounds.engine && !gameState.muted) {
            sounds.engine.update(playerCar.speed / playerCar.maxSpeed);
        }
    }
    
    playerCar.update(road);
    playerCar.draw(playerCar.y - gameState.cameraOffset);
    
    // Update and draw AI cars
    aiCars.forEach(car => {
        car.update(road);
        car.draw(car.y - gameState.cameraOffset);
        
        // Check booster collision for AI cars
        if (!car.finished) {
            boosters.forEach(booster => {
                if (booster.checkCollision(car, gameState.cameraOffset)) {
                    car.activateBoost(100);
                }
            });
        }
    });
    
    // Check booster collision for player
    if (!playerCar.finished) {
        boosters.forEach(booster => {
            if (booster.checkCollision(playerCar, gameState.cameraOffset)) {
                if (gameState.playerBoosts < 3) {
                    gameState.playerBoosts++;
                    playPickupSound();
                    updateBoostStorage();
                }
            }
        });
    }
    
    // Calculate player position
    let playerPosition = 1;
    aiCars.forEach(car => {
        if (car.y < playerCar.y && !car.finished && !playerCar.finished) playerPosition++;
    });
    
    gameState.position = playerPosition;
    const positionText = 
        playerPosition === 1 ? '1st' : 
        playerPosition === 2 ? '2nd' : 
        playerPosition === 3 ? '3rd' : 
        playerPosition + 'th';
    positionDisplay.textContent = positionText;
    
    requestAnimationFrame(animate);
}

// Start the animation
animate();