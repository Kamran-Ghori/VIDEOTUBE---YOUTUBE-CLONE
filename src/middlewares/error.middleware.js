import ApiError from "../utilis/api_error.js";


const errorHandler = (err, req, res, next) => {
    let error = err instanceof Error ? err : new Error("Unknown application error");

    if (!(error instanceof ApiError)) {
        let statusCode = 500;
        let message = "Something went wrong. Please try again later.";

        if (error.name === "CastError") {
            statusCode = 400;
            message = "The provided identifier is not valid.";
        } else if (error.code === 11000) {
            statusCode = 409;
            const field = Object.keys(error.keyValue || {})[0] || "field";
            message = `A record with this ${field} already exists.`;
        } else if (error.name === "ValidationError") {
            statusCode = 400;
            message =
                Object.values(error.errors || {})
                    .map((e) => e.message)
                    .join(", ") || "Validation failed.";
        } else if (error.name === "JsonWebTokenError") {
            statusCode = 401;
            message = "Invalid access token.";
        } else if (error.name === "TokenExpiredError") {
            statusCode = 401;
            message = "Access token has expired.";
        } else if (error.name === "MulterError") {
            statusCode = 400;
            message = "File upload failed. Please check the file and try again.";
        } else if (error.type === "entity.too.large") {
            statusCode = 413;
            message = "Request payload is too large.";
        } else if (error instanceof SyntaxError && error.status === 400) {
            statusCode = 400;
            message = "Request body contains invalid JSON.";
        }

        error = new ApiError(statusCode, message, [], error.stack);
    }

    if (res.headersSent) return next(error);

    const responseBody = {
        success: false,
        statusCode: error.statusCode || 500,
        message: error.message || "Something went wrong. Please try again later.",
        errors: error.errors && error.errors.length ? error.errors : undefined,
    };

    if (process.env.NODE_ENV !== "production") {
        responseBody.stack = error.stack;
    }

    return res.status(responseBody.statusCode).json(responseBody);
};

export default errorHandler;
