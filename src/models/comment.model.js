import mongoose, {Schema} from "mongoose";
import { Video } from "./video.model.js";
import { User } from "./user.model.js";

import mongooseAggregatePaginate from "mongoose-aggregate-paginate-v2"

const comment_schema=new Schema({
    content:{
        type:String,
        required: [true, "Comment content cannot be empty"],
      trim: true,
      maxlength: [500, "Comment cannot exceed 500 characters"],
    },
    video:{
        required: [true, "Comment must be associated with a video"],
        type:Schema.Types.ObjectId,
        ref:"Video" 
    },
    owner:{
        required: [true, "Comment owner is required"],
        type:Schema.Types.ObjectId,
        ref:"User"
    },
    likes:{
        type:Number,
        default:0
    },
    createdAt:{
        type:Date,
        default: Date.now
    }

})

comment_schema.index({likes:-1, _id:-1});
comment_schema.index({createdAt:-1 , _id:-1});
comment_schema.index({createdAt:1,_id:1});

comment_schema.plugin(mongooseAggregatePaginate);
export const Comment=mongoose.model("Comment",comment_schema);