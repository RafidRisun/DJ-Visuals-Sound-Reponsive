export function createSceneTransition(select) {
  let target = null;
  let opacity = 0;

  return {
    get target() { return target; },
    queue(index) {
      target = index;
    },
    cancel() {
      target = null;
      opacity = 0;
    },
    step(seconds) {
      if (target === null) {
        opacity = Math.max(0, opacity - seconds);
      } else {
        opacity = Math.min(1, opacity + seconds);
        if (opacity === 1) {
          select(target);
          target = null;
        }
      }
      return opacity;
    },
  };
}
