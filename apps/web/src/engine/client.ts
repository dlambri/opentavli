import type { EngineAnswer, EngineTask, EngineTasks } from '@opentavli/engine';

interface Waiting {
  resolve: (output: unknown) => void;
  reject: (error: Error) => void;
}

let worker: Worker | null = null;
let nextId = 0;
const waiting = new Map<number, Waiting>();

function start(): Worker {
  const started = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' });
  started.addEventListener('message', ({ data }: MessageEvent<EngineAnswer>) => {
    const request = waiting.get(data.id);
    waiting.delete(data.id);
    if ('error' in data) request?.reject(new Error(data.error));
    else request?.resolve(data.output);
  });
  started.addEventListener('error', () => {
    // It could not load, or broke. The next question starts a new one.
    started.terminate();
    worker = null;
    for (const { reject } of waiting.values()) reject(new Error('The engine stopped'));
    waiting.clear();
  });
  return started;
}

/** Asks the engine, which runs in a worker so that the page never waits for it. */
export function askEngine<T extends EngineTask>(
  task: T,
  input: EngineTasks[T]['input'],
): Promise<EngineTasks[T]['output']> {
  worker ??= start();
  const id = nextId++;
  const answered = new Promise((resolve, reject) => {
    waiting.set(id, { resolve, reject });
  });
  worker.postMessage({ id, task, input });
  return answered as Promise<EngineTasks[T]['output']>;
}
