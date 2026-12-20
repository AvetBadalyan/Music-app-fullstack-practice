import multer from 'multer'
import type { NextFunction, Request, Response } from 'express'
import { CustomError, NotFoundError, ValidationError } from '../utils/errors'

const GENERIC_ERROR_MESSAGE = 'An unexpected error occurred!'

// Express 5 answers an unknown path with an HTML page; this keeps every
// response from the API in the same { error } JSON shape.
export const notFoundHandler = (req: Request, res: Response, next: NextFunction): void => {
	next(new NotFoundError(`Route ${req.method} ${req.path} not found`))
}

// Errors thrown by the body parser (malformed JSON, payload too large) and by
// multer (file too large, unexpected field) are the client's mistake, so they
// must answer 4xx instead of falling through to the generic 500.
const MULTER_MESSAGES: Record<string, string> = {
	LIMIT_FILE_SIZE: 'Uploaded file is too large',
	LIMIT_FILE_COUNT: 'Too many files uploaded',
	LIMIT_UNEXPECTED_FILE: 'Unexpected file field in the upload',
}

const toClientError = (err: Error): Error => {
	if (err instanceof multer.MulterError) {
		return new ValidationError(MULTER_MESSAGES[err.code] ?? 'Invalid file upload')
	}
	const { type } = err as { type?: string }
	if (type === 'entity.parse.failed') return new ValidationError('Request body is not valid JSON')
	if (type === 'entity.too.large') return new ValidationError('Request body is too large')
	return err
}

export const errorHandler = (
	rawErr: Error,
	req: Request,
	res: Response,
	next: NextFunction
): void => {
	const err = toClientError(rawErr)
	const isKnownError = err instanceof CustomError
	const statusCode = isKnownError ? (err as CustomError).statusCode : 500

	// Known errors carry a deliberate, client-safe message (a 404, a rejected
	// payload), so it is returned as-is. Anything else is unexpected and its
	// message may expose internals (a raw database or driver error), so the
	// client always gets a generic message while the real cause is logged
	// below. This holds in every environment, so dev responses never leak.
	const message =
		isKnownError && err.message ? err.message : GENERIC_ERROR_MESSAGE

	// A known error is deliberate and self-explanatory (a 404, a rejected
	// payload), so one line is enough. Anything else is unexpected: log the
	// whole error, stack included, because the response deliberately hides it
	// in production and this is the only record of the root cause left.
	if (isKnownError) {
		console.error(`${err.name}: ${err.message}`)
	} else {
		console.error(err)
	}

	res.status(statusCode).json({
		error: message
	})
}
