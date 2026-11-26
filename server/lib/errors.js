// HttpError + the unified error-handling middleware. Error shape: {error:{code,message,fields?}}.
export class HttpError extends Error {
  constructor(status, code, message, fields) {
    super(message);
    this.status = status;
    this.code = code;
    this.fields = fields;
  }
}

export const notFound = (message = 'Not found') => new HttpError(404, 'not_found', message);
export const unauthorized = (message = 'Please sign in.') => new HttpError(401, 'unauthorized', message);
export const validationError = (fields, message = 'Please fix the highlighted fields.') =>
  new HttpError(422, 'validation_failed', message, fields);

export function apiNotFound(req, _res, next) {
  next(notFound('No such API route.'));
}

export function errorHandler({ silent = false } = {}) {
  // eslint-disable-next-line no-unused-vars
  return (err, req, res, next) => {
    if (res.headersSent) return next(err);
    let status = 500;
    let code = 'internal_error';
    let message = 'Something went wrong on our side. Please try again.';
    let fields;

    if (err instanceof HttpError) {
      ({ status, code, message, fields } = err);
    } else if (err?.type === 'entity.too.large') {
      status = 413; code = 'payload_too_large'; message = 'That request is too large.';
    } else if (err?.type === 'entity.parse.failed' || err instanceof SyntaxError) {
      status = 400; code = 'invalid_json'; message = 'Request body is not valid JSON.';
    } else if (Number.isInteger(err?.status) && err.status >= 400 && err.status < 500) {
      status = err.status; code = 'bad_request'; message = 'Bad request.';
    } else if (!silent) {
      console.error('[server error]', req.method, req.path, err?.stack || err);
    }
    const body = { error: { code, message } };
    if (fields) body.error.fields = fields;
    res.status(status).json(body);
  };
}
