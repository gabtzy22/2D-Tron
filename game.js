// ============================================
// GAME CONFIGURATION OBJECT
// ============================================
const gameConfig = {
    mapSize: 50,          // 20 = Tiny, 50 = Normal, 100 = Huge
    trailDecay: false,    // true = Fading Light mode
    wrapAround: false,    // true = Pac-Man mode
    gameSpeed: 100,       // Lower is faster (milliseconds)
    glitchMode: false,    // Enable random events
    ghostRider: false,    // true = Can pass through own trail
    trailDecayLength: 30, // How many cells before trail fades (if decay enabled)
    glitchInterval: 10000 // Time between glitches in ms
};

// ============================================
// GAME STATE
// ============================================
let canvas, ctx;
let gameInterval = null;
let glitchInterval = null;
let activeGlitch = null;
let glitchTimeout = null;

const gameState = {
    isRunning: false,
    grid: [],
    cellSize: 0,
    scores: { p1: 0, p2: 0 }
};

// Player Objects
const player1 = {
    x: 0,
    y: 0,
    direction: { x: 1, y: 0 }, // Moving right
    trail: [],
    color: '#0080ff',
    glowColor: 'rgba(0, 128, 255, 0.5)',
    alive: true,
    controls: { up: 'w', down: 's', left: 'a', right: 'd' }
};

const player2 = {
    x: 0,
    y: 0,
    direction: { x: -1, y: 0 }, // Moving left
    trail: [],
    color: '#ff0040',
    glowColor: 'rgba(255, 0, 64, 0.5)',
    alive: true,
    controls: { up: 'ArrowUp', down: 'ArrowDown', left: 'ArrowLeft', right: 'ArrowRight' }
};

// ============================================
// INITIALIZATION
// ============================================
function init() {
    canvas = document.getElementById('gameCanvas');
    ctx = canvas.getContext('2d');
    
    // Setup event listeners
    document.getElementById('startButton').addEventListener('click', startGame);
    document.getElementById('mapSize').addEventListener('change', updateConfig);
    document.getElementById('trailDecay').addEventListener('change', updateConfig);
    document.getElementById('wrapAround').addEventListener('change', updateConfig);
    document.getElementById('glitchMode').addEventListener('change', updateConfig);
    document.getElementById('ghostRider').addEventListener('change', updateConfig);
    document.getElementById('gameSpeed').addEventListener('input', updateSpeed);
    
    // Keyboard controls
    document.addEventListener('keydown', handleKeyPress);
    
    updateConfig();
    updateCanvasSize();
}

function updateConfig() {
    gameConfig.mapSize = parseInt(document.getElementById('mapSize').value);
    gameConfig.trailDecay = document.getElementById('trailDecay').checked;
    gameConfig.wrapAround = document.getElementById('wrapAround').checked;
    gameConfig.glitchMode = document.getElementById('glitchMode').checked;
    gameConfig.ghostRider = document.getElementById('ghostRider').checked;
    
    updateCanvasSize();
}

function updateSpeed() {
    const speedSlider = document.getElementById('gameSpeed');
    gameConfig.gameSpeed = parseInt(speedSlider.value);
    document.getElementById('speedValue').textContent = `${gameConfig.gameSpeed}ms`;
}

function updateCanvasSize() {
    const maxSize = 800;
    const size = Math.min(maxSize, window.innerWidth - 100);
    canvas.width = size;
    canvas.height = size;
    gameState.cellSize = size / gameConfig.mapSize;
}

// ============================================
// GAME LOOP
// ============================================
function startGame() {
    // Reset game state
    gameState.isRunning = true;
    gameState.grid = Array(gameConfig.mapSize).fill(null).map(() => 
        Array(gameConfig.mapSize).fill(0)
    );
    
    // Reset players
    resetPlayer(player1, Math.floor(gameConfig.mapSize * 0.25), Math.floor(gameConfig.mapSize / 2), 1, 0);
    resetPlayer(player2, Math.floor(gameConfig.mapSize * 0.75), Math.floor(gameConfig.mapSize / 2), -1, 0);
    
    // Hide game over screen
    document.getElementById('gameOver').classList.add('hidden');
    
    // Clear any existing intervals
    if (gameInterval) clearInterval(gameInterval);
    if (glitchInterval) clearInterval(glitchInterval);
    if (glitchTimeout) clearTimeout(glitchTimeout);
    
    // Start game loop
    gameInterval = setInterval(gameLoop, gameConfig.gameSpeed);
    
    // Start glitch mode if enabled
    if (gameConfig.glitchMode) {
        glitchInterval = setInterval(triggerGlitch, gameConfig.glitchInterval);
    }
    
    // Initial render
    render();
}

function resetPlayer(player, x, y, dirX, dirY) {
    player.x = x;
    player.y = y;
    player.direction = { x: dirX, y: dirY };
    player.trail = [{ x, y, timestamp: Date.now() }];
    player.alive = true;
    gameState.grid[y][x] = player === player1 ? 1 : 2;
}

function gameLoop() {
    if (!gameState.isRunning) return;
    
    // Calculate new positions and check collisions BEFORE moving
    const newPos1 = calculateNewPosition(player1);
    const newPos2 = calculateNewPosition(player2);
    
    // Check collisions at new positions
    checkCollisionAtPosition(player1, newPos1.x, newPos1.y);
    checkCollisionAtPosition(player2, newPos2.x, newPos2.y);
    
    // If both alive, move them
    if (player1.alive) {
        movePlayerToPosition(player1, newPos1.x, newPos1.y);
    }
    if (player2.alive) {
        movePlayerToPosition(player2, newPos2.x, newPos2.y);
    }
    
    // Handle trail decay
    if (gameConfig.trailDecay) {
        decayTrail(player1);
        decayTrail(player2);
    }
    
    // Render
    render();
    
    // Check for game over
    if (!player1.alive || !player2.alive) {
        endGame();
    }
}

function calculateNewPosition(player) {
    // Calculate new position
    let newX = player.x + player.direction.x;
    let newY = player.y + player.direction.y;
    
    // Handle wrap-around mode
    if (gameConfig.wrapAround) {
        newX = (newX + gameConfig.mapSize) % gameConfig.mapSize;
        newY = (newY + gameConfig.mapSize) % gameConfig.mapSize;
    }
    
    return { x: newX, y: newY };
}

function movePlayerToPosition(player, newX, newY) {
    if (!player.alive) return;
    
    // Update position
    player.x = newX;
    player.y = newY;
    
    // Add to trail with timestamp
    player.trail.push({ x: newX, y: newY, timestamp: Date.now() });
    
    // Mark grid
    if (newX >= 0 && newX < gameConfig.mapSize && newY >= 0 && newY < gameConfig.mapSize) {
        gameState.grid[newY][newX] = player === player1 ? 1 : 2;
    }
}

function decayTrail(player) {
    const currentTime = Date.now();
    const maxLength = gameConfig.trailDecayLength;
    
    // Remove old trail segments
    while (player.trail.length > maxLength) {
        const removed = player.trail.shift();
        // Clear from grid if no other player is there
        if (gameState.grid[removed.y] && gameState.grid[removed.y][removed.x] === (player === player1 ? 1 : 2)) {
            gameState.grid[removed.y][removed.x] = 0;
        }
    }
}

function checkCollisionAtPosition(player, x, y) {
    if (!player.alive) return;
    
    // Check border collision (if not wrap-around)
    if (!gameConfig.wrapAround) {
        if (x < 0 || x >= gameConfig.mapSize || y < 0 || y >= gameConfig.mapSize) {
            player.alive = false;
            return;
        }
    }
    
    // Check if position is valid (should be in bounds after wrap-around)
    if (x < 0 || x >= gameConfig.mapSize || y < 0 || y >= gameConfig.mapSize) {
        return; // Safe in wrap mode
    }
    
    // Check what's at this grid position
    const cellValue = gameState.grid[y][x];
    
    // Cell is occupied if it has a value (1 for player1, 2 for player2)
    if (cellValue !== 0) {
        // In Ghost Rider mode, only crash if hitting opponent's trail
        if (gameConfig.ghostRider) {
            const opponentValue = player === player1 ? 2 : 1;
            if (cellValue === opponentValue) {
                player.alive = false;
                return;
            }
        } else {
            // Normal mode: crash on any trail
            player.alive = false;
            return;
        }
    }
}

function endGame() {
    gameState.isRunning = false;
    clearInterval(gameInterval);
    if (glitchInterval) clearInterval(glitchInterval);
    if (glitchTimeout) clearTimeout(glitchTimeout);
    
    // Update scores
    if (player1.alive && !player2.alive) {
        gameState.scores.p1++;
        showGameOver('BLUE WINS!', '#0080ff');
    } else if (player2.alive && !player1.alive) {
        gameState.scores.p2++;
        showGameOver('RED WINS!', '#ff0040');
    } else {
        showGameOver('DRAW!', '#ffff00');
    }
    
    updateScoreDisplay();
    clearGlitch();
}

function showGameOver(message, color) {
    const gameOverDiv = document.getElementById('gameOver');
    const winnerText = document.getElementById('winnerText');
    winnerText.textContent = message;
    winnerText.style.color = color;
    gameOverDiv.classList.remove('hidden');
}

function updateScoreDisplay() {
    document.getElementById('p1Score').textContent = gameState.scores.p1;
    document.getElementById('p2Score').textContent = gameState.scores.p2;
}

// ============================================
// GLITCH MODE
// ============================================
const glitches = [
    {
        name: '⚡ HYPERSPEED ⚡',
        description: 'MAXIMUM VELOCITY ENGAGED!',
        activate: () => {
            const oldSpeed = gameConfig.gameSpeed;
            gameConfig.gameSpeed = Math.max(20, oldSpeed / 3);
            clearInterval(gameInterval);
            gameInterval = setInterval(gameLoop, gameConfig.gameSpeed);
            return () => {
                gameConfig.gameSpeed = oldSpeed;
                clearInterval(gameInterval);
                gameInterval = setInterval(gameLoop, gameConfig.gameSpeed);
            };
        }
    },
    {
        name: '🔄 REVERSE UNIVERSE 🔄',
        description: 'ALL CONTROLS INVERTED!',
        activate: () => {
            // Swap controls
            [player1.controls.left, player1.controls.right] = [player1.controls.right, player1.controls.left];
            [player1.controls.up, player1.controls.down] = [player1.controls.down, player1.controls.up];
            [player2.controls.left, player2.controls.right] = [player2.controls.right, player2.controls.left];
            [player2.controls.up, player2.controls.down] = [player2.controls.down, player2.controls.up];
            
            return () => {
                // Restore controls
                [player1.controls.left, player1.controls.right] = [player1.controls.right, player1.controls.left];
                [player1.controls.up, player1.controls.down] = [player1.controls.down, player1.controls.up];
                [player2.controls.left, player2.controls.right] = [player2.controls.right, player2.controls.left];
                [player2.controls.up, player2.controls.down] = [player2.controls.down, player2.controls.up];
            };
        }
    },
    {
        name: '👻 PHANTOM MODE 👻',
        description: 'TRAILS VANISH INTO THE VOID!',
        activate: () => {
            const originalColors = {
                p1: player1.color,
                p2: player2.color,
                p1Glow: player1.glowColor,
                p2Glow: player2.glowColor
            };
            // Make trails nearly invisible
            player1.color = 'rgba(0, 128, 255, 0.1)';
            player2.color = 'rgba(255, 0, 64, 0.1)';
            player1.glowColor = 'rgba(0, 128, 255, 0.05)';
            player2.glowColor = 'rgba(255, 0, 64, 0.05)';
            
            return () => {
                player1.color = originalColors.p1;
                player2.color = originalColors.p2;
                player1.glowColor = originalColors.p1Glow;
                player2.glowColor = originalColors.p2Glow;
            };
        }
    },
    {
        name: '💫 DISCO FEVER 💫',
        description: 'COLORS GONE WILD!',
        activate: () => {
            const originalColors = {
                p1: player1.color,
                p2: player2.color
            };
            
            const colors = ['#ff00ff', '#00ff00', '#ffff00', '#ff0080', '#00ffff', '#ff8000'];
            let colorIndex = 0;
            
            const colorInterval = setInterval(() => {
                player1.color = colors[colorIndex % colors.length];
                player2.color = colors[(colorIndex + 3) % colors.length];
                colorIndex++;
            }, 100);
            
            return () => {
                clearInterval(colorInterval);
                player1.color = originalColors.p1;
                player2.color = originalColors.p2;
            };
        }
    },
    {
        name: '🌀 TREMOR ZONE 🌀',
        description: 'REALITY IS SHAKING!',
        activate: () => {
            let shakeCount = 0;
            const maxShakes = 30;
            const originalTransform = canvas.style.transform;
            
            const shakeInterval = setInterval(() => {
                if (shakeCount >= maxShakes) {
                    clearInterval(shakeInterval);
                    canvas.style.transform = originalTransform;
                    return;
                }
                const x = (Math.random() - 0.5) * 10;
                const y = (Math.random() - 0.5) * 10;
                canvas.style.transform = `translate(${x}px, ${y}px)`;
                shakeCount++;
            }, 50);
            
            return () => {
                clearInterval(shakeInterval);
                canvas.style.transform = originalTransform;
            };
        }
    },
    {
        name: '⏱️ BULLET TIME ⏱️',
        description: 'TIME SLOWS TO A CRAWL...',
        activate: () => {
            const oldSpeed = gameConfig.gameSpeed;
            gameConfig.gameSpeed = oldSpeed * 2.5;
            clearInterval(gameInterval);
            gameInterval = setInterval(gameLoop, gameConfig.gameSpeed);
            return () => {
                gameConfig.gameSpeed = oldSpeed;
                clearInterval(gameInterval);
                gameInterval = setInterval(gameLoop, gameConfig.gameSpeed);
            };
        }
    },
    {
        name: '🎲 RANDOM TURNS 🎲',
        description: 'THE BIKES HAVE A MIND OF THEIR OWN!',
        activate: () => {
            const turnInterval = setInterval(() => {
                // Randomly turn players
                if (Math.random() < 0.3) {
                    const directions = [
                        { x: 0, y: -1 }, { x: 0, y: 1 }, 
                        { x: -1, y: 0 }, { x: 1, y: 0 }
                    ];
                    const validDirs1 = directions.filter(d => 
                        !(d.x === -player1.direction.x && d.y === -player1.direction.y)
                    );
                    player1.direction = validDirs1[Math.floor(Math.random() * validDirs1.length)];
                }
                if (Math.random() < 0.3) {
                    const directions = [
                        { x: 0, y: -1 }, { x: 0, y: 1 }, 
                        { x: -1, y: 0 }, { x: 1, y: 0 }
                    ];
                    const validDirs2 = directions.filter(d => 
                        !(d.x === -player2.direction.x && d.y === -player2.direction.y)
                    );
                    player2.direction = validDirs2[Math.floor(Math.random() * validDirs2.length)];
                }
            }, 200);
            
            return () => clearInterval(turnInterval);
        }
    },
    {
        name: '🌈 TRAIL EXPLOSION 🌈',
        description: 'TRAILS GROW MASSIVE!',
        activate: () => {
            const originalCellSize = gameState.cellSize;
            gameState.cellSize = originalCellSize * 2;
            
            return () => {
                gameState.cellSize = originalCellSize;
            };
        }
    }
];

function triggerGlitch() {
    if (!gameState.isRunning) return;
    
    // Select random glitch
    const glitch = glitches[Math.floor(Math.random() * glitches.length)];
    
    // Show glitch alert with dramatic effect
    const alert = document.getElementById('glitchAlert');
    const description = document.getElementById('glitchDescription');
    description.textContent = `${glitch.name}`;
    description.style.fontSize = '1.5em';
    description.style.fontWeight = 'bold';
    
    // Add subtitle with description
    const subtitle = document.createElement('p');
    subtitle.textContent = glitch.description;
    subtitle.style.color = '#00ffff';
    subtitle.style.fontSize = '1em';
    subtitle.style.marginTop = '10px';
    description.appendChild(subtitle);
    
    alert.classList.remove('hidden');
    alert.classList.add('glitch-alert');
    
    // Activate glitch
    activeGlitch = glitch.activate();
    
    // Deactivate after 4 seconds (longer duration for more impact)
    glitchTimeout = setTimeout(clearGlitch, 4000);
}

function clearGlitch() {
    if (activeGlitch) {
        activeGlitch();
        activeGlitch = null;
    }
    
    const alert = document.getElementById('glitchAlert');
    const description = document.getElementById('glitchDescription');
    
    // Clear any added elements
    while (description.firstChild) {
        description.removeChild(description.firstChild);
    }
    
    alert.classList.add('hidden');
    alert.classList.remove('glitch-alert');
}

// ============================================
// RENDERING
// ============================================
function render() {
    // Clear canvas
    ctx.fillStyle = '#000000';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    
    // Draw grid (subtle)
    ctx.strokeStyle = 'rgba(0, 255, 255, 0.05)';
    ctx.lineWidth = 1;
    for (let i = 0; i <= gameConfig.mapSize; i++) {
        const pos = i * gameState.cellSize;
        ctx.beginPath();
        ctx.moveTo(pos, 0);
        ctx.lineTo(pos, canvas.height);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(0, pos);
        ctx.lineTo(canvas.width, pos);
        ctx.stroke();
    }
    
    // Draw trails
    drawTrail(player1);
    drawTrail(player2);
    
    // Draw players (heads)
    drawPlayer(player1);
    drawPlayer(player2);
}

function drawTrail(player) {
    player.trail.forEach((segment, index) => {
        const alpha = gameConfig.trailDecay 
            ? (index / player.trail.length) 
            : 1;
        
        // Glow effect
        ctx.shadowBlur = 10;
        ctx.shadowColor = player.color;
        
        // Draw trail segment
        ctx.fillStyle = player.color.replace(')', `, ${alpha})`).replace('rgb', 'rgba').replace('#', 'rgba(');
        if (player.color.startsWith('#')) {
            // Convert hex to rgba
            const r = parseInt(player.color.slice(1, 3), 16);
            const g = parseInt(player.color.slice(3, 5), 16);
            const b = parseInt(player.color.slice(5, 7), 16);
            ctx.fillStyle = `rgba(${r}, ${g}, ${b}, ${alpha})`;
        }
        
        ctx.fillRect(
            segment.x * gameState.cellSize,
            segment.y * gameState.cellSize,
            gameState.cellSize,
            gameState.cellSize
        );
    });
    
    ctx.shadowBlur = 0;
}

function drawPlayer(player) {
    if (!player.alive) return;
    
    // Draw head with extra glow
    ctx.shadowBlur = 20;
    ctx.shadowColor = player.color;
    ctx.fillStyle = '#ffffff';
    
    const headSize = gameState.cellSize * 0.8;
    const offset = gameState.cellSize * 0.1;
    
    ctx.fillRect(
        player.x * gameState.cellSize + offset,
        player.y * gameState.cellSize + offset,
        headSize,
        headSize
    );
    
    ctx.shadowBlur = 0;
}

// ============================================
// INPUT HANDLING
// ============================================
function handleKeyPress(e) {
    const key = e.key.toLowerCase();
    
    // Restart game on space
    if (key === ' ' && !gameState.isRunning) {
        e.preventDefault();
        startGame();
        return;
    }
    
    if (!gameState.isRunning) return;
    
    // Player 1 controls
    if (key === player1.controls.up && player1.direction.y === 0) {
        player1.direction = { x: 0, y: -1 };
    } else if (key === player1.controls.down && player1.direction.y === 0) {
        player1.direction = { x: 0, y: 1 };
    } else if (key === player1.controls.left && player1.direction.x === 0) {
        player1.direction = { x: -1, y: 0 };
    } else if (key === player1.controls.right && player1.direction.x === 0) {
        player1.direction = { x: 1, y: 0 };
    }
    
    // Player 2 controls
    const key2 = e.key;
    if (key2 === player2.controls.up && player2.direction.y === 0) {
        player2.direction = { x: 0, y: -1 };
        e.preventDefault();
    } else if (key2 === player2.controls.down && player2.direction.y === 0) {
        player2.direction = { x: 0, y: 1 };
        e.preventDefault();
    } else if (key2 === player2.controls.left && player2.direction.x === 0) {
        player2.direction = { x: -1, y: 0 };
        e.preventDefault();
    } else if (key2 === player2.controls.right && player2.direction.x === 0) {
        player2.direction = { x: 1, y: 0 };
        e.preventDefault();
    }
}

// ============================================
// START THE GAME
// ============================================
window.addEventListener('load', init);
window.addEventListener('resize', () => {
    if (!gameState.isRunning) {
        updateCanvasSize();
        render();
    }
});
