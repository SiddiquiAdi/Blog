const mongoose = require("mongoose");
const ApiError = require("../utils/ApiError");

// Validate MongoDB ObjectId route parameter
const validateObjectId = (paramName = "id") => (req, res, next) => {
  const id = req.params[paramName];

  if (!mongoose.Types.ObjectId.isValid(id)) {
    return next(new ApiError(400, `Invalid ${paramName} format.`));
  }

  next();
};

// Run a simple validator function against req.body
const validateBody = (validatorFn) => (req, res, next) => {
  const errors = validatorFn(req.body);

  if (errors.length > 0) {
    return next(new ApiError(400, errors[0], errors));
  }

  next();
};

module.exports = {
  validateObjectId,
  validateBody,
};
