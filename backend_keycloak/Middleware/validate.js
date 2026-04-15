import { validationResult } from 'express-validator';

export const validate = (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(422).json({
      error: 'Données invalides.',
      details: errors.array().map((e) => ({ champ: e.path, message: e.msg })),
    });
  }
  next();
};
