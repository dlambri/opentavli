import { answer, Engine, type EngineRequest } from '@opentavli/engine';

const engine = new Engine();

addEventListener('message', ({ data }: MessageEvent<EngineRequest>) => {
  postMessage(answer(engine, data, Math.random));
});
