import mongoose, {Schema} from "mongoose";
import { Video } from "./video.model.js";
import { User } from "./user.model.js";

import mongooseAggregatePaginate from "mongoose-aggregate-paginate-v2"

const playlist_schema=new Schema({
    
    name:{
        type:String,
        required: [true, "Playlist name is required"],
      maxlength: [20, "Name cannot exceed 20 characters"],
      trim: true,
    },
    description:{
        type:String,
        required: [true, "Description is required"],
      maxlength: [100, "Description cannot exceed 100 characters"],
      trim: true,
    },
    vidoes:[
        {
        type:Schema.Types.ObjectId,
        ref:"Video",
    }
],
    user:{
        type:Schema.Types.ObjectId,
        ref:"User",
        required:true,
    }


},{timestamps:true})
playlist_schema.plugin(mongooseAggregatePaginate);
export const Playlist=mongoose.model("Playlist",playlist_schema);