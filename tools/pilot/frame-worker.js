// Prepended only to the trial's worker, in the same isolated renderer as the engine.
self.TablePilotFrame = {
  shown(id, seq, payload) {
    self.postMessage({ id, type: 'frame', seq, payload });
  },
  picked(id, seq, payload) {
    self.postMessage({ id, type: 'pick', seq, payload });
  },
};
