const { sendError } = require('../utils/response');

function validateRequest(schema) {
  return (req, res, next) => {
    const { error, value } = schema.validate(req.body, {
      abortEarly: false,
      stripUnknown: true,
    });

    if (error) {
      const errors = error.details.map((d) => d.message);
      return sendError(res, 400, 'Validation error', errors);
    }

    req.body = value;
    return next();
  };
}

module.exports = validateRequest;

