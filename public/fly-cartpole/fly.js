// The fly: 5,459 neurons wired as in the MaleCNS connectome, every one of them computed 200 times a second.
// The same circuit as github.com/Curt-Park/fly-cartpole, with its tuned sensor gains. Nothing here learns.
export async function loadFly() {
  const [wiring, buffer] = await Promise.all([
    fetch(new URL("circuit.json", import.meta.url)).then((response) => response.json()),
    fetch(new URL("circuit.bin", import.meta.url)).then((response) => response.arrayBuffer()),
  ]);
  return createFly(wiring, buffer);
}

export function createFly(wiring, buffer) {
  const { size, edges, leak, substeps, limits, gains } = wiring;
  const starts = new Uint32Array(buffer, 0, size + 1);
  const coupling = new Float32Array(buffer, (size + 1) * 4, edges);
  const pre = new Uint16Array(buffer, (size + 1 + edges) * 4, edges);
  const drive = new Float64Array(size);
  let activity = new Float64Array(size), next = new Float64Array(size);
  const sense = ([left, right], value) => { for (const index of left) drive[index] = -value; for (const index of right) drive[index] = value; };
  const total = (indices) => indices.reduce((sum, index) => sum + activity[index], 0);
  const firing = (indices) => indices.reduce((sum, index) => sum + Math.max(0, activity[index]), 0) / indices.length;

  return {
    reset() { activity.fill(0); },
    // state: cart position, cart speed, pole tilt, pole speed
    act(state) {
      const [x, speed, tilt, fall] = state.map((value, index) => Math.max(-1, Math.min(1, value / limits[index])));
      sense(wiring.ocellar, gains[0] * tilt + gains[3] * x + gains[4] * speed);
      sense(wiring.haltere, gains[1] * fall);
      sense(wiring.hs, -gains[2] * speed);
      for (let substep = 0; substep < substeps; substep += 1) {
        for (let index = 0; index < size; index += 1) {
          let input = drive[index];
          for (let edge = starts[index], end = starts[index + 1]; edge < end; edge += 1) input += activity[pre[edge]] * coupling[edge];
          next[index] = (1 - leak) * activity[index] + leak * input;
        }
        [activity, next] = [next, activity];
      }
      return {
        push: total(wiring.steer[1]) > total(wiring.steer[0]) ? 1 : -1,
        wings: wiring.wing.map(firing), // how hard the motor neurons of the left and right wing are firing
      };
    },
  };
}
