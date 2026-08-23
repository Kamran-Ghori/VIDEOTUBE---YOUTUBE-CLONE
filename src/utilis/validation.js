import mongoose from "mongoose";
import ApiError from "./api_error.js";

export const is_non_empty_string = (value) =>
    typeof value === "string" && value.trim().length > 0;

export const require_object_id = (value, field = "ID") => {
    if (!is_non_empty_string(value) || !mongoose.isValidObjectId(value)) {
        throw new ApiError(400, `Please provide a valid ${field}.`);
    }

    return new mongoose.Types.ObjectId(value);
};

export const get_body = (req) => {
    if (!req.body || typeof req.body !== "object" || Array.isArray(req.body)) {
        throw new ApiError(400, "Request body must be a valid JSON object.");
    }

    return req.body;
};

export const require_authenticated_user = (req) =>
    require_object_id(req.user?._id, "user ID");