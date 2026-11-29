// Runs an asyncHandler-wrapped controller and resolves once it responds
// (res.json) or fails (next(err)). asyncHandler doesn't return its promise,
// so awaiting the handler itself isn't enough.
export function runHandler(handler, req) {
  return new Promise((resolve) => {
    const res = {
      statusCode: 200,
      status(code) {
        this.statusCode = code;
        return this;
      },
      cookie() {
        return this;
      },
      json(body) {
        resolve({ status: this.statusCode, body, error: null });
        return this;
      },
    };
    handler(req, res, (error) => resolve({ status: error?.statusCode, body: null, error }));
  });
}
