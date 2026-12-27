// Prepended only to the trial's worker, in the same isolated renderer as the engine.
self.TablePilotFrame = {
  shown(id, seq, payload) {
    self.postMessage({ id, type: 'frame', seq, payload });
  },
  picked(id, seq, payload) {
    self.postMessage({ id, type: 'pick', seq, payload });
  },
};

self.addEventListener('message', ({ data }) => {
  if (data.type === 'mount' && data.stableSurface)
    data.canvas.getContext('webgl2', {
      alpha: false,
      antialias: false,
      preserveDrawingBuffer: false,
    });
});
