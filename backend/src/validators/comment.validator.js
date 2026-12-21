const validateComment = (body = {}) => {
  const errors = [];
  const name = typeof body.name === "string" ? body.name.trim() : "";
  const content = typeof body.content === "string" ? body.content.trim() : "";

  if (!name) {
    errors.push("Name is required.");
  } else if (name.length < 2 || name.length > 60) {
    errors.push("Name must be between 2 and 60 characters.");
  }

  if (!content) {
    errors.push("Comment content is required.");
  } else if (content.length < 2 || content.length > 1000) {
    errors.push("Comment must be between 2 and 1000 characters.");
  }

  return errors;
};

module.exports = { validateComment };
