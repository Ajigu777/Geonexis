const land = [
  [[-17, 15], [-16, 28], [-6, 36], [11, 37], [32, 31], [43, 12], [51, 11], [40, -3], [40, -15], [32, -29], [20, -35], [12, -17], [9, 4], [-8, 4]],
  [[-9, 37], [-2, 49], [8, 58], [25, 70], [60, 68], [60, 45], [40, 42], [27, 37], [3, 43]],
  [[35, 30], [60, 25], [57, 18], [43, 13]],
  [[60, 68], [140, 72], [120, 30], [105, 10], [78, 8], [60, 25]],
  [[-80, 8], [-50, 0], [-35, -7], [-58, -38], [-72, -52], [-81, -5]],
  [[-165, 65], [-60, 60], [-80, 25], [-105, 20], [-125, 40]]
];

const inside = (x, y, polygon) => polygon.reduce((hit, point, index) => {
  const next = polygon[(index + 1) % polygon.length];
  return (point[1] > y) !== (next[1] > y) &&
    x < ((next[0] - point[0]) * (y - point[1])) / (next[1] - point[1]) + point[0] ? !hit : hit;
}, false);

const landPoints = [];
for (let latitude = -60; latitude <= 75; latitude += 3) {
  const step = 3 / Math.cos(latitude * Math.PI / 180);
  for (let longitude = -180; longitude < 180; longitude += step) {
    if (land.some(polygon => inside(longitude, latitude, polygon))) {
      landPoints.push([latitude * Math.PI / 180, longitude * Math.PI / 180]);
    }
  }
}

export function globe(canvas) {
  const context = canvas.getContext('2d');
  if (!context) {
    console.warn('The browser could not create a 2D context for the atlas globe.');
    return;
  }

  const lightweight = matchMedia('(max-width: 700px)').matches;
  const size = lightweight ? 480 : 700;
  const radius = lightweight ? 178 : 260;
  let rotation = -0.3;
  let visible = true;
  let motionAllowed = !matchMedia('(prefers-reduced-motion: reduce)').matches;
  let frame = null;
  canvas.width = canvas.height = size;

  const project = (latitude, longitude) => {
    const x = Math.cos(latitude) * Math.sin(longitude + rotation);
    const y = Math.sin(latitude);
    const z = Math.cos(latitude) * Math.cos(longitude + rotation);
    const tilt = 0.25;
    return [
      size / 2 + x * radius,
      size / 2 - (y * Math.cos(tilt) - z * Math.sin(tilt)) * radius,
      z * Math.cos(tilt) + y * Math.sin(tilt)
    ];
  };

  const draw = () => {
    context.clearRect(0, 0, size, size);
    const glow = context.createRadialGradient(size / 2 - 54, size / 2 - 64, 12, size / 2, size / 2, radius);
    glow.addColorStop(0, '#1d4766');
    glow.addColorStop(1, '#0b1b30');
    context.fillStyle = glow;
    context.shadowColor = '#20B9D2';
    context.shadowBlur = lightweight ? 18 : 32;
    context.beginPath();
    context.arc(size / 2, size / 2, radius, 0, Math.PI * 2);
    context.fill();
    context.shadowBlur = 0;

    context.fillStyle = '#ffffff22';
    const latitudeStride = lightweight ? 45 : 30;
    const longitudeStride = lightweight ? 8 : 4;
    for (let latitude = -60; latitude <= 60; latitude += latitudeStride) {
      for (let longitude = 0; longitude < 360; longitude += longitudeStride) {
        const point = project(latitude * Math.PI / 180, longitude * Math.PI / 180);
        if (point[2] > 0) context.fillRect(point[0], point[1], lightweight ? 2 : 2.5, lightweight ? 2 : 2.5);
      }
    }

    const pointStride = lightweight ? 2 : 1;
    for (let index = 0; index < landPoints.length; index += pointStride) {
      const point = project(...landPoints[index]);
      if (point[2] > 0) {
        context.fillStyle = `rgba(32,185,210,${0.3 + point[2] * 0.7})`;
        const dot = lightweight ? 3 : 4;
        context.fillRect(point[0] - dot / 2, point[1] - dot / 2, dot, dot);
      }
    }
  };

  const stop = () => {
    if (frame !== null) cancelAnimationFrame(frame);
    frame = null;
  };
  const animate = () => {
    frame = null;
    if (!canvas.isConnected || document.hidden || !visible || !motionAllowed) return;
    rotation += 0.004;
    draw();
    frame = requestAnimationFrame(animate);
  };
  const start = () => {
    if (frame === null && canvas.isConnected && !document.hidden && visible && motionAllowed) {
      frame = requestAnimationFrame(animate);
    }
  };

  draw();
  if ('IntersectionObserver' in window) {
    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      if (visible) start();
      else stop();
    });
    observer.observe(canvas);
  }
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) stop();
    else start();
  });
  const motionPreference = matchMedia('(prefers-reduced-motion: reduce)');
  motionPreference.addEventListener?.('change', event => {
    motionAllowed = !event.matches;
    if (motionAllowed) start();
    else {
      stop();
      draw();
    }
  });
  start();
}
