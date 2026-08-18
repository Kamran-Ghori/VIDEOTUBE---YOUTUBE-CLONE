import mongoose, {Schema} from "mongoose";
import { Video } from "./video.model.js";
import { User } from "./user.model.js";
import { Comment } from "./comment.model.js";
import { Tweet } from "./tweets.mode.js";

import mongooseAggregatePaginate from "mongoose-aggregate-paginate-v2"

const like_schema=new Schema({
    likedby:{
         type:Schema.Types.ObjectId,
    ref:"User"
    },
   comment:{
    type:Schema.Types.ObjectId,
    ref:"Comment"
   },
   video:{
     type:Schema.Types.ObjectId,
    ref:"Video"
   },
   tweet:{
     type:Schema.Types.ObjectId,
    ref:"Tweet"
   }
},{timestamps:true});

like_schema.plugin(mongooseAggregatePaginate);
export const Like=mongoose.model("Like",like_schema);