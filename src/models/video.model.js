import mongoose, {Schema} from "mongoose";

import mongooseAggregatePaginate from "mongoose-aggregate-paginate-v2"

const videoSchema = new Schema({

    video_file:{
        type : String,
        required : true
    },
    thumbnail : {
        type : String,
        required:true
    },
     title:{
        type:String,
        required:true
     },
     description:{
        type:String,
        required:true
     },
     duration:{
        type:Number,
        required:true,
     },
     views:{
        type:Number,
        default:0
     },
     likes:{
      type:Number,
      default:0
     },
     isPublished:{
        type:Boolean,
        default:true
     },
     owner:{
        type:Schema.Types.ObjectId,
        ref:"User",
        required:[true,"Playlist cannot store duplicate videos"]
     },
     
      createdAt: { 
         type:Date,
         default:Date.now()
     }
},)

videoSchema.plugin(mongooseAggregatePaginate);

videoSchema.index({likes:-1 , _id:-1});
videoSchema.index({views:-1, _id:-1});
videoSchema.index({createdAt:-1, _id:-1});
videoSchema.index({createdAt:1 , _id:1});
export const Video = mongoose.model("Video",videoSchema);