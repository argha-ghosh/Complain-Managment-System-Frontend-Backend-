import { AsyncLocalStorage } from 'async_hooks';
import type { NextFunction, Request, Response } from 'express';

type RequestInfo = { ip?: string; userAgent?: string };

const storage = new AsyncLocalStorage<RequestInfo>();

/** Express middleware: remembers who is calling for the rest of this request. */
export function requestContext(
  req: Request,
  _res: Response,
  next: NextFunction,
) {
  storage.run(
    {
      ip: req.ip,
      userAgent: req.headers['user-agent']?.slice(0, 200),
    },
    next,
  );
}

/** IP and browser of the current HTTP request (empty outside one, e.g. in a cron job). */
export function currentRequest(): RequestInfo {
  return storage.getStore() ?? {};
}
