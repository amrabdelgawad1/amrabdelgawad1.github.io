// Atlas offline brain (Dec 24 2026, checklist 660 and "Atlas offline mode"): runs a small model on this device with WebGPU,
// in a worker so the page never freezes. The library is a copy kept on this site (vendor/web-llm-0.2.89.js, Apache-2.0).
import { WebWorkerMLCEngineHandler } from './vendor/web-llm-0.2.89.js';
const handler = new WebWorkerMLCEngineHandler();
self.onmessage = msg => handler.onmessage(msg);
