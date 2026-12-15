import type { IncomingMessage, ServerResponse } from 'node:http';
import { createAssistantApiApp } from '../../server/assistantApp.ts';

const app = createAssistantApiApp();

export default function handler(req: IncomingMessage, res: ServerResponse) {
  return app(req, res);
}
