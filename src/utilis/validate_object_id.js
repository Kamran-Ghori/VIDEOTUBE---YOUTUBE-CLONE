import mongoose from "mongoose";

const isValidObjectId = (id) => {
    return typeof id === "string" && mongoose.Types.ObjectId.isValid(id) && String(new mongoose.Types.ObjectId(id)) === id;
};

export default isValidObjectId;
