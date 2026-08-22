import mongoose, {Schema} from "mongoose";
import { Video } from "./video.model.js";
import mongooseAggregatePaginate from "mongoose-aggregate-paginate-v2"

const tweets_schema=new Schema({
    owner:{
        type:Schema.Types.ObjectId,
        ref: "User",
      required: [true, "Tweet owner is required"],
    },
    content:{
      type:String,
      required: [true, "Tweet content cannot be empty"],
      maxlength: [280, "Tweet cannot exceed 280 characters"],
      trim: true,
    },
    likes:{
      type:Number,
      default:0
    }

},{timestamps:true});

tweets_schema.plugin(mongooseAggregatePaginate);
export const Tweet=mongoose.model("Tweet",tweets_schema);