// Capped motion-graphics particle, shockwave, glitch-slice, and floating-text system
class FxSystem {
  constructor(maxParticles = 320) {
    this.maxParticles = maxParticles;
    this.particles = [];
    this.shockwaves = [];
    this.glitches = [];
    this.texts = [];
  }

  clear() {
    this.particles.length = 0;
    this.shockwaves.length = 0;
    this.glitches.length = 0;
    this.texts.length = 0;
  }

  emitBurst(x, y, count, opts = {}) {
    const {
      color = "#5eead4",
      speedMin = 50,
      speedMax = 240,
      sizeMin = 2.5,
      sizeMax = 6,
      lifeMin = 0.2,
      lifeMax = 0.55,
      shape = "diamond",
    } = opts;

    for (let i = 0; i < count; i++) {
      if (this.particles.length >= this.maxParticles) {
        this.particles.shift();
      }
      const ang = Math.random() * Math.PI * 2;
      const spd = speedMin + Math.random() * (speedMax - speedMin);
      const life = lifeMin + Math.random() * (lifeMax - lifeMin);
      this.particles.push({
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        size: sizeMin + Math.random() * (sizeMax - sizeMin),
        life,
        maxLife: life,
        color,
        shape,
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() - 0.5) * 10,
      });
    }
  }

  emitShockwave(x, y, maxRadius = 110, color = "#5eead4", width = 4) {
    this.shockwaves.push({
      x,
      y,
      radius: 10,
      maxRadius,
      life: 0.34,
      maxLife: 0.34,
      color,
      width,
    });
  }

  emitGlitch(width, height, count = 4) {
    for (let i = 0; i < count; i++) {
      this.glitches.push({
        x: Math.random() * width * 0.7,
        y: Math.random() * height,
        w: 80 + Math.random() * 240,
        h: 4 + Math.random() * 14,
        color: Math.random() > 0.5 ? "rgba(45, 212, 191, 0.32)" : "rgba(251, 113, 133, 0.34)",
        life: 0.14,
      });
    }
  }

  emitText(x, y, text, color = "#ffffff", size = 14) {
    if (this.texts.length > 30) this.texts.shift();
    this.texts.push({
      x,
      y,
      vy: -44,
      text,
      color,
      size,
      life: 0.85,
      maxLife: 0.85,
    });
  }

  update(dt) {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        this.particles.splice(i, 1);
        continue;
      }
      p.vx *= 1 - 2.4 * dt;
      p.vy *= 1 - 2.4 * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.rot += p.vrot * dt;
    }

    for (let i = this.shockwaves.length - 1; i >= 0; i--) {
      const s = this.shockwaves[i];
      s.life -= dt;
      if (s.life <= 0) {
        this.shockwaves.splice(i, 1);
        continue;
      }
      const t = 1 - s.life / s.maxLife;
      s.radius = 10 + (s.maxRadius - 10) * (1 - Math.pow(1 - t, 3));
    }

    for (let i = this.glitches.length - 1; i >= 0; i--) {
      this.glitches[i].life -= dt;
      if (this.glitches[i].life <= 0) this.glitches.splice(i, 1);
    }

    for (let i = this.texts.length - 1; i >= 0; i--) {
      const t = this.texts[i];
      t.life -= dt;
      if (t.life <= 0) {
        this.texts.splice(i, 1);
        continue;
      }
      t.y += t.vy * dt;
      t.vy *= 0.94;
    }
  }

  render(ctx, reducedFlash = false) {
    if (!reducedFlash) {
      for (const g of this.glitches) {
        ctx.fillStyle = g.color;
        ctx.fillRect(g.x, g.y, g.w, g.h);
      }
    }

    for (const s of this.shockwaves) {
      const a = Math.max(0, s.life / s.maxLife);
      ctx.save();
      ctx.globalAlpha = a * 0.9;
      ctx.strokeStyle = s.color;
      ctx.lineWidth = Math.max(1, s.width * a);
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.radius, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    for (const p of this.particles) {
      const a = Math.max(0, p.life / p.maxLife);
      ctx.save();
      ctx.globalAlpha = a;
      ctx.fillStyle = p.color;
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      if (p.shape === "diamond") {
        ctx.beginPath();
        ctx.moveTo(0, -p.size);
        ctx.lineTo(p.size * 0.7, 0);
        ctx.lineTo(0, p.size);
        ctx.lineTo(-p.size * 0.7, 0);
        ctx.closePath();
        ctx.fill();
      } else if (p.shape === "square") {
        ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size);
      } else {
        ctx.beginPath();
        ctx.arc(0, 0, p.size * 0.5, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    for (const t of this.texts) {
      const a = Math.min(1, (t.life / t.maxLife) * 1.5);
      ctx.save();
      ctx.globalAlpha = a;
      ctx.font = `900 ${t.size}px 'Segoe UI', system-ui, sans-serif`;
      ctx.textAlign = "center";
      ctx.lineWidth = 3.5;
      ctx.strokeStyle = "rgba(6, 9, 15, 0.92)";
      ctx.strokeText(t.text, t.x, t.y);
      ctx.fillStyle = t.color;
      ctx.fillText(t.text, t.x, t.y);
      ctx.restore();
    }
  }
}

window.FxSystem = FxSystem;
