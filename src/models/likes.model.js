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
like_schema.pre(`validate`,function(next){
 const targets = [this.video, this.comment, this.tweet].filter(Boolean);
 if(targets.length==0){
  this.invalidate("","A user must like to a video,comment or a tweet");
 }else if(targets.length>1){
  this.invalidate("","A user can only like to a single video,comment or a tweet");
 }
 next();
})

like_schema.index({likedby:1,video:1},{unique:true,partialFilterExpression:{video:{$exists:true}}});
like_schema.index({likedby:1,comment:1},{unique:true,partialFilterExpression:{comment:{$exists:true}}});
like_schema.index({likedby:1,tweet:1},{unique:true,partialFilterExpression:{tweet:{$exists:true}}});

like_schema.plugin(mongooseAggregatePaginate);
export const Like=mongoose.model("Like",like_schema);