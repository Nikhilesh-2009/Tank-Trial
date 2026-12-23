(() => {
  const canvas = document.getElementById("arena-canvas");
  const ctx = canvas.getContext("2d");

  const speedEl = document.getElementById("speed-value");
  const headingEl = document.getElementById("heading-value");
  const resetBtn = document.getElementById("reset-btn");

  const taskForwardEl = document.getElementById("task-forward");
  const taskReverseEl = document.getElementById("task-reverse");
  const taskTurnEl = document.getElementById("task-turn");
  const trainingStatusEl = document.getElementById("training-status");

  const ARENA = {
    width: canvas.width,
    height: canvas.height,
    padding: 36,
    gridSize: 60,
  };

  const TANK_CONFIG = {
    width: 48,
    length: 62,
    maxForwardSpeed: 240,
    maxReverseSpeed: 130,
    accel: 420,
    reverseAccel: 320,
    friction: 340,
    turnSpeed: 2.6, // radians per second
    trackDropDistance: 12,
  };

  const keys = new Set();

  const tank = {
    x: ARENA.width / 2,
    y: ARENA.height / 2,
    angle: -Math.PI / 2, // facing up
    speed: 0,
    treadOffset: 0,
    lastTrackX: ARENA.width / 2,
    lastTrackY: ARENA.height / 2,
  };

  const tracks = [];
  const MAX_TRACKS = 320;

  const progress = {
    forward: false,
    reverse: false,
    turnLeft: false,
    turnRight: false,
  };

  function resetTank() {
    tank.x = ARENA.width / 2;
    tank.y = ARENA.height / 2;
    tank.angle = -Math.PI / 2;
    tank.speed = 0;
    tank.lastTrackX = tank.x;
    tank.lastTrackY = tank.y;
    tracks.length = 0;
  }

  function handleKeyDown(e) {
    const code = e.code;
    if (
      code === "ArrowUp" ||
      code === "ArrowDown" ||
      code === "ArrowLeft" ||
      code === "ArrowRight" ||
      code === "Space"
    ) {
      e.preventDefault();
    }
    keys.add(code);
    if (code === "KeyR") {
      resetTank();
    }
  }

  function handleKeyUp(e) {
    keys.delete(e.code);
  }

  window.addEventListener("keydown", handleKeyDown);
  window.addEventListener("keyup", handleKeyUp);
  window.addEventListener("blur", () => keys.clear());
  resetBtn.addEventListener("click", resetTank);

  function getInput() {
    const forward = keys.has("KeyW") || keys.has("ArrowUp");
    const reverse = keys.has("KeyS") || keys.has("ArrowDown");
    const left = keys.has("KeyA") || keys.has("ArrowLeft");
    const right = keys.has("KeyD") || keys.has("ArrowRight");
    return {
      throttle: (forward ? 1 : 0) - (reverse ? 1 : 0),
      steer: (right ? 1 : 0) - (left ? 1 : 0),
    };
  }

  function updateChecklist(input) {
    if (input.throttle > 0 && tank.speed > 40) {
      progress.forward = true;
      taskForwardEl.classList.add("done");
    }
    if (input.throttle < 0 && tank.speed < -30) {
      progress.reverse = true;
      taskReverseEl.classList.add("done");
    }
    if (input.steer < 0) {
      progress.turnLeft = true;
    }
    if (input.steer > 0) {
      progress.turnRight = true;
    }
    if (progress.turnLeft && progress.turnRight) {
      taskTurnEl.classList.add("done");
    }

    if (progress.forward && progress.reverse && progress.turnLeft && progress.turnRight) {
      trainingStatusEl.textContent = "All driving basics complete! Feel free to keep practicing.";
      trainingStatusEl.style.color = "#22c55e";
    }
  }

  function addTrackMarks() {
    const dx = tank.x - tank.lastTrackX;
    const dy = tank.y - tank.lastTrackY;
    if (Math.hypot(dx, dy) < TANK_CONFIG.trackDropDistance) {
      return;
    }

    tank.lastTrackX = tank.x;
    tank.lastTrackY = tank.y;

    const perpX = -Math.sin(tank.angle);
    const perpY = Math.cos(tank.angle);
    const halfTrackOffset = TANK_CONFIG.width * 0.38;

    tracks.push({
      lx: tank.x + perpX * halfTrackOffset,
      ly: tank.y + perpY * halfTrackOffset,
      rx: tank.x - perpX * halfTrackOffset,
      ry: tank.y - perpY * halfTrackOffset,
      angle: tank.angle,
      alpha: 0.45,
    });

    if (tracks.length > MAX_TRACKS) {
      tracks.shift();
    }
  }

  function update(dt) {
    const input = getInput();

    // Turning (tanks can pivot in place or turn while moving)
    if (input.steer !== 0) {
      tank.angle += input.steer * TANK_CONFIG.turnSpeed * dt;
    }

    // Acceleration & friction
    if (input.throttle > 0) {
      tank.speed += TANK_CONFIG.accel * dt;
      if (tank.speed > TANK_CONFIG.maxForwardSpeed) {
        tank.speed = TANK_CONFIG.maxForwardSpeed;
      }
    } else if (input.throttle < 0) {
      tank.speed -= TANK_CONFIG.reverseAccel * dt;
      if (tank.speed < -TANK_CONFIG.maxReverseSpeed) {
        tank.speed = -TANK_CONFIG.maxReverseSpeed;
      }
    } else {
      // Natural ground friction
      if (tank.speed > 0) {
        tank.speed = Math.max(0, tank.speed - TANK_CONFIG.friction * dt);
      } else if (tank.speed < 0) {
        tank.speed = Math.min(0, tank.speed + TANK_CONFIG.friction * dt);
      }
    }

    // Move tank
    tank.x += Math.cos(tank.angle) * tank.speed * dt;
    tank.y += Math.sin(tank.angle) * tank.speed * dt;
    tank.treadOffset = (tank.treadOffset + tank.speed * dt) % 14;

    // Arena boundary collision
    const margin = ARENA.padding + TANK_CONFIG.length * 0.5;
    if (tank.x < margin) {
      tank.x = margin;
      tank.speed *= 0.25;
    } else if (tank.x > ARENA.width - margin) {
      tank.x = ARENA.width - margin;
      tank.speed *= 0.25;
    }

    if (tank.y < margin) {
      tank.y = margin;
      tank.speed *= 0.25;
    } else if (tank.y > ARENA.height - margin) {
      tank.y = ARENA.height - margin;
      tank.speed *= 0.25;
    }

    addTrackMarks();
    for (let i = tracks.length - 1; i >= 0; i--) {
      tracks[i].alpha -= dt * 0.04;
      if (tracks[i].alpha <= 0) {
        tracks.splice(i, 1);
      }
    }

    updateChecklist(input);

    // Update HUD telemetry
    speedEl.textContent = `${Math.round(Math.abs(tank.speed))}`;
    const deg = (((tank.angle * 180) / Math.PI + 90) % 360 + 360) % 360;
    headingEl.textContent = `${Math.round(deg)}°`;
  }

  function drawArena() {
    ctx.fillStyle = "#161d24";
    ctx.fillRect(0, 0, ARENA.width, ARENA.height);

    // Subtle tactical grid
    ctx.strokeStyle = "#1f2933";
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let x = ARENA.padding; x <= ARENA.width - ARENA.padding; x += ARENA.gridSize) {
      ctx.moveTo(x, ARENA.padding);
      ctx.lineTo(x, ARENA.height - ARENA.padding);
    }
    for (let y = ARENA.padding; y <= ARENA.height - ARENA.padding; y += ARENA.gridSize) {
      ctx.moveTo(ARENA.padding, y);
      ctx.lineTo(ARENA.width - ARENA.padding, y);
    }
    ctx.stroke();

    // Center spawn marker
    ctx.strokeStyle = "rgba(245, 158, 11, 0.2)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(ARENA.width / 2, ARENA.height / 2, 46, 0, Math.PI * 2);
    ctx.stroke();

    // Arena boundary wall
    ctx.strokeStyle = "#f59e0b";
    ctx.lineWidth = 3;
    ctx.strokeRect(
      ARENA.padding,
      ARENA.padding,
      ARENA.width - ARENA.padding * 2,
      ARENA.height - ARENA.padding * 2
    );
  }

  function drawTracks() {
    for (const t of tracks) {
      ctx.save();
      ctx.fillStyle = `rgba(10, 14, 18, ${t.alpha.toFixed(3)})`;

      ctx.translate(t.lx, t.ly);
      ctx.rotate(t.angle);
      ctx.fillRect(-4, -3, 8, 6);
      ctx.restore();

      ctx.save();
      ctx.fillStyle = `rgba(10, 14, 18, ${t.alpha.toFixed(3)})`;
      ctx.translate(t.rx, t.ry);
      ctx.rotate(t.angle);
      ctx.fillRect(-4, -3, 8, 6);
      ctx.restore();
    }
  }

  function drawTank() {
    ctx.save();
    ctx.translate(tank.x, tank.y);
    ctx.rotate(tank.angle);

    const halfL = TANK_CONFIG.length / 2;
    const halfW = TANK_CONFIG.width / 2;

    // Left & right treads
    ctx.fillStyle = "#222930";
    ctx.fillRect(-halfL, -halfW, TANK_CONFIG.length, 10);
    ctx.fillRect(-halfL, halfW - 10, TANK_CONFIG.length, 10);

    // Animated tread segments
    ctx.fillStyle = "#36414c";
    for (let x = -halfL + ((tank.treadOffset % 14) + 14) % 14; x < halfL - 4; x += 14) {
      ctx.fillRect(x, -halfW + 1, 5, 8);
      ctx.fillRect(x, halfW - 9, 5, 8);
    }

    // Main hull
    ctx.fillStyle = "#4b6b4f";
    ctx.strokeStyle = "#2c402f";
    ctx.lineWidth = 2;
    ctx.fillRect(-halfL + 4, -halfW + 8, TANK_CONFIG.length - 8, TANK_CONFIG.width - 16);
    ctx.strokeRect(-halfL + 4, -halfW + 8, TANK_CONFIG.length - 8, TANK_CONFIG.width - 16);

    // Front indicator stripe
    ctx.fillStyle = "#f59e0b";
    ctx.fillRect(halfL - 10, -halfW + 12, 4, TANK_CONFIG.width - 24);

    // Turret base
    ctx.fillStyle = "#5c8261";
    ctx.beginPath();
    ctx.arc(-2, 0, 14, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Cannon barrel
    ctx.fillStyle = "#3b543e";
    ctx.fillRect(6, -3.5, 28, 7);
    ctx.strokeRect(6, -3.5, 28, 7);

    ctx.restore();
  }

  let lastTime = performance.now();
  function loop(now) {
    const dt = Math.min(0.05, (now - lastTime) / 1000);
    lastTime = now;

    update(dt);
    drawArena();
    drawTracks();
    drawTank();

    requestAnimationFrame(loop);
  }

  requestAnimationFrame(loop);
})();
