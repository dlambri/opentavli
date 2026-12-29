import { answer, Engine, type EngineRequest } from '@opentavli/engine';

const engine = new Engine();

addEventListener('message', ({ data }: MessageEvent<EngineRequest>) => {
  void answer(engine, data, Math.random).then((result) => {
    postMessage(result);
  });
});
